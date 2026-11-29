import { useCategories } from "@/context/CategoriesContext";
import { useWallets } from "@/context/WalletsContext";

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

  // null = tanpa kategori.
  function getCategoryName(categoryId: number | null): string | null {
    if (categoryId === null) return null;
    return categories.find((category) => category.id === categoryId)?.name ?? null;
  }

  return { getWalletName, getCategoryName };
}
