import { useLocalSearchParams } from "expo-router";

import { TransactionForm } from "@/components/TransactionForm";
import { useTransactions } from "@/context/TransactionsContext";
import type { TransactionInput } from "@/db/transactions";

// Isian awal yang bisa dikirim lewat route params, mis. dari input cepat di beranda:
//   router.push({ pathname: "/add-transaction", params: { amount: "25000", note: "kopi" } })
// Route params SELALU berupa string (seperti query string ?amount=25000 di URL),
// jadi di sini diubah kembali ke angka.
type AddTransactionParams = {
  type?: string;
  amount?: string;
  walletId?: string;
  note?: string;
};

function toNumberOrUndefined(value: string | undefined): number | undefined {
  if (value === undefined || value === "") return undefined;
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : undefined;
}

// Halaman "Tambah Transaksi": form kosong (atau terisi sebagian), saat disimpan -> INSERT.
export default function AddTransaction() {
  const { addTransaction } = useTransactions();
  const params = useLocalSearchParams<AddTransactionParams>();

  const prefill: Partial<TransactionInput> = {
    type: params.type === "income" ? "income" : "expense",
    amount: toNumberOrUndefined(params.amount),
    walletId: toNumberOrUndefined(params.walletId),
    note: params.note || undefined,
  };

  return <TransactionForm prefill={prefill} onSubmit={addTransaction} />;
}
