import { useSQLiteContext } from "expo-sqlite";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { getStoredRates, saveRates } from "@/db/exchangeRates";
import * as holdingsDb from "@/db/foreignHoldings";
import type { ForeignHoldingInput } from "@/db/foreignHoldings";
import { fetchLatestRates } from "@/lib/fxApi";
import { isRateStale, toIdr } from "@/lib/fxRates";
import type { ExchangeRate, ForeignHolding } from "@/types/foreignHolding";

type ForeignHoldingsContextValue = {
  holdings: ForeignHolding[];
  // Kurs tersimpan per kode mata uang.
  rates: Record<string, ExchangeRate>;
  // Kapan kurs terakhir diambil (ISO), null = belum pernah.
  ratesFetchedAt: string | null;
  isLoading: boolean;
  isRefreshing: boolean;
  // Total semua valas dalam rupiah (yang kursnya ada saja).
  totalIdr: number;
  // Berapa baris valas yang kursnya belum ada (mis. belum pernah online).
  missingRateCount: number;
  // Nilai satu baris dalam rupiah, atau null kalau kursnya belum ada.
  valueInIdr: (holding: ForeignHolding) => number | null;
  // Ambil kurs terbaru dari internet. true = berhasil.
  refreshRates: () => Promise<boolean>;
  addHolding: (input: ForeignHoldingInput) => Promise<void>;
  updateHolding: (id: number, input: ForeignHoldingInput) => Promise<void>;
  archiveHolding: (id: number) => Promise<void>;
};

const ForeignHoldingsContext = createContext<ForeignHoldingsContextValue | null>(null);

// Pola sama dengan SavingsGoalsProvider (tulis -> baca ulang -> simpan ke state), ditambah kurs:
// - Saat aplikasi dibuka: kurs dibaca dari cache SQLite dulu (langsung tampil, walau offline),
//   lalu diambil ulang dari internet kalau sudah lebih dari 12 jam DAN memang punya valas.
// - Tidak punya valas -> tidak pernah menghubungi internet.
export function ForeignHoldingsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [holdings, setHoldings] = useState<ForeignHolding[]>([]);
  const [rates, setRates] = useState<Record<string, ExchangeRate>>({});
  const [ratesFetchedAt, setRatesFetchedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // useRef = variabel yang tidak memicu render ulang. Dipakai sebagai "kunci" supaya dua refresh
  // tidak jalan bersamaan (mis. auto refresh + user menarik layar di waktu yang sama).
  const refreshingRef = useRef(false);

  async function refreshRates(): Promise<boolean> {
    if (refreshingRef.current) return false;
    refreshingRef.current = true;
    setIsRefreshing(true);
    try {
      const snapshot = await fetchLatestRates();
      await saveRates(db, snapshot, new Date().toISOString());
      const stored = await getStoredRates(db);
      setRates(stored.rates);
      setRatesFetchedAt(stored.fetchedAt);
      return true;
    } catch (error) {
      // Offline / semua sumber gagal: kurs lama (cache) tetap dipakai.
      console.warn(error);
      return false;
    } finally {
      refreshingRef.current = false;
      setIsRefreshing(false);
    }
  }

  // Muat data sekali saat aplikasi dibuka.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [loadedHoldings, stored] = await Promise.all([
        holdingsDb.getActiveHoldings(db),
        getStoredRates(db),
      ]);
      if (cancelled) return;
      setHoldings(loadedHoldings);
      setRates(stored.rates);
      setRatesFetchedAt(stored.fetchedAt);
      setIsLoading(false);
      if (loadedHoldings.length > 0 && isRateStale(stored.fetchedAt, new Date())) {
        refreshRates();
      }
    }
    load().catch((error) => {
      console.error(error);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // refreshRates sengaja tidak dimasukkan: effect ini memang hanya untuk saat pertama dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);

  async function reload(): Promise<ForeignHolding[]> {
    const loaded = await holdingsDb.getActiveHoldings(db);
    setHoldings(loaded);
    return loaded;
  }

  // Setelah menambah/mengubah: kalau kurs mata uang itu belum ada (atau sudah lama), ambil.
  // Tidak ditunggu (await), supaya form langsung tertutup.
  function refreshIfNeeded(currency: string) {
    if (rates[currency] === undefined || isRateStale(ratesFetchedAt, new Date())) {
      refreshRates();
    }
  }

  async function addHolding(input: ForeignHoldingInput) {
    await holdingsDb.insertHolding(db, input);
    await reload();
    refreshIfNeeded(input.currency);
  }

  async function updateHolding(id: number, input: ForeignHoldingInput) {
    await holdingsDb.updateHolding(db, id, input);
    await reload();
    refreshIfNeeded(input.currency);
  }

  async function archiveHolding(id: number) {
    await holdingsDb.archiveHolding(db, id);
    await reload();
  }

  function valueInIdr(holding: ForeignHolding): number | null {
    const rate = rates[holding.currency];
    return rate === undefined ? null : toIdr(holding.amount, rate.idrPerUnit);
  }

  let totalIdr = 0;
  let missingRateCount = 0;
  for (const holding of holdings) {
    const value = valueInIdr(holding);
    if (value === null) missingRateCount++;
    else totalIdr += value;
  }

  return (
    <ForeignHoldingsContext.Provider
      value={{
        holdings,
        rates,
        ratesFetchedAt,
        isLoading,
        isRefreshing,
        totalIdr,
        missingRateCount,
        valueInIdr,
        refreshRates,
        addHolding,
        updateHolding,
        archiveHolding,
      }}
    >
      {children}
    </ForeignHoldingsContext.Provider>
  );
}

export function useForeignHoldings(): ForeignHoldingsContextValue {
  const context = useContext(ForeignHoldingsContext);
  if (context === null) {
    throw new Error("useForeignHoldings harus dipakai di dalam <ForeignHoldingsProvider>");
  }
  return context;
}
