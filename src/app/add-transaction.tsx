import { TransactionForm } from "@/components/TransactionForm";
import { useTransactions } from "@/context/TransactionsContext";

// Halaman "Tambah Transaksi": form kosong, saat disimpan -> INSERT ke database.
export default function AddTransaction() {
  const { addTransaction } = useTransactions();
  return <TransactionForm onSubmit={addTransaction} />;
}
