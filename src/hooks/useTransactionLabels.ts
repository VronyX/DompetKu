import { useCategories } from "@/context/CategoriesContext";
import { useWallets } from "@/context/WalletsContext";
import type { Category } from "@/types/category";

// Nama dompet & kategori untuk ditampilkan di baris transaksi. Dipakai Dashboard DAN tab
// Transactions, jadi dipindah ke satu hook supaya tidak ditulis dua kali.
export function useTransactionLabels() {
  const { wallets } = useWallets();
  const { categories } = useCategories();

  // Dicari dari SEMUA dompet (termasuk yang diarsipkan), karena transaksi lama bisa merujuk
  // dompet yang sudah dihapus. Kalau dompet diganti namanya, daftar transaksi langsung ikut
  // berubah tanpa perlu memuat ulang transaksi.
  function getWalletName(walletId: number): string {
    return wallets.find((wallet) => wallet.id === walletId)?.name ?? "?";
  }

  // null = tanpa kategori. Mengembalikan objek kategori utuh (nama + ikon + warna, UI-4b).
  function getCategory(categoryId: number | null): Category | null {
    if (categoryId === null) return null;
    return categories.find((category) => category.id === categoryId) ?? null;
  }

  return { getWalletName, getCategory };
}
