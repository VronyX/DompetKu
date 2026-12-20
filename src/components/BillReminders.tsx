import * as Notifications from "expo-notifications";
import { router, type Href } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect } from "react";

import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { syncBillReminders } from "@/lib/notifications";

// Komponen "tak terlihat" (seperti AutoBackup) untuk pengingat tagihan (S-2):
// 1. Setiap kali data tagihan / dompet berubah (aplikasi dibuka, tagihan dibayar, saldo kartu
//    kredit berubah), jadwal notifikasi dibuat ulang dari data terbaru.
// 2. Saat notifikasi diketuk, buka halaman yang tercantum di notifikasinya (halaman Bills).
//
// Kenapa tidak pakai tugas background? Alarm Android yang sudah dijadwalkan tetap berbunyi
// walau aplikasi ditutup (dan dipasang lagi setelah HP restart), jadi cukup dijadwalkan dari sini.
export function BillReminders() {
  const db = useSQLiteContext();
  const { bills, isLoading: billsLoading } = useRecurringBills();
  const { wallets, isLoading: walletsLoading } = useWallets();
  // Cicilan / belanja bulan depan (migrasi 17): pengingat kartu hanya menyebut yang ditagih sekarang.
  const { cardCharges, isLoading: transactionsLoading } = useTransactions();
  // Notifikasi terakhir yang diketuk (juga yang membuka aplikasi dari keadaan tertutup).
  // undefined = belum tahu, null = tidak ada.
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    // Tunggu data selesai dimuat, supaya tidak sempat menghapus semua jadwal karena daftar masih kosong.
    if (billsLoading || walletsLoading || transactionsLoading) return;
    syncBillReminders(db, bills, wallets, cardCharges);
  }, [db, bills, wallets, cardCharges, billsLoading, walletsLoading, transactionsLoading]);

  useEffect(() => {
    if (!lastResponse) return;
    if (lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const url = lastResponse.notification.request.content.data?.url;
    if (typeof url === "string") {
      router.push(url as Href);
      // Dihapus supaya tidak membuka halaman yang sama lagi saat aplikasi dibuka berikutnya.
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
    }
  }, [lastResponse]);

  return null;
}
