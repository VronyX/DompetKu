import type { SQLiteDatabase } from "expo-sqlite";

import type { SavingsGoal } from "@/types/savingsGoal";

// Semua query untuk tabel `savings_goals` (pola "Repository", sama seperti wallets.ts).

// Data yang diisi lewat form (semua kolom kecuali id).
export type SavingsGoalInput = Omit<SavingsGoal, "id">;

type SavingsGoalRow = {
  id: number;
  name: string;
  target_amount: number;
  target_date: string | null;
  wallet_id: number;
  is_emergency_fund: number; // SQLite tidak punya boolean: 0/1
};

// READ: target yang aktif saja. Uang terkumpul tidak diambil di sini: cukup baca saldo dompetnya
// dari WalletsContext (sudah dihitung SQL di getAllWallets), jadi tidak perlu query kedua.
export async function getActiveGoals(db: SQLiteDatabase): Promise<SavingsGoal[]> {
  const rows = await db.getAllAsync<SavingsGoalRow>(
    `SELECT id, name, target_amount, target_date, wallet_id, is_emergency_fund
     FROM savings_goals
     WHERE is_archived = 0
     ORDER BY target_date IS NULL, target_date, id`,
    // "target_date IS NULL" bernilai 0/1 -> yang punya tenggat (0) tampil duluan,
    // urut dari tenggat terdekat; yang tanpa tenggat di akhir.
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    targetAmount: row.target_amount,
    targetDate: row.target_date,
    walletId: row.wallet_id,
    isEmergencyFund: row.is_emergency_fund === 1,
  }));
}

// CREATE
export async function insertGoal(db: SQLiteDatabase, input: SavingsGoalInput): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO savings_goals (name, target_amount, target_date, wallet_id, is_emergency_fund)
     VALUES (?, ?, ?, ?, ?)`,
    input.name,
    input.targetAmount,
    input.targetDate,
    input.walletId,
    input.isEmergencyFund ? 1 : 0,
  );
  return result.lastInsertRowId;
}

// UPDATE
export async function updateGoal(
  db: SQLiteDatabase,
  id: number,
  input: SavingsGoalInput,
): Promise<void> {
  await db.runAsync(
    `UPDATE savings_goals
     SET name = ?, target_amount = ?, target_date = ?, wallet_id = ?, is_emergency_fund = ?,
         updated_at = datetime('now')
     WHERE id = ?`,
    input.name,
    input.targetAmount,
    input.targetDate,
    input.walletId,
    input.isEmergencyFund ? 1 : 0,
    id,
  );
}

// DELETE = ARSIP. Dompet & uangnya tetap ada; hanya targetnya yang hilang.
export async function archiveGoal(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(
    "UPDATE savings_goals SET is_archived = 1, updated_at = datetime('now') WHERE id = ?",
    id,
  );
}
