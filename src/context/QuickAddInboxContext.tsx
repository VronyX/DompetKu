import { useSQLiteContext } from "expo-sqlite";
import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";

import { useCategories } from "@/context/CategoriesContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { getAllWallets } from "@/db/wallets";
import { toDbDateTime } from "@/lib/dates";
import { planQuickAdds, type ReviewQuickAdd } from "@/lib/quickAddQueue";

import { QuickAddWidget } from "../../modules/quick-add-widget";

type QuickAddInboxContextValue = {
  // Catatan dari widget yang belum bisa jadi transaksi (kartu Needs review).
  reviewItems: ReviewQuickAdd[];
  // Hapus dari antrean: setelah transaksinya tersimpan lewat form, atau saat dibuang.
  removeQuickAdd: (id: string) => void;
};

const QuickAddInboxContext = createContext<QuickAddInboxContextValue | null>(null);

// Tahap 18b: saat aplikasi dibuka (atau kembali ke layar), ubah catatan dari widget jadi
// transaksi. Yang belum lengkap disimpan di reviewItems untuk ditampilkan di Dashboard.
export function QuickAddInboxProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const { isLoading: walletsLoading } = useWallets();
  const { suggestCategory, isLoading: categoriesLoading } = useCategories();
  const { addTransaction, isLoading: transactionsLoading } = useTransactions();
  const [reviewItems, setReviewItems] = useState<ReviewQuickAdd[]>([]);
  // Mencegah antrean diproses dua kali bersamaan (bisa membuat transaksi dobel).
  const isProcessing = useRef(false);

  const isReady = !walletsLoading && !categoriesLoading && !transactionsLoading;

  // Hasil: catatan yang perlu dicek, atau null kalau tidak ada yang diproses (daftar lama tetap).
  async function processQueue(): Promise<ReviewQuickAdd[] | null> {
    if (QuickAddWidget === null || isProcessing.current) return null;
    isProcessing.current = true;
    try {
      // Yang sudah tampil di Needs review dilewati: formnya mungkin sedang terbuka, jadi kalau
      // ikut diproses bisa tercatat dua kali. Dicek ulang saat aplikasi dibuka dari awal.
      const shown = new Set(reviewItems.map(({ item }) => item.id));
      const pending = QuickAddWidget.getPending().filter((item) => !shown.has(item.id));
      // Dompet dibaca langsung dari database, supaya saldonya pasti yang terbaru.
      const { ready, review } = planQuickAdds(pending, await getAllWallets(db));
      const failed: ReviewQuickAdd[] = [];

      // Satu per satu (bukan Promise.all), sesuai urutan kamu mencatat.
      for (const { item, parsed, wallet } of ready) {
        try {
          await addTransaction(
            {
              walletId: wallet.id,
              toWalletId: null,
              type: parsed.type,
              amount: parsed.amount,
              note: parsed.note,
              categoryId: await suggestCategory(parsed.note, parsed.type),
              // Waktu Save ditekan di popup, bukan waktu aplikasi dibuka.
              occurredAt: toDbDateTime(new Date(item.createdAt)),
              excludeFromReport: wallet.excludeFromTotal,
            },
            { onSaved: () => QuickAddWidget?.remove(item.id) },
          );
        } catch (error) {
          console.error(error);
          failed.push({ item, parsed, reason: "failed" });
        }
      }

      // Yang gagal hanya ditampilkan kalau memang masih ada di antrean. Kalau sudah terhapus,
      // transaksinya sudah tersimpan dan yang gagal cuma memuat ulang layar.
      const remaining = new Set(QuickAddWidget.getPending().map((item) => item.id));
      return [...reviewItems, ...review, ...failed].filter(({ item }) => remaining.has(item.id));
    } finally {
      isProcessing.current = false;
    }
  }

  // useEffectEvent: fungsi yang selalu memakai nilai terbaru, tapi TIDAK memicu effect di bawah
  // berjalan lagi. Penting: kalau antrean diproses setiap kali data berubah, catatan yang sedang
  // disimpan lewat form Fix bisa ikut diproses otomatis dan jadi dobel.
  const onOpen = useEffectEvent(() => {
    processQueue()
      .then((items) => {
        if (items !== null) setReviewItems(items);
      })
      .catch((error: unknown) => console.error(error));
  });

  useEffect(() => {
    if (!isReady) return; // tunggu data selesai dimuat
    onOpen();
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") onOpen();
    });
    return () => subscription.remove();
  }, [isReady]);

  function removeQuickAdd(id: string) {
    QuickAddWidget?.remove(id);
    setReviewItems((items) => items.filter(({ item }) => item.id !== id));
  }

  return (
    <QuickAddInboxContext.Provider value={{ reviewItems, removeQuickAdd }}>
      {children}
    </QuickAddInboxContext.Provider>
  );
}

export function useQuickAddInbox(): QuickAddInboxContextValue {
  const context = useContext(QuickAddInboxContext);
  if (context === null) {
    throw new Error("useQuickAddInbox harus dipakai di dalam <QuickAddInboxProvider>");
  }
  return context;
}
