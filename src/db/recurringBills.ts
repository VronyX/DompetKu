import type { SQLiteDatabase } from "expo-sqlite";

import type { RecurringBill } from "@/types/recurringBill";

// Semua query untuk tabel `recurring_bills` (pola "Repository", sama seperti wallets.ts).

// Data yang diisi lewat form. id, createdAt, paidPeriods, isArchived diatur oleh sistem.
export type RecurringBillInput = Pick<
  RecurringBill,
  "name" | "amount" | "dueDay" | "walletId" | "categoryId"
>;

type RecurringBillRow = {
  id: number;
  name: string;
  amount: number;
  due_day: number;
  wallet_id: number;
  category_id: number | null;
  created_at: string;
  is_archived: number;
};

// READ: semua tagihan (termasuk arsip), LENGKAP dengan bulan-bulan yang sudah dibayar.
//
// Dua query sederhana, lalu digabung di JavaScript:
//   1. daftar tagihan
//   2. pasangan (tagihan, bulan) dari transaksi pembayaran yang masih berlaku
// Alternatifnya satu query dengan GROUP_CONCAT, tapi hasilnya string yang harus dipecah lagi;
// dua query lebih mudah dibaca. Datanya sedikit, jadi tidak masalah untuk kecepatan.
export async function getAllRecurringBills(db: SQLiteDatabase): Promise<RecurringBill[]> {
  const rows = await db.getAllAsync<RecurringBillRow>(
    `SELECT id, name, amount, due_day, wallet_id, category_id, created_at, is_archived
     FROM recurring_bills
     ORDER BY due_day, id`,
  );

  // Sama seperti saldo: hanya transaksi confirmed & belum diarsipkan yang dihitung.
  // Kalau transaksi pembayarannya dihapus, bulan itu otomatis kembali "belum dibayar".
  const payments = await db.getAllAsync<{ recurring_bill_id: number; bill_period: string }>(
    `SELECT DISTINCT recurring_bill_id, bill_period
     FROM transactions
     WHERE recurring_bill_id IS NOT NULL
       AND status = 'confirmed'
       AND is_archived = 0`,
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    amount: row.amount,
    dueDay: row.due_day,
    walletId: row.wallet_id,
    categoryId: row.category_id,
    createdAt: row.created_at,
    paidPeriods: payments
      .filter((payment) => payment.recurring_bill_id === row.id)
      .map((payment) => payment.bill_period),
    isArchived: row.is_archived === 1,
  }));
}

// CREATE
export async function insertRecurringBill(
  db: SQLiteDatabase,
  input: RecurringBillInput,
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO recurring_bills (name, amount, due_day, wallet_id, category_id)
     VALUES (?, ?, ?, ?, ?)`,
    input.name,
    input.amount,
    input.dueDay,
    input.walletId,
    input.categoryId,
  );
  return result.lastInsertRowId;
}

// UPDATE
export async function updateRecurringBill(
  db: SQLiteDatabase,
  id: number,
  input: RecurringBillInput,
): Promise<void> {
  await db.runAsync(
    `UPDATE recurring_bills
     SET name = ?, amount = ?, due_day = ?, wallet_id = ?, category_id = ?,
         updated_at = datetime('now')
     WHERE id = ?`,
    input.name,
    input.amount,
    input.dueDay,
    input.walletId,
    input.categoryId,
    id,
  );
}

// DELETE = ARSIP. Transaksi pembayaran lama tetap menunjuk ke tagihan ini.
export async function archiveRecurringBill(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(
    "UPDATE recurring_bills SET is_archived = 1, updated_at = datetime('now') WHERE id = ?",
    id,
  );
}
