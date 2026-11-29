import { createContext, useContext, useState, type ReactNode } from "react";

import { dummyWallets } from "@/data/dummyWallets";
import type { Wallet } from "@/types/wallet";

// Data yang dibutuhkan untuk membuat dompet baru.
// id dan isArchived tidak diisi user, jadi dibuang dari tipe Wallet.
export type NewWallet = Omit<Wallet, "id" | "isArchived">;

type WalletsContextValue = {
  wallets: Wallet[];
  addWallet: (input: NewWallet) => void;
};

// Context = "wadah" data bersama. Halaman mana pun di dalam Provider bisa membacanya,
// tanpa harus mengoper props dari atas ke bawah.
const WalletsContext = createContext<WalletsContextValue | null>(null);

// Tahap 3: data hanya di memory (useState). Kalau aplikasi ditutup, dompet baru hilang.
// Tahap 4: isi Provider ini diganti dengan SQLite, tapi halaman-halamannya tidak perlu banyak berubah.
export function WalletsProvider({ children }: { children: ReactNode }) {
  const [wallets, setWallets] = useState<Wallet[]>(dummyWallets);

  function addWallet(input: NewWallet) {
    // Bentuk "fungsi" (prev => ...) dipakai supaya selalu memakai state terbaru.
    setWallets((prev) => {
      // id sementara: id terbesar + 1. Nanti SQLite yang membuat id (AUTOINCREMENT).
      const nextId = prev.reduce((max, wallet) => Math.max(max, wallet.id), 0) + 1;
      return [...prev, { ...input, id: nextId, isArchived: false }];
    });
  }

  return (
    <WalletsContext.Provider value={{ wallets, addWallet }}>{children}</WalletsContext.Provider>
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
