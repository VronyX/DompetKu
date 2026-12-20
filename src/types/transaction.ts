// Semua jenis transaksi. Tahap 5 baru memakai "expense" dan "income" di form.
// - transfer: pindah uang antar dompet (Tahap 7), termasuk bayar tagihan kartu kredit
// - debt_out: uang keluar untuk dipinjamkan / menalangi orang lain (Tahap 9)
// - debt_in:  uang masuk dari pinjaman / pelunasan piutang (Tahap 9)
export type TransactionType = "expense" | "income" | "transfer" | "debt_out" | "debt_in";

// "draft" = hasil baca notifikasi m-banking (Tahap 11), belum dikonfirmasi; tidak dihitung ke saldo.
export type TransactionStatus = "confirmed" | "draft";

export type Transaction = {
  id: number;
  walletId: number;
  toWalletId: number | null;
  type: TransactionType;
  // Rupiah, INTEGER, selalu positif.
  amount: number;
  note: string | null;
  // null = tanpa kategori (transaksi lama sebelum Tahap 6, atau transfer/hutang).
  categoryId: number | null;
  // Format database: "YYYY-MM-DD HH:MM:SS" (UTC). Ubah ke Date dengan fromDbDateTime().
  occurredAt: string;
  // Hutang/piutang yang terhubung (Tahap 9). Hanya diisi untuk debt_out / debt_in.
  debtId: number | null;
  status: TransactionStatus;
  // true = tidak ikut laporan pemasukan/pengeluaran (saldo tetap berubah). Migrasi 13.
  // Hanya bisa true untuk expense/income.
  excludeFromReport: boolean;
  // Migrasi 15: baris ini adalah FEE milik transfer dengan id ini (selalu jenis expense).
  // null = transaksi biasa. Fee diubah/dihapus lewat transfernya, bukan sendiri.
  feeForId: number | null;
  // Migrasi 17, khusus belanja (expense) pakai kartu kredit / paylater:
  // bulan jatuh tempo tagihan pertama ("YYYY-MM"). null = ikut tagihan terdekat.
  billMonth: string | null;
  // Dicicil berapa bulan (1 = tidak dicicil).
  installmentMonths: number;
  isArchived: boolean;
};
