import { currencySymbol, hasDecimals, isKnownCurrency } from "@/lib/currencies";
import { formatRupiah } from "@/lib/formatRupiah";

// Logika valas (Tahap 14) sebagai fungsi murni: tanpa React, tanpa database, tanpa internet,
// jadi mudah dites (lihat __tests__/fxRates.test.ts).

// Hasil satu kali ambil kurs: harga 1 unit tiap mata uang dalam rupiah.
export type RateSnapshot = {
  // Tanggal kurs menurut sumbernya, "YYYY-MM-DD".
  rateDate: string;
  // { SGD: 12345.67, MYR: 3800.12, ... }
  idrPerUnit: Record<string, number>;
};

// Kenapa basis USD, bukan IDR? Dengan basis IDR, angkanya sangat kecil (1 IDR = 0.000083 AUD) dan
// salah satu sumber membulatkannya jadi 2 digit saja -> kurs meleset jauh. Dengan basis USD semua
// angkanya "normal", lalu kurs ke rupiah dihitung: 1 SGD = (IDR per USD) / (SGD per USD).
function snapshotFromUsdBase(
  rateDate: string,
  perUsd: Record<string, unknown>,
  idrKey: string,
): RateSnapshot | null {
  const idrPerUsd = perUsd[idrKey];
  if (typeof idrPerUsd !== "number" || !(idrPerUsd > 0)) return null;

  const idrPerUnit: Record<string, number> = {};
  for (const [key, value] of Object.entries(perUsd)) {
    const code = key.toUpperCase();
    // Lewati IDR sendiri, kripto / kode tak dikenal, dan angka yang aneh.
    if (code === "IDR" || !isKnownCurrency(code)) continue;
    if (typeof value !== "number" || !(value > 0)) continue;
    idrPerUnit[code] = idrPerUsd / value;
  }
  return Object.keys(idrPerUnit).length > 0 ? { rateDate, idrPerUnit } : null;
}

// Sumber utama: fawazahmed0 currency-api, file .../currencies/usd.json
//   { "date": "2026-12-11", "usd": { "idr": 16000.5, "sgd": 1.29, "btc": 0.00001, ... } }
// `unknown` (bukan any): data dari internet dicek dulu bentuknya sebelum dipakai.
export function parseFawazResponse(json: unknown): RateSnapshot | null {
  if (typeof json !== "object" || json === null) return null;
  const data = json as { date?: unknown; usd?: unknown };
  if (typeof data.date !== "string" || typeof data.usd !== "object" || data.usd === null) {
    return null;
  }
  return snapshotFromUsdBase(data.date, data.usd as Record<string, unknown>, "idr");
}

// Sumber cadangan: open.er-api.com/v6/latest/USD
//   { "result": "success", "time_last_update_unix": 1797033752, "rates": { "IDR": 16000, ... } }
export function parseOpenErResponse(json: unknown): RateSnapshot | null {
  if (typeof json !== "object" || json === null) return null;
  const data = json as { result?: unknown; time_last_update_unix?: unknown; rates?: unknown };
  if (data.result !== "success" || typeof data.rates !== "object" || data.rates === null) {
    return null;
  }
  if (typeof data.time_last_update_unix !== "number") return null;
  // Detik Unix -> "YYYY-MM-DD" (UTC, sama seperti tanggal di sumber utama).
  const rateDate = new Date(data.time_last_update_unix * 1000).toISOString().slice(0, 10);
  return snapshotFromUsdBase(rateDate, data.rates as Record<string, unknown>, "IDR");
}

// Nilai valas dalam rupiah, dibulatkan ke rupiah INTEGER.
// amountMinor = satuan terkecil (sen): SGD 250,50 = 25050.
export function toIdr(amountMinor: number, idrPerUnit: number): number {
  return Math.round((amountMinor * idrPerUnit) / 100);
}

// Kurs dianggap lama setelah 12 jam. Sumbernya memang hanya update sekali sehari, jadi
// mengambil lebih sering tidak ada gunanya.
export const RATE_MAX_AGE_HOURS = 12;

export function isRateStale(fetchedAt: string | null, now: Date): boolean {
  if (fetchedAt === null) return true;
  const fetched = new Date(fetchedAt).getTime();
  if (Number.isNaN(fetched)) return true;
  return now.getTime() - fetched > RATE_MAX_AGE_HOURS * 60 * 60 * 1000;
}

// Titik sebagai pemisah ribuan (gaya Indonesia, sama seperti formatRupiah).
function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// 25050 (SGD) -> "SGD 250,50". 1000000 (JPY, = 10.000 yen) -> "JPY 10.000".
// useSymbol: true -> "S$ 250,50" (mata uang tanpa simbol tetap pakai kodenya).
export function formatForeignAmount(
  amountMinor: number,
  code: string,
  options: { useSymbol?: boolean } = {},
): string {
  const prefix = (options.useSymbol ? currencySymbol(code) : null) ?? code;
  const sign = amountMinor < 0 ? "-" : "";
  const abs = Math.abs(amountMinor);
  const whole = groupThousands(Math.floor(abs / 100).toString());
  if (!hasDecimals(code)) return `${sign}${prefix} ${whole}`;
  const cents = (abs % 100).toString().padStart(2, "0");
  return `${sign}${prefix} ${whole},${cents}`;
}

// Teks yang diketik user -> satuan terkecil (sen), atau null kalau tidak valid.
// Gaya Indonesia: koma = desimal, titik = ribuan ("1.250,50" -> 125050).
// Keyboard angka di HP kadang hanya punya titik, jadi "12.5" / "12.50" (titik + 1-2 angka di
// akhir, hanya SATU titik) juga dibaca sebagai desimal. "1.250" tetap ribuan (= 1250).
export function parseForeignAmount(text: string, code: string): number | null {
  let s = text.trim().replace(/\s/g, "");
  if (s === "") return null;

  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (/^\d+\.\d{1,2}$/.test(s)) {
    // biarkan: titik = desimal
  } else {
    s = s.replace(/\./g, "");
  }

  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [wholePart, decimalPart = ""] = s.split(".");
  // Mata uang tanpa pecahan (JPY, KRW, ...) tidak boleh berdesimal.
  if (decimalPart !== "" && !hasDecimals(code)) return null;
  const minor = Number(wholePart) * 100 + Number(decimalPart.padEnd(2, "0"));
  return Number.isSafeInteger(minor) ? minor : null;
}

// Kebalikan parseForeignAmount, untuk mengisi form Ubah: 25050 -> "250,50", 1000000 (JPY) -> "10000".
export function amountToInput(amountMinor: number, code: string): string {
  const whole = Math.floor(amountMinor / 100).toString();
  const cents = amountMinor % 100;
  if (!hasDecimals(code) || cents === 0) return whole;
  return `${whole},${cents.toString().padStart(2, "0")}`;
}

// Kurs untuk ditampilkan: "Rp12.346" (≥ 100), "Rp11,52" (≥ 1), "Rp0,6213" (< 1, mis. VND).
export function formatRate(idrPerUnit: number): string {
  if (idrPerUnit >= 100) return formatRupiah(Math.round(idrPerUnit));
  const decimals = idrPerUnit >= 1 ? 2 : 4;
  const [whole, fraction] = idrPerUnit.toFixed(decimals).split(".");
  return `Rp${groupThousands(whole)},${fraction}`;
}
