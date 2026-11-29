import type { SQLiteDatabase } from "expo-sqlite";

import type { Wallet, WalletType } from "@/types/wallet";

// Semua query untuk tabel `wallets` dikumpulkan di file ini.
// Mirip "Repository" di .NET: halaman tidak menulis SQL sendiri, cukup panggil fungsi di sini.

// Data yang dibutuhkan untuk membuat / mengubah dompet (id & isArchived diatur oleh sistem).
export type WalletInput = Omit<Wallet, "id" | "isArchived">;

// Bentuk baris persis seperti di SQLite: nama kolom snake_case, boolean disimpan sebagai 0/1.
type WalletRow = {
  id: number;
  name: string;
  type: WalletType;
  initial_balance: number;
  is_archived: number;
};

// Baris database -> objek TypeScript yang dipakai di UI (camelCase, boolean asli).
function toWallet(row: WalletRow): Wallet {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    initialBalance: row.initial_balance,
    isArchived: row.is_archived === 1,
  };
}

// READ: semua dompet (termasuk yang diarsipkan; halaman yang memilih mau tampil yang mana).
export async function getAllWallets(db: SQLiteDatabase): Promise<Wallet[]> {
  const rows = await db.getAllAsync<WalletRow>(
    "SELECT id, name, type, initial_balance, is_archived FROM wallets ORDER BY id",
  );
  return rows.map(toWallet);
}

// CREATE: mengembalikan id baru yang dibuat SQLite (AUTOINCREMENT).
export async function insertWallet(db: SQLiteDatabase, input: WalletInput): Promise<number> {
  // Tanda "?" = parameter. Nilainya diisi oleh SQLite dengan aman (anti SQL injection),
  // sama seperti parameter @name di SqlCommand / Dapper.
  const result = await db.runAsync(
    "INSERT INTO wallets (name, type, initial_balance) VALUES (?, ?, ?)",
    input.name,
    input.type,
    input.initialBalance,
  );
  return result.lastInsertRowId;
}

// UPDATE
export async function updateWallet(
  db: SQLiteDatabase,
  id: number,
  input: WalletInput,
): Promise<void> {
  await db.runAsync(
    `UPDATE wallets
     SET name = ?, type = ?, initial_balance = ?, updated_at = datetime('now')
     WHERE id = ?`,
    input.name,
    input.type,
    input.initialBalance,
    id,
  );
}

// DELETE = ARSIP. Data tidak benar-benar dihapus, supaya transaksi lama (Tahap 5)
// tetap punya dompet yang dirujuk.
export async function archiveWallet(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(
    "UPDATE wallets SET is_archived = 1, updated_at = datetime('now') WHERE id = ?",
    id,
  );
}
