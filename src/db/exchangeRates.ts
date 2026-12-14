import type { SQLiteDatabase } from "expo-sqlite";

import type { RateSnapshot } from "@/lib/fxRates";
import type { ExchangeRate } from "@/types/foreignHolding";

// Cache kurs di tabel `exchange_rates` (Tahap 14): supaya nilai valas tetap tampil saat offline.

export type StoredRates = {
  // { SGD: { idrPerUnit, rateDate }, ... }
  rates: Record<string, ExchangeRate>;
  // Kapan terakhir diambil (ISO), atau null kalau belum pernah.
  fetchedAt: string | null;
};

type ExchangeRateRow = {
  currency: string;
  idr_per_unit: number;
  rate_date: string;
  fetched_at: string;
};

export async function getStoredRates(db: SQLiteDatabase): Promise<StoredRates> {
  const rows = await db.getAllAsync<ExchangeRateRow>(
    "SELECT currency, idr_per_unit, rate_date, fetched_at FROM exchange_rates",
  );
  const rates: Record<string, ExchangeRate> = {};
  let fetchedAt: string | null = null;
  for (const row of rows) {
    rates[row.currency] = { idrPerUnit: row.idr_per_unit, rateDate: row.rate_date };
    // Semua baris ditulis bersamaan, tapi ambil yang paling baru untuk berjaga-jaga.
    // String ISO bisa dibandingkan langsung (urutan huruf = urutan waktu).
    if (fetchedAt === null || row.fetched_at > fetchedAt) fetchedAt = row.fetched_at;
  }
  return { rates, fetchedAt };
}

// Simpan semua kurs hasil satu kali ambil. Satu transaksi database: berhasil semua atau tidak
// sama sekali. INSERT OR REPLACE = kalau mata uangnya sudah ada (PRIMARY KEY), barisnya ditimpa.
export async function saveRates(
  db: SQLiteDatabase,
  snapshot: RateSnapshot,
  fetchedAt: string,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [currency, idrPerUnit] of Object.entries(snapshot.idrPerUnit)) {
      await db.runAsync(
        `INSERT OR REPLACE INTO exchange_rates (currency, idr_per_unit, rate_date, fetched_at)
         VALUES (?, ?, ?, ?)`,
        currency,
        idrPerUnit,
        snapshot.rateDate,
        fetchedAt,
      );
    }
  });
}
