// Helper untuk kolom input nominal rupiah.
// Di layar user melihat "5.250.000", tapi yang kita simpan tetap integer 5250000.

// Batas digit supaya angka tidak melewati batas aman integer JavaScript
// (Number.MAX_SAFE_INTEGER ~ 9 kuadriliun). 15 digit = ratusan triliun, lebih dari cukup.
const MAX_DIGITS = 15;

// Teks ketikan -> integer. Semua karakter selain angka dibuang.
// Contoh: "5.250.000" -> 5250000, "" -> null (belum diisi)
export function parseRupiahInput(text: string): number | null {
  const digits = text.replace(/\D/g, "").slice(0, MAX_DIGITS);
  if (digits === "") return null;
  return parseInt(digits, 10);
}

// Integer -> teks dengan titik ribuan, TANPA "Rp" (karena "Rp" ditampilkan terpisah di depan input).
// Contoh: 5250000 -> "5.250.000", null -> ""
export function formatRupiahInput(amount: number | null): string {
  if (amount === null) return "";
  return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
