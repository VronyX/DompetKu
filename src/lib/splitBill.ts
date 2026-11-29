// Hitungan split bill (Tahap 9). Fungsi murni: tanpa database/React, jadi mudah di-test.
// Semua nominal INTEGER rupiah.

// Bagi `total` rata ke `count` orang. Hasil index 0 = bagian SAYA.
// Rupiah tidak boleh desimal, jadi sisa pembagian (paling banyak count - 1 rupiah)
// dimasukkan ke bagian saya. Contoh: 100.000 / 3 -> [33.334, 33.333, 33.333].
export function splitEvenly(total: number, count: number): number[] {
  if (count <= 0 || total <= 0) return [];
  const base = Math.floor(total / count);
  const remainder = total - base * count;
  return Array.from({ length: count }, (_, index) => (index === 0 ? base + remainder : base));
}

// Bagian saya = total - jumlah bagian orang lain. Bisa negatif kalau bagian orang lain kebanyakan
// (validasi form yang menolaknya).
export function computeMyShare(total: number, otherShares: number[]): number {
  return otherShares.reduce((rest, share) => rest - share, total);
}
