// Hitungan budget (Tahap 10a). Semua fungsi murni (tanpa database / React),
// jadi mudah diuji dengan Jest (lihat src/lib/__tests__/budget.test.ts).
// Import relatif ("./creditCard") dengan alasan yang sama seperti di safeToSpend.ts.

import { dateInMonth } from "./creditCard";
import { formatDayMonth } from "./dates";

export type BudgetPeriod = {
  // Hari pertama periode, jam 00:00 lokal (ikut dihitung).
  start: Date;
  // Hari pertama periode BERIKUTNYA, jam 00:00 lokal (TIDAK ikut dihitung).
  // Batas "eksklusif" seperti ini menghindari masalah jam 23:59:59 di hari terakhir.
  end: Date;
};

// Periode budget yang sedang berjalan.
// - Tanggal gajian diatur -> siklus gajian. Hari gajian = hari pertama periode baru
//   (sama dengan nextPayday() di safeToSpend.ts: di hari gajian, gaji dianggap sudah masuk).
//   Contoh gajian 25, hari ini 29 Nov -> 25 Nov s.d. 24 Des (end = 25 Des).
//   Contoh gajian 25, hari ini 10 Des -> tetap 25 Nov s.d. 24 Des.
// - Belum diatur -> bulan kalender: 1 Nov s.d. 30 Nov (end = 1 Des).
export function currentBudgetPeriod(paydayDay: number | null, today: Date): BudgetPeriod {
  const year = today.getFullYear();
  const month = today.getMonth();

  if (paydayDay === null) {
    // new Date(2026, 12, 1) otomatis jadi 1 Jan 2027, jadi pergantian tahun aman.
    return { start: new Date(year, month, 1), end: new Date(year, month + 1, 1) };
  }

  // Gajian bulan ini sudah lewat (atau hari ini)? -> periode mulai bulan ini; kalau belum, bulan lalu.
  // Bulan dihitung ulang dari Date supaya month = -1 (Januari - 1) jadi Desember tahun lalu.
  const thisMonthPayday = dateInMonth(year, month, paydayDay);
  const startMonth = thisMonthPayday.getDate() <= today.getDate() ? month : month - 1;
  const firstOfStartMonth = new Date(year, startMonth, 1);

  const start = dateInMonth(
    firstOfStartMonth.getFullYear(),
    firstOfStartMonth.getMonth(),
    paydayDay,
  );
  const end = dateInMonth(
    firstOfStartMonth.getFullYear(),
    firstOfStartMonth.getMonth() + 1,
    paydayDay,
  );
  return { start, end };
}

// Hari terakhir periode (untuk ditampilkan), = sehari sebelum `end`.
export function lastDayOfPeriod(period: BudgetPeriod): Date {
  const last = new Date(period.end);
  last.setDate(last.getDate() - 1);
  return last;
}

// Contoh: "25 Nov – 24 Des".
export function formatBudgetPeriod(period: BudgetPeriod): string {
  return `${formatDayMonth(period.start)} – ${formatDayMonth(lastDayOfPeriod(period))}`;
}

// Mulai dari persentase ini budget dianggap "hampir habis" (kuning).
export const WARNING_PERCENT = 80;

export type BudgetStatus = "safe" | "warning" | "over";

// Persentase terpakai, dibulatkan ke bawah. Bisa > 100 kalau sudah lewat.
export function usedPercent(spent: number, amount: number): number {
  return Math.floor((spent * 100) / amount);
}

// safe = < 80%, warning = 80%–100% (pas habis masih "warning"), over = melebihi budget.
export function budgetStatus(spent: number, amount: number): BudgetStatus {
  if (spent > amount) return "over";
  if (usedPercent(spent, amount) >= WARNING_PERCENT) return "warning";
  return "safe";
}

// Sisa budget dibagi sisa hari (termasuk hari ini), dibulatkan ke bawah. 0 kalau sudah habis.
// daysLeft = daysUntil(period.end, today), jadi minimal 1 selama hari ini masih di dalam periode.
export function remainingPerDay(spent: number, amount: number, daysLeft: number): number {
  const remaining = amount - spent;
  if (remaining <= 0 || daysLeft <= 0) return 0;
  return Math.floor(remaining / daysLeft);
}
