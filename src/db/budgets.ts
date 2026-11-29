import type { SQLiteDatabase } from "expo-sqlite";

import type { BudgetPeriod } from "@/lib/budget";
import { toDbDateTime } from "@/lib/dates";
import type { Budget } from "@/types/budget";

// Semua query untuk tabel `budgets` (pola "Repository", sama seperti wallets.ts).

// Data yang diisi lewat form. id & spent diatur oleh sistem.
export type BudgetInput = Pick<Budget, "categoryId" | "amount">;

type BudgetRow = {
  id: number;
  category_id: number;
  amount: number;
  spent: number;
};

// READ: budget yang aktif, LENGKAP dengan total pengeluaran di periode berjalan.
//
// Kenapa syarat transaksinya ditaruh di ON, bukan di WHERE?
// LEFT JOIN = "semua baris budgets, plus transaksi yang cocok kalau ada".
//   - Syarat di ON    -> hanya memilih transaksi mana yang ikut digabung. Budget yang belum
//                        punya pengeluaran tetap muncul (kolom t.* = NULL -> SUM = NULL -> 0).
//   - Syarat di WHERE -> dicek SETELAH digabung. Baris dengan t.type = NULL tidak lolos
//                        "t.type = 'expense'", jadi budget yang masih 0 malah hilang dari hasil.
// Mirip GroupJoin + DefaultIfEmpty di LINQ.
//
// Batas waktu: occurred_at disimpan sebagai UTC, sedangkan periode dihitung dalam jam lokal
// (25 Nov 00:00 WIB). toDbDateTime() mengubahnya ke UTC (24 Nov 17:00:00), jadi
// perbandingan teksnya benar. end eksklusif: "<", bukan "<=".
export async function getActiveBudgets(
  db: SQLiteDatabase,
  period: BudgetPeriod,
): Promise<Budget[]> {
  const rows = await db.getAllAsync<BudgetRow>(
    `SELECT b.id, b.category_id, b.amount, COALESCE(SUM(t.amount), 0) AS spent
     FROM budgets b
     LEFT JOIN transactions t
       ON t.category_id = b.category_id
      AND t.type = 'expense'
      AND t.status = 'confirmed'
      AND t.is_archived = 0
      AND t.exclude_from_report = 0  -- migrasi 13: transaksi yang di-exclude tidak memakai budget
      AND t.occurred_at >= ?
      AND t.occurred_at < ?
     WHERE b.is_archived = 0
     GROUP BY b.id
     ORDER BY b.id`,
    toDbDateTime(period.start),
    toDbDateTime(period.end),
  );

  return rows.map((row) => ({
    id: row.id,
    categoryId: row.category_id,
    amount: row.amount,
    spent: row.spent,
  }));
}

// CREATE
export async function insertBudget(db: SQLiteDatabase, input: BudgetInput): Promise<number> {
  const result = await db.runAsync(
    "INSERT INTO budgets (category_id, amount) VALUES (?, ?)",
    input.categoryId,
    input.amount,
  );
  return result.lastInsertRowId;
}

// UPDATE
export async function updateBudget(
  db: SQLiteDatabase,
  id: number,
  input: BudgetInput,
): Promise<void> {
  await db.runAsync(
    `UPDATE budgets
     SET category_id = ?, amount = ?, updated_at = datetime('now')
     WHERE id = ?`,
    input.categoryId,
    input.amount,
    id,
  );
}

// DELETE = ARSIP. Transaksinya tidak ikut berubah (budget hanya "batas", bukan uang).
export async function archiveBudget(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(
    "UPDATE budgets SET is_archived = 1, updated_at = datetime('now') WHERE id = ?",
    id,
  );
}
