// Tagihan rutin bulanan (Tahap 8): kos, listrik, Netflix, cicilan, dll.
export type RecurringBill = {
  id: number;
  name: string;
  // Perkiraan nominal per bulan (rupiah, INTEGER).
  amount: number;
  // Tanggal jatuh tempo tiap bulan (1–31).
  dueDay: number;
  // Dompet yang biasa dipakai untuk membayar.
  walletId: number;
  categoryId: number | null;
  // Format database "YYYY-MM-DD HH:MM:SS" (UTC). Bulan sebelum tagihan dibuat tidak ditagih.
  createdAt: string;
  // Bulan-bulan yang SUDAH dibayar, mis. ["2026-11", "2026-12"].
  // Bukan kolom tabel: dikumpulkan dari transaksi yang terhubung (lihat getAllRecurringBills).
  paidPeriods: string[];
  isArchived: boolean;
};
