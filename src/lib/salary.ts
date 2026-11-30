// Pengingat "Gaji masuk" di beranda. Fungsi murni, diuji di src/lib/__tests__/salary.test.ts.
// Import relatif dengan alasan yang sama seperti di safeToSpend.ts (Jest).

import { currentBudgetPeriod } from "./budget";
import { isPaydayOverrideActive } from "./safeToSpend";

// Tombol muncul selama sekian hari pertama siklus gajian, supaya tidak mengganggu sepanjang bulan
// (mis. kalau gajinya memang dicatat dengan cara lain).
export const SALARY_PROMPT_DAYS = 7;
// Gaji yang dicatat sedikit sebelum tanggal gajian (mis. gajian jatuh di hari Minggu, gaji masuk
// Jumat) tetap dianggap gaji bulan ini.
export const SALARY_EARLY_DAYS = 5;

// Perlu tampilkan tombol "Gaji masuk"?
// - Belum atur tanggal gajian -> tidak.
// - Hari ini masih dalam SALARY_PROMPT_DAYS hari pertama siklus gajian, DAN
// - belum ada pemasukan kategori "Salary" sejak (awal siklus − SALARY_EARLY_DAYS).
// - Gaji sedang diundur (override masih berlaku) -> tidak, karena memang belum waktunya.
//   Setelah tanggal override tiba, aturan biasa di atas berlaku lagi.
export function shouldPromptSalary(
  paydayDay: number | null,
  today: Date,
  lastSalaryAt: Date | null,
  paydayOverride: Date | null = null,
): boolean {
  if (paydayDay === null) return false;
  if (isPaydayOverrideActive(paydayOverride, today)) return false;

  const { start } = currentBudgetPeriod(paydayDay, today);
  const promptEnd = new Date(start);
  promptEnd.setDate(promptEnd.getDate() + SALARY_PROMPT_DAYS);
  if (today >= promptEnd) return false;

  if (lastSalaryAt === null) return true;
  const earliest = new Date(start);
  earliest.setDate(earliest.getDate() - SALARY_EARLY_DAYS);
  return lastSalaryAt < earliest;
}
