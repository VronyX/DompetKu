// Kategori hanya untuk pengeluaran & pemasukan. Transfer dan hutang tidak berkategori,
// karena tidak ikut laporan pemasukan/pengeluaran.
export type CategoryType = "expense" | "income";

// Kunci warna kategori (disimpan di kolom categories.color). Database hanya menyimpan KUNCINYA;
// kode hex-nya ada di tema (src/theme/colors.ts), supaya bisa beda untuk mode terang & gelap.
export const categoryColorKeys = [
  "blue",
  "orange",
  "teal",
  "yellow",
  "pink",
  "purple",
  "red",
  "green",
  "gray",
  // Ditambahkan di migrasi 12 (lebih banyak kategori = butuh lebih banyak warna).
  "indigo",
  "cyan",
  "lime",
  "brown",
] as const;

// `typeof array[number]` = gabungan semua isi array: "blue" | "orange" | ... (mirip enum di C#).
export type CategoryColor = (typeof categoryColorKeys)[number];

export type Category = {
  id: number;
  name: string;
  type: CategoryType;
  // Nama ikon Ionicons, mis. "fast-food" (lihat CategoryIcon).
  icon: string;
  color: CategoryColor;
  isArchived: boolean;
};
