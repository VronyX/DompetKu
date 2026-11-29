// Jenis dompet yang didukung. Disimpan sebagai string biasa supaya mudah masuk SQLite nanti.
export type WalletType = "bank" | "ewallet" | "cash" | "credit_card";

export type Wallet = {
  id: number;
  name: string;
  type: WalletType;
  // Saldo awal dalam rupiah (INTEGER, tidak pernah desimal).
  // Saldo saat ini TIDAK disimpan; selalu dihitung dari initialBalance + transaksi.
  initialBalance: number;
  // Saldo saat ini = hasil HITUNGAN query SQL (lihat getAllWallets), bukan kolom di tabel.
  balance: number;
  // --- Khusus kartu kredit (Tahap 7). Dompet lain selalu null. ---
  // Limit kartu dalam rupiah.
  creditLimit: number | null;
  // Tanggal cetak tagihan tiap bulan (1–31).
  statementDay: number | null;
  // Tanggal jatuh tempo tiap bulan (1–31).
  dueDay: number | null;
  // true = saldonya tidak dijumlahkan ke total (Total balance, Safe to spend, net worth). Migrasi 13.
  excludeFromTotal: boolean;
  isArchived: boolean;
};
