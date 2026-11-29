import { RecurringBillForm } from "@/components/RecurringBillForm";
import { useRecurringBills } from "@/context/RecurringBillsContext";

// Halaman "Tambah Tagihan": form kosong, saat disimpan -> INSERT.
export default function AddBill() {
  const { addBill } = useRecurringBills();
  return <RecurringBillForm onSubmit={addBill} />;
}
