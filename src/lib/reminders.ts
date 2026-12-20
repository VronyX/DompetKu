// Daftar pengingat tagihan yang perlu dijadwalkan (S-2).
// Fungsi murni: hanya menghitung "kapan & apa isinya". Penjadwalan ke Android dikerjakan
// src/lib/notifications.ts. Dipisah supaya bagian yang rumit (tanggal) mudah diuji dengan Jest.
//
// Import memakai path relatif (bukan "@/lib/...") supaya Jest bisa menemukannya, sama seperti
// src/lib/safeToSpend.ts.

import type { RecurringBill } from "@/types/recurringBill";
import type { Wallet } from "@/types/wallet";

import { cardBill, formatDaysLeft, nextDayOfMonth, type CardCharge } from "./creditCard";
import { formatDate } from "./dates";
import { formatRupiah } from "./formatRupiah";
import { billDueDatesBefore, toPeriod } from "./safeToSpend";

// Pengingat dikirim jam 08:00 waktu HP.
export const REMINDER_HOUR = 8;
// Hanya jadwalkan untuk 60 hari ke depan. Jadwal dibuat ulang setiap aplikasi dibuka /
// data berubah, jadi tidak perlu jauh-jauh.
export const REMINDER_HORIZON_DAYS = 60;

// Berapa hari sebelum jatuh tempo: 0 = di hari H, 1 = sehari sebelumnya, 3 = tiga hari sebelumnya.
export type ReminderDaysBefore = 0 | 1 | 3;

export type Reminder = {
  // Id tetap per tagihan per bulan, mis. "bill-3-2026-12" / "card-7-2026-12".
  id: string;
  title: string;
  body: string;
  fireAt: Date;
};

// Jam pengingat untuk satu jatuh tempo: (tanggal jatuh tempo - daysBefore) pukul 08:00.
export function reminderTime(dueDate: Date, daysBefore: ReminderDaysBefore): Date {
  return new Date(
    dueDate.getFullYear(),
    dueDate.getMonth(),
    dueDate.getDate() - daysBefore, // tanggal 0 / minus otomatis mundur ke bulan sebelumnya
    REMINDER_HOUR,
  );
}

// "Kos due tomorrow", "Kos due today", "Kos due in 3 days".
function dueTitle(name: string, daysBefore: ReminderDaysBefore): string {
  return `${name} due ${formatDaysLeft(daysBefore)}`;
}

export function buildReminders(
  bills: RecurringBill[],
  wallets: Wallet[],
  now: Date,
  daysBefore: ReminderDaysBefore,
  // Belanja kartu yang ditagih bulan depan / dicicil (migrasi 17). Lihat cardBill().
  cardCharges: CardCharge[] = [],
): Reminder[] {
  const reminders: Reminder[] = [];
  const horizon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + REMINDER_HORIZON_DAYS);

  // Tagihan rutin: semua jatuh tempo yang BELUM dibayar sampai batas 60 hari.
  // billDueDatesBefore (Tahap 8) sudah melewati bulan yang dibayar & bulan sebelum tagihan dibuat.
  for (const bill of bills) {
    if (bill.isArchived) continue;
    for (const dueDate of billDueDatesBefore(bill, now, horizon)) {
      reminders.push({
        id: `bill-${bill.id}-${toPeriod(dueDate)}`,
        title: dueTitle(bill.name, daysBefore),
        body: `${formatRupiah(bill.amount)} · due ${formatDate(dueDate)}`,
        fireAt: reminderTime(dueDate, daysBefore),
      });
    }
  }

  // Kartu kredit: hanya jatuh tempo berikutnya, dan hanya kalau masih ada tagihan.
  // Bulan berikutnya ikut terjadwal saat aplikasi dibuka lagi (saldonya bisa sudah berubah).
  for (const wallet of wallets) {
    if (wallet.isArchived || wallet.type !== "credit_card" || wallet.dueDay === null) continue;
    // Hanya yang ditagih di jatuh tempo terdekat (bukan seluruh utang kartu).
    const owed = cardBill(wallet, cardCharges, now).dueNow;
    if (owed <= 0) continue;
    const dueDate = nextDayOfMonth(wallet.dueDay, now);
    reminders.push({
      id: `card-${wallet.id}-${toPeriod(dueDate)}`,
      title: dueTitle(`${wallet.name} bill`, daysBefore),
      body: `${formatRupiah(owed)} to pay · due ${formatDate(dueDate)}`,
      fireAt: reminderTime(dueDate, daysBefore),
    });
  }

  // Jam yang sudah lewat tidak dijadwalkan (mis. tagihan terlambat, atau hari ini sudah lewat jam 8).
  return reminders
    .filter((reminder) => reminder.fireAt > now)
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}
