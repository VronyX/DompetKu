// Hitungan kartu kredit (Tahap 7). Semua fungsi di sini "murni": tidak menyentuh database/UI,
// hasilnya hanya bergantung pada parameternya. Karena itu mudah diuji dengan Jest
// (lihat src/lib/__tests__/creditCard.test.ts), mirip unit test service di .NET.
//
// Ingat: saldo kartu kredit NEGATIF = utang. Mis. balance -1.500.000 = tagihan Rp1.500.000.

// Total tagihan yang belum dibayar. Saldo positif (kelebihan bayar) = tidak ada tagihan.
export function outstandingBill(balance: number): number {
  return balance < 0 ? -balance : 0;
}

// Sisa limit = limit + saldo.
// Contoh: limit 10jt, saldo -1,5jt -> sisa 8,5jt.
// Kalau kelebihan bayar (saldo +200rb), sisa limit jadi 10,2jt; bank juga menghitungnya begitu.
export function availableCredit(creditLimit: number, balance: number): number {
  return creditLimit + balance;
}

// Jumlah hari dalam bulan tertentu. Trik: "tanggal 0 bulan berikutnya" = hari terakhir bulan ini.
// month: 0 = Januari ... 11 = Desember (aturan Date di JavaScript).
function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

// Tanggal `day` di bulan tertentu. Kalau bulannya lebih pendek, dipakai hari terakhir.
// Contoh: day 31 di Februari 2027 -> 28 Feb 2027.
// Di-export karena dipakai juga oleh src/lib/safeToSpend.ts (Tahap 8).
export function dateInMonth(year: number, month: number, day: number): Date {
  return new Date(year, month, Math.min(day, daysInMonth(year, month)));
}

// Tanggal `day` berikutnya, dihitung dari `today` (hari ini ikut dihitung).
// Contoh (today = 29 Nov): day 30 -> 30 Nov; day 29 -> 29 Nov (hari ini); day 15 -> 15 Des.
export function nextDayOfMonth(day: number, today: Date): Date {
  const year = today.getFullYear();
  const month = today.getMonth();
  const thisMonth = dateInMonth(year, month, day);
  if (thisMonth.getDate() >= today.getDate()) return thisMonth;
  // new Date(2026, 12, 1) otomatis jadi 1 Jan 2027, jadi pergantian tahun aman.
  return dateInMonth(year, month + 1, day);
}

// Selisih hari kalender dari `today` ke `target` (jam diabaikan).
// Math.round, bukan floor: hari saat jam musim panas berubah bisa 23/25 jam (tidak ada di WIB,
// tapi supaya tetap aman kalau zona waktu HP berbeda).
export function daysUntil(target: Date, today: Date): number {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

// "hari ini", "besok", atau "16 hari lagi".
export function formatDaysLeft(days: number): string {
  if (days === 0) return "hari ini";
  if (days === 1) return "besok";
  return `${days} hari lagi`;
}
