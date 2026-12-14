import { parseFawazResponse, parseOpenErResponse, type RateSnapshot } from "@/lib/fxRates";

// Mengambil kurs terbaru dari internet (Tahap 14). Semua sumbernya gratis, tanpa API key,
// tanpa server sendiri. `fetch` sudah bawaan React Native, sama seperti di browser.
//
// Dicoba berurutan; sumber pertama yang berhasil dipakai. Mirip retry/fallback policy di .NET
// (Polly), tapi ditulis manual karena kasusnya sederhana.
const SOURCES: { url: string; parse: (json: unknown) => RateSnapshot | null }[] = [
  // Utama: fawazahmed0 currency-api lewat CDN jsDelivr.
  {
    url: "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
    parse: parseFawazResponse,
  },
  // Cermin resmi sumber yang sama (kalau jsDelivr bermasalah).
  {
    url: "https://latest.currency-api.pages.dev/v1/currencies/usd.json",
    parse: parseFawazResponse,
  },
  // Cadangan dari penyedia lain.
  { url: "https://open.er-api.com/v6/latest/USD", parse: parseOpenErResponse },
];

// Batas waktu per sumber. Tanpa ini, sinyal jelek bisa membuat fetch menggantung lama.
const TIMEOUT_MS = 10_000;

async function fetchJson(url: string): Promise<unknown> {
  // AbortController = cara membatalkan fetch (sama seperti di browser / CancellationToken di .NET).
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// Kurs terbaru, atau error kalau SEMUA sumber gagal (mis. offline).
export async function fetchLatestRates(): Promise<RateSnapshot> {
  for (const source of SOURCES) {
    try {
      const snapshot = source.parse(await fetchJson(source.url));
      if (snapshot !== null) return snapshot;
    } catch (error) {
      console.warn(`Exchange rates: ${source.url} failed`, error);
    }
  }
  throw new Error("Couldn't load exchange rates from any source.");
}
