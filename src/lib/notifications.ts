import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import type { SQLiteDatabase } from "expo-sqlite";

import { getSetting, setSetting } from "@/db/settings";
import type { CardCharge } from "@/lib/creditCard";
import { buildReminders, type ReminderDaysBefore } from "@/lib/reminders";
import type { RecurringBill } from "@/types/recurringBill";
import type { Wallet } from "@/types/wallet";

// Pengingat tagihan (S-2): notifikasi LOKAL yang dijadwalkan di HP (alarm Android),
// tanpa server / push notification. Mirip Task Scheduler di Windows: "jam sekian, tampilkan ini".

// Saluran (channel) notifikasi Android. Pengguna bisa mengatur suara/getar per saluran di
// Settings HP. Di Android 13+, jendela izin notifikasi baru muncul setelah ada minimal satu saluran.
const CHANNEL_ID = "bills";

// Halaman yang dibuka saat notifikasi diketuk (dibaca di src/components/BillReminders.tsx).
export const REMINDER_URL = "/bills";

// Notifikasi yang datang saat aplikasi SEDANG dibuka: tetap tampilkan (default-nya disembunyikan).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// ---------- Setting ----------

export type ReminderSettings = {
  enabled: boolean;
  daysBefore: ReminderDaysBefore;
};

export async function getReminderSettings(db: SQLiteDatabase): Promise<ReminderSettings> {
  const enabled = (await getSetting(db, "bill_reminders")) === "1";
  const days = await getSetting(db, "reminder_days_before");
  // Kosong / nilai aneh -> default 1 hari sebelumnya.
  const daysBefore: ReminderDaysBefore = days === "0" ? 0 : days === "3" ? 3 : 1;
  return { enabled, daysBefore };
}

export async function saveReminderSettings(db: SQLiteDatabase, settings: ReminderSettings) {
  await setSetting(db, "bill_reminders", settings.enabled ? "1" : "0");
  await setSetting(db, "reminder_days_before", String(settings.daysBefore));
}

// ---------- Izin ----------

async function ensureChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Bill reminders",
    importance: AndroidImportance.HIGH,
  });
}

// true = boleh menampilkan notifikasi. Kalau belum pernah ditanya, jendela izin Android muncul.
// Kalau pengguna sudah menolak, Android tidak menampilkan jendelanya lagi (harus dari Settings HP).
export async function requestNotificationPermission(): Promise<boolean> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

// ---------- Penjadwalan ----------

// Antrean sederhana: sinkronisasi berikutnya menunggu yang sebelumnya selesai.
// Kenapa perlu? Data tagihan & dompet dimuat bergantian, jadi syncBillReminders bisa dipanggil
// dua kali hampir bersamaan. Tanpa antrean, "hapus semua" dari panggilan kedua bisa terjadi di
// tengah "jadwalkan" panggilan pertama, sehingga hasilnya campur aduk.
let queue: Promise<void> = Promise.resolve();

// Hapus semua jadwal lama, lalu jadwalkan ulang dari data terbaru.
// Jadi tagihan yang baru dibayar / diubah otomatis ikut benar, tanpa perlu melacak perubahan satu per satu.
export function syncBillReminders(
  db: SQLiteDatabase,
  bills: RecurringBill[],
  wallets: Wallet[],
  cardCharges: CardCharge[],
): Promise<void> {
  queue = queue
    .then(async () => {
      await Notifications.cancelAllScheduledNotificationsAsync();
      const settings = await getReminderSettings(db);
      if (!settings.enabled) return;
      // Izin dicabut dari Settings HP -> tidak menjadwalkan apa-apa (tidak menampilkan jendela izin).
      const permission = await Notifications.getPermissionsAsync();
      if (!permission.granted) return;
      await ensureChannel();

      const reminders = buildReminders(bills, wallets, new Date(), settings.daysBefore, cardCharges);
      for (const reminder of reminders) {
        await Notifications.scheduleNotificationAsync({
          identifier: reminder.id,
          content: {
            title: reminder.title,
            body: reminder.body,
            // data tidak ditampilkan; dipakai saat diketuk (url) dan untuk daftar "Upcoming" (fireAt).
            data: { url: REMINDER_URL, fireAt: reminder.fireAt.toISOString() },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder.fireAt,
            channelId: CHANNEL_ID,
          },
        });
      }
    })
    .catch((error: unknown) => console.warn("Scheduling bill reminders failed", error));
  return queue;
}

// ---------- Untuk halaman Settings ----------

export type ScheduledReminder = {
  id: string;
  title: string;
  body: string;
  fireAt: Date;
};

// Daftar pengingat yang BENAR-BENAR sudah terjadwal di Android (bukan hasil hitungan ulang),
// jadi bisa dipakai untuk mengecek bahwa penjadwalan berhasil.
export async function getScheduledReminders(): Promise<ScheduledReminder[]> {
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  const result: ScheduledReminder[] = [];
  for (const request of requests) {
    const fireAt = request.content.data?.fireAt;
    if (typeof fireAt !== "string") continue; // bukan pengingat tagihan (mis. notifikasi tes)
    result.push({
      id: request.identifier,
      title: request.content.title ?? "",
      body: request.content.body ?? "",
      fireAt: new Date(fireAt),
    });
  }
  return result.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}

// Notifikasi percobaan ±10 detik lagi: cek izin, suara, dan ketuk -> buka halaman Bills.
// Tutup aplikasi (ke home) dulu supaya terlihat seperti notifikasi sungguhan.
export async function sendTestReminder(): Promise<void> {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    identifier: "test",
    content: {
      title: "Test reminder",
      body: "Bill reminders are working. Tap to open Bills.",
      data: { url: REMINDER_URL },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 10,
      channelId: CHANNEL_ID,
    },
  });
}
