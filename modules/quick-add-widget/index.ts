import { requireOptionalNativeModule } from "expo";

// Satu catatan dari popup widget yang belum jadi transaksi (lihat QuickAddQueue.kt).
export type QueuedQuickAdd = {
  id: string;
  text: string; // teks mentah, mis. "kopi 25rb bca"; baru dibaca oleh parseQuickInput di aplikasi
  createdAt: number; // waktu Save ditekan (milidetik, sama seperti Date.now())
};

type QuickAddWidgetModule = {
  getPending(): QueuedQuickAdd[];
  // Hapus satu catatan. Panggil SETELAH transaksinya tersimpan, supaya tidak ada yang hilang.
  remove(id: string): void;
};

// "Optional": null kalau modul native tidak ada (Expo Go / build lama), jadi aplikasi tidak crash.
export const QuickAddWidget =
  requireOptionalNativeModule<QuickAddWidgetModule>("QuickAddWidget");
