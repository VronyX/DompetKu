import type { SQLiteDatabase } from "expo-sqlite";

import type { Transaction, TransactionStatus, TransactionType } from "@/types/transaction";

// Semua query untuk tabel `transactions` (pola "Repository", sama seperti src/db/wallets.ts).

// Data yang diisi lewat form. Kolom lain (status, is_archived, dll.) diatur oleh sistem.
export type TransactionInput = {
  walletId: number;
  // Dompet tujuan. WAJIB diisi untuk transfer, WAJIB null untuk jenis lain
  // (database menolaknya lewat CHECK kalau aturan ini dilanggar).
  toWalletId: number | null;
  type: TransactionType;
  amount: number;
  note: string | null;
  categoryId: number | null;
  occurredAt: string; // format database, lihat toDbDateTime()
};

type TransactionRow = {
  id: number;
  wallet_id: number;
  to_wallet_id: number | null;
  type: TransactionType;
  amount: number;
  note: string | null;
  category_id: number | null;
  occurred_at: string;
  debt_id: number | null;
  status: TransactionStatus;
  is_archived: number;
};

function toTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    walletId: row.wallet_id,
    toWalletId: row.to_wallet_id,
    type: row.type,
    amount: row.amount,
    note: row.note,
    categoryId: row.category_id,
    occurredAt: row.occurred_at,
    debtId: row.debt_id,
    status: row.status,
    isArchived: row.is_archived === 1,
  };
}

// Kolom yang dibaca, dipakai bersama oleh semua query SELECT di file ini.
const COLUMNS = `id, wallet_id, to_wallet_id, type, amount, note, category_id, occurred_at, debt_id,
  status, is_archived`;

// Jumlah transaksi yang dimuat ke layar beranda. Nanti (laporan/riwayat) bisa ditambah filter per bulan.
const RECENT_LIMIT = 50;

// READ: transaksi terbaru yang belum dihapus, paling baru di atas.
// "id DESC" sebagai pengurut kedua: kalau waktunya sama persis, yang dicatat terakhir di atas.
export async function getRecentTransactions(db: SQLiteDatabase): Promise<Transaction[]> {
  const rows = await db.getAllAsync<TransactionRow>(
    `SELECT ${COLUMNS}
     FROM transactions
     WHERE is_archived = 0
     ORDER BY occurred_at DESC, id DESC
     LIMIT ?`,
    RECENT_LIMIT,
  );
  return rows.map(toTransaction);
}

// READ: semua transaksi (belum dihapus) milik satu hutang/piutang, paling lama di atas.
// Dipakai halaman detail hutang untuk menampilkan riwayat pinjam & pelunasan (Tahap 9).
export async function getTransactionsByDebt(
  db: SQLiteDatabase,
  debtId: number,
): Promise<Transaction[]> {
  const rows = await db.getAllAsync<TransactionRow>(
    `SELECT ${COLUMNS}
     FROM transactions
     WHERE debt_id = ? AND is_archived = 0
     ORDER BY occurred_at, id`,
    debtId,
  );
  return rows.map(toTransaction);
}

// Penghubung ke tagihan rutin (Tahap 8): transaksi ini membayar tagihan mana, untuk bulan apa.
// Sengaja dipisah dari TransactionInput: hanya diisi saat MEMBUAT transaksi lewat tombol "Bayar",
// dan tidak ikut berubah saat transaksinya diubah lewat form biasa.
export type BillLink = {
  recurringBillId: number;
  billPeriod: string; // "YYYY-MM", lihat toPeriod()
};

// Penghubung opsional saat MEMBUAT transaksi. Transaksi biasa: kosong -> semua kolomnya NULL.
// - billLink: pembayaran tagihan rutin (Tahap 8)
// - debtId:   transaksi debt_out / debt_in milik hutang/piutang (Tahap 9)
export type TransactionLinks = {
  billLink?: BillLink;
  debtId?: number;
};

// CREATE
export async function insertTransaction(
  db: SQLiteDatabase,
  input: TransactionInput,
  links: TransactionLinks = {},
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO transactions
       (wallet_id, to_wallet_id, type, amount, note, category_id, occurred_at,
        recurring_bill_id, bill_period, debt_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.walletId,
    input.toWalletId,
    input.type,
    input.amount,
    input.note,
    input.categoryId,
    input.occurredAt,
    links.billLink?.recurringBillId ?? null,
    links.billLink?.billPeriod ?? null,
    links.debtId ?? null,
  );
  return result.lastInsertRowId;
}

// UPDATE. Penghubung (tagihan, hutang) sengaja tidak ikut diubah.
export async function updateTransaction(
  db: SQLiteDatabase,
  id: number,
  input: TransactionInput,
): Promise<void> {
  await db.runAsync(
    `UPDATE transactions
     SET wallet_id = ?, to_wallet_id = ?, type = ?, amount = ?, note = ?, category_id = ?,
         occurred_at = ?, updated_at = datetime('now')
     WHERE id = ?`,
    input.walletId,
    input.toWalletId,
    input.type,
    input.amount,
    input.note,
    input.categoryId,
    input.occurredAt,
    id,
  );
}

// DELETE = ARSIP. Transaksi yang diarsipkan tidak lagi dihitung ke saldo.
export async function archiveTransaction(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(
    "UPDATE transactions SET is_archived = 1, updated_at = datetime('now') WHERE id = ?",
    id,
  );
}
