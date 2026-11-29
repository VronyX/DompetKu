// Kategori hanya untuk pengeluaran & pemasukan. Transfer dan hutang tidak berkategori,
// karena tidak ikut laporan pemasukan/pengeluaran.
export type CategoryType = "expense" | "income";

export type Category = {
  id: number;
  name: string;
  type: CategoryType;
  isArchived: boolean;
};
