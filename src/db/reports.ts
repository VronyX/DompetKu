import type { SQLiteDatabase } from "expo-sqlite";

import { fromDbDateTime, toDbDateTime } from "@/lib/dates";
import { monthKey } from "@/lib/transactionMonths";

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
       AND exclude_from_report = 0  -- migrasi 13
       AND occurred_at >= ?
       AND occurred_at < ?`,
    toDbDateTime(start),
    toDbDateTime(end),
  );
  return row ?? { income: 0, expense: 0 };
}

// Kapan gaji terakhir dicatat: pemasukan confirmed dengan kategori bawaan "Salary" (migrasi 3, diganti nama di migrasi 11).
// null = belum pernah. Dipakai tombol "Gaji masuk" di beranda (shouldPromptSalary()).
// MAX() pada teks "YYYY-MM-DD HH:MM:SS" aman, karena formatnya urut seperti angka.
export async function getLastSalaryAt(db: SQLiteDatabase): Promise<Date | null> {
  const row = await db.getFirstAsync<{ last: string | null }>(
    `SELECT MAX(t.occurred_at) AS last
     FROM transactions t
     JOIN categories c ON c.id = t.category_id
     WHERE t.type = 'income'
       AND c.name = 'Salary'
       AND t.status = 'confirmed'
       AND t.is_archived = 0`,
  );
  return row?.last ? fromDbDateTime(row.last) : null;
}

// Total pengeluaran per kategori dalam rentang [start, end), terbesar dulu (UI-3, grafik donut).
// LEFT JOIN: pengeluaran tanpa kategori tetap ikut (category_id NULL -> name NULL).
// GROUP BY t.category_id = satu baris per kategori (mirip GroupBy + Sum di LINQ).
export type CategoryTotal = {
  categoryId: number | null;
  name: string | null;
  total: number;
};

export async function getExpenseByCategory(
  db: SQLiteDatabase,
  start: Date,
  end: Date,
): Promise<CategoryTotal[]> {
  return db.getAllAsync<CategoryTotal>(
    `SELECT t.category_id AS categoryId, c.name AS name, SUM(t.amount) AS total
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.type = 'expense'
       AND t.status = 'confirmed'
       AND t.is_archived = 0
       AND t.exclude_from_report = 0  -- migrasi 13
       AND t.occurred_at >= ?
       AND t.occurred_at < ?
     GROUP BY t.category_id
     ORDER BY total DESC`,
    toDbDateTime(start),
    toDbDateTime(end),
  );
}

export type MonthIncomeExpense = IncomeExpense & {
  month: string; // "YYYY-MM"
};

// Pemasukan & pengeluaran per bulan kalender, untuk `count` bulan terakhir (termasuk bulan ini),
// urut dari lama ke baru (UI-3, grafik batang).
// Sengaja memakai getIncomeExpense() sekali per bulan (6 query kecil, dijalankan bersamaan),
// bukan satu query GROUP BY bulan: batas bulan dihitung dalam jam LOKAL di JavaScript
// (sama seperti budget), jadi tidak bergantung pada pengaturan zona waktu SQLite.
export async function getMonthlyIncomeExpense(
  db: SQLiteDatabase,
  today: Date,
  count: number,
): Promise<MonthIncomeExpense[]> {
  const months = Array.from({ length: count }, (_, i) => {
    // i = 0 -> bulan paling lama. new Date(2026, -1, 1) otomatis jadi Des 2025.
    const start = new Date(today.getFullYear(), today.getMonth() - (count - 1 - i), 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    return { start, end };
  });
  const totals = await Promise.all(
    months.map(({ start, end }) => getIncomeExpense(db, start, end)),
  );
  return totals.map((total, i) => ({ ...total, month: monthKey(months[i].start) }));
}
