import type { Transaction } from "@/types/transaction";

// Dompet dari transaksi yang TERAKHIR DICATAT (id terbesar), untuk dipilih otomatis di form
// Tambah Transaksi (UI-4c). Biasanya kita mencatat beberapa transaksi dari dompet yang sama
// berturut-turut, jadi ini menghemat satu ketukan setiap kali.
//
// Kenapa id terbesar, bukan occurred_at terbaru? Kalau kemarin kamu mencatat transaksi
// "minggu lalu" dari dompet Tunai, yang terakhir DIPAKAI tetap Tunai, walau tanggalnya lama.
// id AUTOINCREMENT selalu naik, jadi id terbesar = baris yang paling akhir dimasukkan.
//
// Hanya dompet yang ada di `allowedWalletIds` (dompet aktif) yang dihitung. Tidak ketemu -> null.
// Sengaja tidak disimpan di tabel settings: bisa dihitung dari data yang sudah ada.
export function lastUsedWalletId(
  transactions: Transaction[],
  allowedWalletIds: number[],
): number | null {
  let latest: Transaction | null = null;
  for (const transaction of transactions) {
    if (!allowedWalletIds.includes(transaction.walletId)) continue;
    if (latest === null || transaction.id > latest.id) latest = transaction;
  }
  return latest?.walletId ?? null;
}
