// Hitungan target tabungan (Tahap 10b). Semua fungsi murni, diuji di
// src/lib/__tests__/savingsGoal.test.ts.

// Date -> "2027-06-30" (tanggal LOKAL). Beda dengan toDbDateTime() yang UTC + jam:
// tanggal target cukup tanggal saja, jadi tidak perlu urusan zona waktu.
export function toDateOnly(date: Date): string {
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const day = date.getDate().toString().padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// "2027-06-30" -> Date jam 00:00 lokal.
// Bukan new Date("2027-06-30"): format itu dibaca JavaScript sebagai UTC, jadi di WIB jadi jam 07:00.
export function fromDateOnly(text: string): Date {
  const [year, month, day] = text.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// Sisa kesempatan menabung bulanan sampai tanggal target.
// Dihitung per "tanggal yang sama bulan berikutnya". Contoh dari 29 Nov 2026:
//   target 29 Des 2026 -> 1 bulan, target 28 Des 2026 -> 0 bulan (belum genap sebulan),
//   target 30 Jun 2027 -> 7 bulan.
export function monthsUntil(target: Date, today: Date): number {
  let months =
    (target.getFullYear() - today.getFullYear()) * 12 + (target.getMonth() - today.getMonth());
  if (target.getDate() < today.getDate()) months--;
  return months;
}

export type GoalProgress = {
  // Uang terkumpul. Saldo minus dianggap 0 (tidak ada tabungan).
  saved: number;
  percent: number;
  // Kekurangan, 0 kalau sudah tercapai.
  remaining: number;
  isReached: boolean;
  // Tenggat sudah lewat tapi belum tercapai.
  isOverdue: boolean;
  // Perlu menabung berapa per bulan supaya tercapai tepat waktu (dibulatkan ke atas).
  // null = tanpa tenggat, sudah tercapai, atau tenggat sudah lewat.
  perMonth: number | null;
};

export function goalProgress(
  targetAmount: number,
  targetDate: string | null,
  walletBalance: number,
  today: Date,
): GoalProgress {
  const saved = Math.max(walletBalance, 0);
  const remaining = Math.max(targetAmount - saved, 0);
  const isReached = remaining === 0;
  const percent = Math.floor((saved * 100) / targetAmount);

  if (targetDate === null || isReached) {
    return { saved, percent, remaining, isReached, isOverdue: false, perMonth: null };
  }

  const target = fromDateOnly(targetDate);
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (target < todayStart) {
    return { saved, percent, remaining, isReached, isOverdue: true, perMonth: null };
  }

  // Kurang dari sebulan (atau hari ini) -> sisanya harus ditabung sekaligus, dianggap 1 bulan.
  const months = Math.max(monthsUntil(target, today), 1);
  return {
    saved,
    percent,
    remaining,
    isReached,
    isOverdue: false,
    perMonth: Math.ceil(remaining / months),
  };
}
