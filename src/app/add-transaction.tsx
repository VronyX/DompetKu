import { useLocalSearchParams } from "expo-router";

import { TransactionForm } from "@/components/TransactionForm";
import { useTransactions } from "@/context/TransactionsContext";
import type { TransactionInput } from "@/db/transactions";
import type { TransactionType } from "@/types/transaction";

// Isian awal yang bisa dikirim lewat route params, mis. dari input cepat di beranda:
//   router.push({ pathname: "/add-transaction", params: { amount: "25000", note: "kopi" } })
// atau dari tombol "Bayar Tagihan" kartu kredit:
//   { type: "transfer", toWalletId: "3", amount: "1500000", note: "Bayar tagihan BNI CC" }
// atau dari tombol "Gaji masuk": { type: "income", amount: "8000000", categoryId: "12", note: "Salary" }
// Route params SELALU berupa string (seperti query string ?amount=25000 di URL),
// jadi di sini diubah kembali ke angka.
type AddTransactionParams = {
  type?: string;
  amount?: string;
  walletId?: string;
  toWalletId?: string;
  categoryId?: string;
  note?: string;
};

function toNumberOrUndefined(value: string | undefined): number | undefined {
  if (value === undefined || value === "") return undefined;
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : undefined;
}

// Hanya jenis yang ada di form yang diterima; selain itu dianggap pengeluaran.
function toFormType(value: string | undefined): TransactionType {
  if (value === "income" || value === "transfer") return value;
  return "expense";
}

// Halaman "Tambah Transaksi": form kosong (atau terisi sebagian), saat disimpan -> INSERT.
export default function AddTransaction() {
  const { addTransaction, addPaidForSomeone, addPaidBySomeone } = useTransactions();
  const params = useLocalSearchParams<AddTransactionParams>();

  const prefill: Partial<TransactionInput> = {
    type: toFormType(params.type),
    amount: toNumberOrUndefined(params.amount),
    walletId: toNumberOrUndefined(params.walletId),
    toWalletId: toNumberOrUndefined(params.toWalletId),
    categoryId: toNumberOrUndefined(params.categoryId),
    note: params.note || undefined,
  };

  return (
    <TransactionForm
      prefill={prefill}
      onSubmit={(input, fee) => addTransaction(input, { fee })}
      onSubmitForSomeone={addPaidForSomeone}
      onSubmitPaidBy={addPaidBySomeone}
    />
  );
}
