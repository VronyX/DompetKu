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
  isArchived: boolean;
};
