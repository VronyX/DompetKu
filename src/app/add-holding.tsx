import { ForeignHoldingForm } from "@/components/ForeignHoldingForm";
import { useForeignHoldings } from "@/context/ForeignHoldingsContext";

// Halaman "Add Foreign Currency": form kosong, saat disimpan -> INSERT.
export default function AddHolding() {
  const { addHolding } = useForeignHoldings();
  return <ForeignHoldingForm onSubmit={addHolding} />;
}
