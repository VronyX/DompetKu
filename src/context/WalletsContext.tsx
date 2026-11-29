import { useSQLiteContext } from "expo-sqlite";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import * as walletsDb from "@/db/wallets";
import type { WalletInput } from "@/db/wallets";
import type { Wallet } from "@/types/wallet";

type WalletsContextValue = {
  wallets: Wallet[];
  isLoading: boolean;
  addWallet: (input: WalletInput) => Promise<void>;
  updateWallet: (id: number, input: WalletInput) => Promise<void>;
  archiveWallet: (id: number) => Promise<void>;
  // Simpan urutan tampil baru (id dari atas ke bawah).
  reorderWallets: (orderedIds: number[]) => Promise<void>;
  // Dipanggil TransactionsContext setelah transaksi berubah, karena saldo ikut berubah.
  reloadWallets: () => Promise<void>;
};

// Context = "wadah" data bersama. Halaman mana pun di dalam Provider bisa membacanya,
// tanpa harus mengoper props dari atas ke bawah.
const WalletsContext = createContext<WalletsContextValue | null>(null);

// Tahap 4: sumber data sekarang SQLite. State `wallets` hanya "salinan" untuk ditampilkan;
// sumber kebenarannya tetap tabel di database.
// Polanya sederhana: tulis ke database -> baca ulang semua dompet -> simpan ke state.
export function WalletsProvider({ children }: { children: ReactNode }) {
  // Database yang dibuka oleh <SQLiteProvider> di _layout.tsx.
  const db = useSQLiteContext();
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  async function reload() {
    setWallets(await walletsDb.getAllWallets(db));
  }

  // Muat data sekali saat Provider pertama kali tampil (mirip useEffect fetch di React web).
  useEffect(() => {
    walletsDb
      .getAllWallets(db)
      .then(setWallets)
      .finally(() => setIsLoading(false));
  }, [db]);

  async function addWallet(input: WalletInput) {
    await walletsDb.insertWallet(db, input);
    await reload();
  }

  async function updateWallet(id: number, input: WalletInput) {
    await walletsDb.updateWallet(db, id, input);
    await reload();
  }

  async function archiveWallet(id: number) {
    await walletsDb.archiveWallet(db, id);
    await reload();
  }

  async function reorderWallets(orderedIds: number[]) {
    await walletsDb.reorderWallets(db, orderedIds);
    await reload();
  }

  return (
    <WalletsContext.Provider
      value={{
        wallets,
        isLoading,
        addWallet,
        updateWallet,
        archiveWallet,
        reorderWallets,
        reloadWallets: reload,
      }}
    >
      {children}
    </WalletsContext.Provider>
  );
}

// Custom hook supaya pemakaiannya cukup: const { wallets } = useWallets();
export function useWallets(): WalletsContextValue {
  const context = useContext(WalletsContext);
  if (context === null) {
    throw new Error("useWallets harus dipakai di dalam <WalletsProvider>");
  }
  return context;
}
