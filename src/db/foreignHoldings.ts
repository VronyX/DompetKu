import type { SQLiteDatabase } from "expo-sqlite";

import type { ForeignHolding } from "@/types/foreignHolding";

// Semua query untuk tabel `foreign_holdings` (pola "Repository", sama seperti savingsGoals.ts).

// Data yang diisi lewat form (semua kolom kecuali id).
export type ForeignHoldingInput = Omit<ForeignHolding, "id">;

type ForeignHoldingRow = {
  id: number;
  currency: string;
  amount: number;
  note: string | null;
};

// READ: yang aktif saja, dikelompokkan per mata uang (urutan dibuat di dalam kelompok).
export async function getActiveHoldings(db: SQLiteDatabase): Promise<ForeignHolding[]> {
  const rows = await db.getAllAsync<ForeignHoldingRow>(
    `SELECT id, currency, amount, note
     FROM foreign_holdings
     WHERE is_archived = 0
     ORDER BY currency, id`,
  );
  // Nama kolom sudah sama dengan nama properti, jadi baris bisa dipakai langsung.
  return rows.map((row) => ({ ...row }));
}

// CREATE
export async function insertHolding(
  db: SQLiteDatabase,
  input: ForeignHoldingInput,
): Promise<number> {
  const result = await db.runAsync(
    "INSERT INTO foreign_holdings (currency, amount, note) VALUES (?, ?, ?)",
    input.currency,
    input.amount,
    input.note,
  );
  return result.lastInsertRowId;
}

// UPDATE: jumlah valas langsung diganti (tidak ada transaksi valas).
export async function updateHolding(
  db: SQLiteDatabase,
  id: number,
  input: ForeignHoldingInput,
): Promise<void> {
  await db.runAsync(
    `UPDATE foreign_holdings
     SET currency = ?, amount = ?, note = ?, updated_at = datetime('now')
     WHERE id = ?`,
    input.currency,
    input.amount,
    input.note,
    id,
  );
}

// DELETE = ARSIP (aturan aplikasi: tidak ada hapus permanen).
export async function archiveHolding(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(
    "UPDATE foreign_holdings SET is_archived = 1, updated_at = datetime('now') WHERE id = ?",
    id,
  );
}
