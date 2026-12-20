import { createContext, useContext, useState, type ReactNode } from "react";

import { NO_CHARGES, type BillCharges, type BillItem, type Portions } from "@/lib/billSplit";

// Nama orang pertama di daftar = saya. Bagian orang ini disimpan sebagai pengeluaran.
export const ME = "Me";

// Data alur "Split per item" (Tahap 13B). Alurnya 4 halaman (Items -> People -> Assign ->
// Summary), dan semuanya butuh data yang sama. Data disimpan di context ini, yang dipasang di
// src/app/split-scan/_layout.tsx. Jadi data hanya hidup selama alur terbuka; begitu ditutup,
// provider-nya ikut hilang dan data kosong lagi saat dibuka berikutnya.
// Mirip state "wizard" di React web: satu state di atas, beberapa langkah di bawahnya.
type SplitScanContextValue = {
  items: BillItem[];
  setItems: (items: BillItem[]) => void;
  charges: BillCharges;
  setCharges: (charges: BillCharges) => void;
  people: string[]; // index 0 selalu ME
  setPeople: (people: string[]) => void;
  portions: Portions;
  setPortions: (portions: Portions) => void;
};

const SplitScanContext = createContext<SplitScanContextValue | null>(null);

export function SplitScanProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<BillItem[]>([{ id: 1, name: "", qty: 1, price: 0 }]);
  const [charges, setCharges] = useState<BillCharges>(NO_CHARGES);
  const [people, setPeople] = useState<string[]>([ME]);
  const [portions, setPortions] = useState<Portions>({});

  return (
    <SplitScanContext.Provider
      value={{ items, setItems, charges, setCharges, people, setPeople, portions, setPortions }}
    >
      {children}
    </SplitScanContext.Provider>
  );
}

export function useSplitScan(): SplitScanContextValue {
  const value = useContext(SplitScanContext);
  if (value === null) throw new Error("useSplitScan must be used inside SplitScanProvider");
  return value;
}
