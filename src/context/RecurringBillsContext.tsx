import { useSQLiteContext } from "expo-sqlite";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import * as billsDb from "@/db/recurringBills";
import type { RecurringBillInput } from "@/db/recurringBills";
import { getLastSalaryAt } from "@/db/reports";
import * as settingsDb from "@/db/settings";
import { fromDbDate, toDbDate } from "@/lib/dates";
import type { RecurringBill } from "@/types/recurringBill";

type RecurringBillsContextValue = {
  bills: RecurringBill[];
  // Tanggal gajian (1–31), null kalau belum diatur.
  payday: number | null;
  // Gaji bersih per bulan (rupiah), null kalau belum diisi.
  salary: number | null;
  // Gajian berikutnya yang diundur sekali (gaji dirapel), null kalau tidak ada.
  // Bisa berisi tanggal yang sudah lewat; cek "masih berlaku" pakai isPaydayOverrideActive().
  paydayOverride: Date | null;
  // Kapan gaji terakhir dicatat (pemasukan kategori "Salary"), untuk tombol "Gaji masuk".
  lastSalaryAt: Date | null;
  isLoading: boolean;
  addBill: (input: RecurringBillInput) => Promise<void>;
  updateBill: (id: number, input: RecurringBillInput) => Promise<void>;
  archiveBill: (id: number) => Promise<void>;
  setPayday: (day: number) => Promise<void>;
  setSalary: (amount: number) => Promise<void>;
  // null = hapus override (kembali ke tanggal gajian biasa).
  setPaydayOverride: (date: Date | null) => Promise<void>;
  // Dipanggil TransactionsContext setelah transaksi berubah, karena status "sudah dibayar"
  // dan "gaji sudah dicatat" dihitung dari transaksi (sama seperti reloadWallets untuk saldo).
  reloadBills: () => Promise<void>;
};

const RecurringBillsContext = createContext<RecurringBillsContextValue | null>(null);

// Pola sama dengan WalletsProvider: tulis ke database -> baca ulang -> simpan ke state.
// Tanggal gajian ikut di sini karena keduanya dipakai bersama untuk hitungan "aman dibelanjakan".
export function RecurringBillsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [bills, setBills] = useState<RecurringBill[]>([]);
  const [payday, setPaydayState] = useState<number | null>(null);
  const [salary, setSalaryState] = useState<number | null>(null);
  const [paydayOverride, setPaydayOverrideState] = useState<Date | null>(null);
  const [lastSalaryAt, setLastSalaryAt] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  async function reload() {
    const [freshBills, freshLastSalaryAt] = await Promise.all([
      billsDb.getAllRecurringBills(db),
      getLastSalaryAt(db),
    ]);
    setBills(freshBills);
    setLastSalaryAt(freshLastSalaryAt);
  }

  useEffect(() => {
    Promise.all([
      billsDb.getAllRecurringBills(db),
      settingsDb.getSetting(db, "payday"),
      settingsDb.getSetting(db, "salary"),
      settingsDb.getSetting(db, "next_payday_override"),
      getLastSalaryAt(db),
    ])
      .then(([freshBills, paydayText, salaryText, overrideText, freshLastSalaryAt]) => {
        setBills(freshBills);
        // Setting disimpan sebagai teks -> ubah ke angka / tanggal.
        setPaydayState(paydayText === null ? null : Number(paydayText));
        setSalaryState(salaryText === null ? null : Number(salaryText));
        setPaydayOverrideState(overrideText === null ? null : fromDbDate(overrideText));
        setLastSalaryAt(freshLastSalaryAt);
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

  async function setSalary(amount: number) {
    await settingsDb.setSetting(db, "salary", amount.toString());
    setSalaryState(amount);
  }

  async function setPaydayOverride(date: Date | null) {
    if (date === null) {
      await settingsDb.deleteSetting(db, "next_payday_override");
    } else {
      await settingsDb.setSetting(db, "next_payday_override", toDbDate(date));
    }
    setPaydayOverrideState(date);
  }

  return (
    <RecurringBillsContext.Provider
      value={{
        bills,
        payday,
        salary,
        paydayOverride,
        lastSalaryAt,
        isLoading,
        addBill,
        updateBill,
        archiveBill,
        setPayday,
        setSalary,
        setPaydayOverride,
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
