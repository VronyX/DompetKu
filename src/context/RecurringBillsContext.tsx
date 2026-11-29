import { useSQLiteContext } from "expo-sqlite";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import * as billsDb from "@/db/recurringBills";
import type { RecurringBillInput } from "@/db/recurringBills";
import * as settingsDb from "@/db/settings";
import type { RecurringBill } from "@/types/recurringBill";

type RecurringBillsContextValue = {
  bills: RecurringBill[];
  // Tanggal gajian (1–31), null kalau belum diatur.
  payday: number | null;
  isLoading: boolean;
  addBill: (input: RecurringBillInput) => Promise<void>;
  updateBill: (id: number, input: RecurringBillInput) => Promise<void>;
  archiveBill: (id: number) => Promise<void>;
  setPayday: (day: number) => Promise<void>;
  // Dipanggil TransactionsContext setelah transaksi berubah, karena status "sudah dibayar"
  // dihitung dari transaksi (sama seperti reloadWallets untuk saldo).
  reloadBills: () => Promise<void>;
};

const RecurringBillsContext = createContext<RecurringBillsContextValue | null>(null);

// Pola sama dengan WalletsProvider: tulis ke database -> baca ulang -> simpan ke state.
// Tanggal gajian ikut di sini karena keduanya dipakai bersama untuk hitungan "aman dibelanjakan".
export function RecurringBillsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [bills, setBills] = useState<RecurringBill[]>([]);
  const [payday, setPaydayState] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  async function reload() {
    setBills(await billsDb.getAllRecurringBills(db));
  }

  useEffect(() => {
    Promise.all([billsDb.getAllRecurringBills(db), settingsDb.getSetting(db, "payday")])
      .then(([freshBills, paydayText]) => {
        setBills(freshBills);
        // Setting disimpan sebagai teks -> ubah ke angka.
        setPaydayState(paydayText === null ? null : Number(paydayText));
      })
      .finally(() => setIsLoading(false));
  }, [db]);

  async function addBill(input: RecurringBillInput) {
    await billsDb.insertRecurringBill(db, input);
    await reload();
  }

  async function updateBill(id: number, input: RecurringBillInput) {
    await billsDb.updateRecurringBill(db, id, input);
    await reload();
  }

  async function archiveBill(id: number) {
    await billsDb.archiveRecurringBill(db, id);
    await reload();
  }

  async function setPayday(day: number) {
    await settingsDb.setSetting(db, "payday", day.toString());
    setPaydayState(day);
  }

  return (
    <RecurringBillsContext.Provider
      value={{
        bills,
        payday,
        isLoading,
        addBill,
        updateBill,
        archiveBill,
        setPayday,
        reloadBills: reload,
      }}
    >
      {children}
    </RecurringBillsContext.Provider>
  );
}

export function useRecurringBills(): RecurringBillsContextValue {
  const context = useContext(RecurringBillsContext);
  if (context === null) {
    throw new Error("useRecurringBills harus dipakai di dalam <RecurringBillsProvider>");
  }
  return context;
}
