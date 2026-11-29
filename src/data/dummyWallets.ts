import type { Wallet } from "@/types/wallet";

// Data contoh sementara, dipakai sebagai isi awal WalletsContext.
// Di Tahap 4 ini diganti dengan data dari SQLite.
export const dummyWallets: Wallet[] = [
  { id: 1, name: "BCA", type: "bank", initialBalance: 5_250_000, isArchived: false },
  { id: 2, name: "GoPay", type: "ewallet", initialBalance: 175_500, isArchived: false },
  { id: 3, name: "Dompet Tunai", type: "cash", initialBalance: 320_000, isArchived: false },
  { id: 4, name: "Kartu Kredit BCA", type: "credit_card", initialBalance: -1_200_000, isArchived: false },
  { id: 5, name: "Jago (lama)", type: "bank", initialBalance: 0, isArchived: true },
];
