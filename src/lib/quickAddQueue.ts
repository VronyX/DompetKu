// Tahap 18b: menentukan nasib catatan dari widget (antrean) saat aplikasi dibuka.
// Lengkap & saldonya cukup -> "ready" (langsung jadi transaksi); selain itu -> "review"
// (tampil di kartu Needs review). Fungsi murni, diuji di __tests__/quickAddQueue.test.ts.
//
// Aturannya sengaja sama dengan input cepat di Dashboard (QuickInput.tsx).

import type { Wallet } from "@/types/wallet";

import type { QueuedQuickAdd } from "../../modules/quick-add-widget";
import { insufficientBalanceError } from "./balanceCheck";
import { parseQuickInput, type QuickInputResult } from "./quickInput";

// Kenapa sebuah catatan perlu dicek. "failed" = penyimpanan ke database gagal.
export type ReviewReason = "amount" | "wallet" | "balance" | "failed";

export type ReadyQuickAdd = {
  item: QueuedQuickAdd;
  parsed: QuickInputResult & { amount: number }; // amount pasti terisi
  wallet: QuickAddWallet;
};

export type ReviewQuickAdd = {
  item: QueuedQuickAdd;
  parsed: QuickInputResult;
  reason: ReviewReason;
};

// Hanya kolom yang dibutuhkan, supaya data di test tetap pendek.
type QuickAddWallet = Pick<
  Wallet,
  "id" | "name" | "type" | "balance" | "isArchived" | "excludeFromTotal"
>;

export const reviewReasonLabels: Record<ReviewReason, string> = {
  amount: "Amount missing",
  wallet: "Wallet missing",
  balance: "Not enough balance",
  failed: "Couldn't save",
};

export function planQuickAdds(
  items: QueuedQuickAdd[],
  wallets: QuickAddWallet[],
): { ready: ReadyQuickAdd[]; review: ReviewQuickAdd[] } {
  const activeWallets = wallets.filter((wallet) => !wallet.isArchived);
  // Saldo berjalan: catatan kedua harus melihat saldo SETELAH catatan pertama.
  // Tanpa ini, dua belanja 80rb bisa lolos padahal saldonya cuma 100rb.
  const balances = new Map(activeWallets.map((wallet) => [wallet.id, wallet.balance]));

  const ready: ReadyQuickAdd[] = [];
  const review: ReviewQuickAdd[] = [];

  for (const item of items) {
    const parsed = parseQuickInput(item.text, activeWallets);
    const { amount, type } = parsed;
    if (amount === null) {
      review.push({ item, parsed, reason: "amount" });
      continue;
    }

    // Dompet tidak disebut + dompet aktif cuma satu -> pakai dompet itu.
    const walletId = parsed.walletId ?? (activeWallets.length === 1 ? activeWallets[0].id : null);
    const wallet = activeWallets.find((candidate) => candidate.id === walletId);
    if (!wallet) {
      review.push({ item, parsed, reason: "wallet" });
      continue;
    }

    const balance = balances.get(wallet.id) ?? wallet.balance;
    if (type === "expense" && insufficientBalanceError({ ...wallet, balance }, amount)) {
      review.push({ item, parsed, reason: "balance" });
      continue;
    }

    balances.set(wallet.id, type === "expense" ? balance - amount : balance + amount);
    ready.push({ item, parsed: { ...parsed, amount }, wallet });
  }

  return { ready, review };
}
