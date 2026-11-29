import type { SQLiteDatabase } from "expo-sqlite";

import { fromDbDateTime, toDbDateTime } from "@/lib/dates";

// Query laporan (Tahap 10d). Hanya income & expense yang dihitung: transfer (termasuk bayar kartu
// kredit) dan hutang/piutang bukan pemasukan/pengeluaran (lihat aturan di docs/DATABASE.md).

export type IncomeExpense = {
  income: number;
  expense: number;
};

// Total pemasukan & pengeluaran dalam rentang [start, end). Waktu lokal diubah ke UTC dulu,
// sama seperti getActiveBudgets().
// SUM(CASE ...) = dua total sekaligus dalam satu query (mirip conditional aggregation di SQL Server).
export async function getIncomeExpense(
  db: SQLiteDatabase,
  start: Date,
  end: Date,
): Promise<IncomeExpense> {
  const row = await db.getFirstAsync<IncomeExpense>(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'income'  THEN amount END), 0) AS income,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount END), 0) AS expense
     FROM transactions
     WHERE type IN ('income', 'expense')
       AND status = 'confirmed'
       AND is_archived = 0
       AND occurred_at >= ?
       AND occurred_at < ?`,
    toDbDateTime(start),
    toDbDateTime(end),
  );
  return row ?? { income: 0, expense: 0 };
}

// Kapan gaji terakhir dicatat: pemasukan confirmed dengan kategori bawaan "Gaji" (dari migrasi 3).
// null = belum pernah. Dipakai tombol "Gaji masuk" di beranda (shouldPromptSalary()).
// MAX() pada teks "YYYY-MM-DD HH:MM:SS" aman, karena formatnya urut seperti angka.
export async function getLastSalaryAt(db: SQLiteDatabase): Promise<Date | null> {
  const row = await db.getFirstAsync<{ last: string | null }>(
    `SELECT MAX(t.occurred_at) AS last
     FROM transactions t
     JOIN categories c ON c.id = t.category_id
     WHERE t.type = 'income'
       AND c.name = 'Gaji'
       AND t.status = 'confirmed'
       AND t.is_archived = 0`,
  );
  return row?.last ? fromDbDateTime(row.last) : null;
}
