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
  // Tidak ikut laporan (migrasi 13). Untuk jenis selain expense/income selalu disimpan false.
  excludeFromReport: boolean;
  // Migrasi 17, khusus belanja pakai kartu kredit / paylater (diisi form transaksi).
  // Boleh dilewati (opsional): kosong = null / 1 = ikut tagihan terdekat, tidak dicicil.
  billMonth?: string | null;
  installmentMonths?: number;
};

// Aturan: bulan tagihan & cicilan hanya berarti untuk pengeluaran. Jenis lain (dan pengeluaran
// tanpa bulan tagihan) selalu disimpan NULL / 1, supaya aturan ini dijaga di satu tempat.
function billingValues(input: TransactionInput): [string | null, number] {
  if (input.type !== "expense" || !input.billMonth) return [null, 1];
  return [input.billMonth, input.installmentMonths ?? 1];
}

// Aturan: hanya pemasukan/pengeluaran yang bisa di-exclude dari laporan.
// Dipakai saat INSERT/UPDATE supaya aturan ini dijaga di satu tempat.
function excludeValue(input: TransactionInput): number {
  return input.excludeFromReport && (input.type === "expense" || input.type === "income") ? 1 : 0;
}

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
  exclude_from_report: number;
  fee_for_id: number | null;
  bill_month: string | null;
  installment_months: number;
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
    excludeFromReport: row.exclude_from_report === 1,
    feeForId: row.fee_for_id,
    billMonth: row.bill_month,
    installmentMonths: row.installment_months,
    isArchived: row.is_archived === 1,
  };
}

// Kolom yang dibaca, dipakai bersama oleh semua query SELECT di file ini.
const COLUMNS = `id, wallet_id, to_wallet_id, type, amount, note, category_id, occurred_at, debt_id,
  status, exclude_from_report, fee_for_id, bill_month, installment_months, is_archived`;

// READ: SEMUA transaksi yang belum dihapus, paling baru di atas.
// UI-2: dulu dibatasi 50 terbaru; sekarang tab Transactions butuh semua bulan.
// Untuk aplikasi satu orang (ribuan baris), memuat semuanya ke memori masih ringan.
// "id DESC" sebagai pengurut kedua: kalau waktunya sama persis, yang dicatat terakhir di atas.
export async function getAllTransactions(db: SQLiteDatabase): Promise<Transaction[]> {
  const rows = await db.getAllAsync<TransactionRow>(
    `SELECT ${COLUMNS}
     FROM transactions
     WHERE is_archived = 0
     ORDER BY occurred_at DESC, id DESC`,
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
// - feeForId: baris fee (expense) milik sebuah transfer (migrasi 15)
export type TransactionLinks = {
  billLink?: BillLink;
  debtId?: number;
  feeForId?: number;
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
        recurring_bill_id, bill_period, debt_id, fee_for_id, exclude_from_report,
        bill_month, installment_months)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
    links.feeForId ?? null,
    excludeValue(input),
    ...billingValues(input),
  );
  return result.lastInsertRowId;
}

// READ: id baris fee (yang belum dihapus) milik sebuah transfer, atau null kalau tidak ada fee.
export async function findFeeId(db: SQLiteDatabase, transferId: number): Promise<number | null> {
  const row = await db.getFirstAsync<{ id: number }>(
    "SELECT id FROM transactions WHERE fee_for_id = ? AND is_archived = 0",
    transferId,
  );
  return row?.id ?? null;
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
         occurred_at = ?, exclude_from_report = ?, bill_month = ?, installment_months = ?,
         updated_at = datetime('now')
     WHERE id = ?`,
    input.walletId,
    input.toWalletId,
    input.type,
    input.amount,
    input.note,
    input.categoryId,
    input.occurredAt,
    excludeValue(input),
    ...billingValues(input),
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
