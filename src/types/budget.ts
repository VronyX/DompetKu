// Budget = batas belanja satu kategori pengeluaran per periode (Tahap 10a).
// Periode = siklus gajian (dari tanggal gajian sampai sehari sebelum gajian berikutnya),
// atau bulan kalender kalau tanggal gajian belum diatur. Lihat src/lib/budget.ts.
export type Budget = {
  id: number;
  categoryId: number;
  // Batas per periode (rupiah, INTEGER).
  amount: number;
  // Total pengeluaran kategori ini di periode BERJALAN.
  // Bukan kolom tabel: dihitung oleh SQL dari transaksi (lihat getActiveBudgets).
  spent: number;
};
