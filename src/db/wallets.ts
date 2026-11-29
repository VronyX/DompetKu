import type { SQLiteDatabase } from "expo-sqlite";

import type { Wallet, WalletType } from "@/types/wallet";

// Semua query untuk tabel `wallets` dikumpulkan di file ini.
// Mirip "Repository" di .NET: halaman tidak menulis SQL sendiri, cukup panggil fungsi di sini.

// Data yang dibutuhkan untuk membuat / mengubah dompet
// (id & isArchived diatur oleh sistem, balance dihitung dari transaksi).
export type WalletInput = Omit<Wallet, "id" | "isArchived" | "balance">;

// Bentuk baris persis seperti di SQLite: nama kolom snake_case, boolean disimpan sebagai 0/1.
type WalletRow = {
  id: number;
  name: string;
  type: WalletType;
  initial_balance: number;
  credit_limit: number | null;
  statement_day: number | null;
  due_day: number | null;
  exclude_from_total: number;
  is_archived: number;
  balance: number; // kolom hasil hitungan (alias "AS balance"), bukan kolom tabel
};

// Baris database -> objek TypeScript yang dipakai di UI (camelCase, boolean asli).
function toWallet(row: WalletRow): Wallet {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    initialBalance: row.initial_balance,
    balance: row.balance,
    creditLimit: row.credit_limit,
    statementDay: row.statement_day,
    dueDay: row.due_day,
    excludeFromTotal: row.exclude_from_total === 1,
    isArchived: row.is_archived === 1,
  };
}

// READ: semua dompet (termasuk yang diarsipkan; halaman yang memilih mau tampil yang mana),
// LENGKAP dengan saldo saat ini yang dihitung SQLite.
//
// Saldo = initial_balance + total efek semua transaksi dompet ini.
// Efek tiap transaksi ditentukan oleh CASE (mirip switch di C#):
//   income, debt_in            -> uang masuk  (+amount)
//   expense, debt_out          -> uang keluar (-amount)
//   transfer, dompet ini asal  -> uang keluar (-amount)
//   transfer, dompet ini tujuan-> uang masuk  (+amount)
// Hanya transaksi confirmed & belum diarsipkan yang dihitung.
// COALESCE(..., 0): kalau dompet belum punya transaksi, SUM menghasilkan NULL -> diganti 0.
export async function getAllWallets(db: SQLiteDatabase): Promise<Wallet[]> {
  const rows = await db.getAllAsync<WalletRow>(
    `SELECT
       w.id, w.name, w.type, w.initial_balance, w.is_archived,
       w.credit_limit, w.statement_day, w.due_day, w.exclude_from_total,
       w.initial_balance + COALESCE((
         SELECT SUM(
           CASE
             WHEN t.type = 'transfer' AND t.to_wallet_id = w.id THEN  t.amount
             WHEN t.type IN ('income', 'debt_in')               THEN  t.amount
             WHEN t.type IN ('expense', 'debt_out', 'transfer') THEN -t.amount
             ELSE 0
           END
         )
         FROM transactions t
         WHERE (t.wallet_id = w.id OR t.to_wallet_id = w.id)
           AND t.status = 'confirmed'
           AND t.is_archived = 0
       ), 0) AS balance
     FROM wallets w
     ORDER BY w.sort_order, w.id`,
    // Migrasi 14: urutan diatur user (sort_order). w.id = cadangan kalau ada angka yang sama.
  );
  return rows.map(toWallet);
}

// CREATE: mengembalikan id baru yang dibuat SQLite (AUTOINCREMENT).
export async function insertWallet(db: SQLiteDatabase, input: WalletInput): Promise<number> {
  // Tanda "?" = parameter. Nilainya diisi oleh SQLite dengan aman (anti SQL injection),
  // sama seperti parameter @name di SqlCommand / Dapper.
  const result = await db.runAsync(
    // sort_order: dompet baru selalu masuk paling akhir (angka terbesar + 1).
    // COALESCE(..., 0): kalau belum ada dompet sama sekali, MAX menghasilkan NULL -> 0.
    `INSERT INTO wallets
       (name, type, initial_balance, credit_limit, statement_day, due_day, exclude_from_total,
        sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?,
       (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM wallets))`,
    input.name,
    input.type,
    input.initialBalance,
    input.creditLimit,
    input.statementDay,
    input.dueDay,
    input.excludeFromTotal ? 1 : 0,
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
     SET name = ?, type = ?, initial_balance = ?,
         credit_limit = ?, statement_day = ?, due_day = ?, exclude_from_total = ?,
         updated_at = datetime('now')
     WHERE id = ?`,
    input.name,
    input.type,
    input.initialBalance,
    input.creditLimit,
    input.statementDay,
    input.dueDay,
    input.excludeFromTotal ? 1 : 0,
    id,
  );
}

// Simpan urutan baru. `orderedIds` = id dompet dari atas ke bawah,
// jadi dompet pertama dapat sort_order 1, kedua 2, dst.
//
// withTransactionAsync = transaksi database (mirip BeginTransaction() + Commit() di .NET):
// kalau salah satu UPDATE gagal, SEMUA perubahan dibatalkan (rollback),
// jadi urutan tidak pernah tersimpan setengah-setengah.
export async function reorderWallets(db: SQLiteDatabase, orderedIds: number[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [index, id] of orderedIds.entries()) {
      await db.runAsync("UPDATE wallets SET sort_order = ? WHERE id = ?", index + 1, id);
    }
  });
}

// DELETE = ARSIP. Data tidak benar-benar dihapus, supaya transaksi lama (Tahap 5)
// tetap punya dompet yang dirujuk.
export async function archiveWallet(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(
    "UPDATE wallets SET is_archived = 1, updated_at = datetime('now') WHERE id = ?",
    id,
  );
}
