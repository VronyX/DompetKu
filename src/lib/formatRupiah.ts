// Mengubah angka rupiah (integer) menjadi teks untuk ditampilkan.
// Contoh: 150000 -> "Rp150.000", -1200000 -> "-Rp1.200.000"
export function formatRupiah(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  // Titik sebagai pemisah ribuan, ditulis manual supaya hasilnya sama di semua HP
  // (dukungan locale "id-ID" pada Intl bisa berbeda-beda antar perangkat).
  const digits = Math.abs(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}Rp${digits}`;
}
