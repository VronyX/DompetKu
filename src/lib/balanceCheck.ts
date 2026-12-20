// Cek saldo sebelum uang keluar: dompet bank / e-wallet / cash tidak boleh minus.
// Kartu kredit / paylater boleh minus (saldo minus = utang), jadi tidak dicek.
// Fungsi murni (tidak menyentuh database/UI), diuji di src/lib/__tests__/balanceCheck.test.ts.
//
// Import relatif ("./formatRupiah") supaya Jest bisa menemukannya, sama seperti safeToSpend.ts.

import type { TransactionType } from "@/types/transaction";
import type { WalletType } from "@/types/wallet";

import { formatRupiah } from "./formatRupiah";

type WalletLike = { id: number; name: string; type: WalletType; balance: number };

// Pesan error kalau `outgoing` lebih besar dari saldo, atau null kalau aman.
// refund = uang yang "dikembalikan dulu" ke saldo sebelum dicek. Dipakai saat MENGUBAH transaksi:
// saldo sekarang sudah dipotong versi lama transaksi itu, jadi versi lama dihitung ulang dulu.
export function insufficientBalanceError(
  wallet: WalletLike,
  outgoing: number,
  refund = 0,
): string | null {
  if (wallet.type === "credit_card" || outgoing <= 0) return null;
  const available = wallet.balance + refund;
  if (outgoing <= available) return null;
  return `Not enough balance in ${wallet.name}: ${formatRupiah(Math.max(available, 0))} available.`;
}

// Jenis yang membuat uang KELUAR dari dompet asal (wallet_id).
const outgoingTypes: TransactionType[] = ["expense", "transfer", "debt_out"];

// Seberapa besar transaksi LAMA mengurangi saldo dompet `walletId` (minus = malah menambah).
// Contoh: expense 100rb dari BCA -> 100rb; transfer 1jt BCA -> GoPay dengan fee 2.500:
// untuk BCA 1.002.500, untuk GoPay -1.000.000 (GoPay bertambah karenanya).
export function previousOutflow(
  old: { walletId: number; toWalletId: number | null; type: TransactionType; amount: number },
  oldFee: number,
  walletId: number,
): number {
  let outflow = 0;
  if (old.walletId === walletId) {
    if (outgoingTypes.includes(old.type)) {
      outflow += old.amount + (old.type === "transfer" ? oldFee : 0);
    } else {
      outflow -= old.amount; // income / debt_in menambah saldo
    }
  }
  if (old.type === "transfer" && old.toWalletId === walletId) outflow -= old.amount;
  return outflow;
}
