import { useSQLiteContext } from "expo-sqlite";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import * as debtsDb from "@/db/debts";
import type { Debt } from "@/types/debt";

type DebtsContextValue = {
  debts: Debt[];
  isLoading: boolean;
  // Dipanggil TransactionsContext setelah transaksi berubah, karena sisa hutang
  // dihitung dari transaksi (sama seperti reloadWallets untuk saldo).
  reloadDebts: () => Promise<void>;
  // Ikhlaskan seluruh sisa (piutang) / sisa dibebaskan (hutang). Tanpa transaksi.
  forgiveRemaining: (debt: Debt) => Promise<void>;
  // Batalkan ikhlas -> sisa kembali seperti sebelumnya.
  cancelForgiven: (id: number) => Promise<void>;
};

const DebtsContext = createContext<DebtsContextValue | null>(null);

// Aksi yang menyentuh TRANSAKSI (catat hutang, pelunasan, split bill, hapus) ada di
// TransactionsContext, karena harus memuat ulang dompet + transaksi juga. Kalau aksinya di sini,
// DebtsContext harus memanggil TransactionsContext dan sebaliknya (saling bergantung), dan itu
// tidak bisa disusun sebagai Provider bertingkat.
// Yang di sini hanya aksi yang mengubah tabel debts saja (ikhlaskan), jadi cukup memuat ulang hutang.
export function DebtsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [debts, setDebts] = useState<Debt[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  async function reload() {
    setDebts(await debtsDb.getAllDebts(db));
  }

  useEffect(() => {
    debtsDb
      .getAllDebts(db)
      .then(setDebts)
      .finally(() => setIsLoading(false));
  }, [db]);

  async function forgiveRemaining(debt: Debt) {
    // Yang diikhlaskan = yang sudah diikhlaskan sebelumnya + sisa sekarang -> sisa jadi 0.
    await debtsDb.setForgivenAmount(db, debt.id, debt.forgiven + Math.max(debt.remaining, 0));
    await reload();
  }

  async function cancelForgiven(id: number) {
    await debtsDb.setForgivenAmount(db, id, 0);
    await reload();
  }

  return (
    <DebtsContext.Provider
      value={{ debts, isLoading, reloadDebts: reload, forgiveRemaining, cancelForgiven }}
    >
      {children}
    </DebtsContext.Provider>
  );
}

export function useDebts(): DebtsContextValue {
  const context = useContext(DebtsContext);
  if (context === null) {
    throw new Error("useDebts harus dipakai di dalam <DebtsProvider>");
  }
  return context;
}
