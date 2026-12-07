// Helper murni untuk kalender pilih tanggal (DatePickerSheet). Tidak ada UI di sini,
// jadi semuanya bisa diuji dengan Jest (lihat __tests__/calendar.test.ts).
//
// Catatan JavaScript: bulan di Date dihitung dari 0 (0 = Januari, 11 = Desember).

// Satu bulan yang sedang ditampilkan kalender.
export type CalendarMonth = { year: number; month: number };

// Grid tanggal satu bulan: daftar MINGGU, tiap minggu 7 kotak (Senin..Minggu).
// Kotak berisi nomor tanggal, atau null kalau kosong (sebelum tanggal 1 / setelah akhir bulan).
//
// Contoh Desember 2026 (tanggal 1 = Selasa):
//   [null, 1, 2, 3, 4, 5, 6], [7, 8, ...], ..., [28, 29, 30, 31, null, null, null]
export function getMonthGrid({ year, month }: CalendarMonth): (number | null)[][] {
  // getDay(): 0 = Minggu, 1 = Senin, ... Diubah supaya Senin = 0, Minggu = 6.
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  // Trik: "tanggal 0 bulan berikutnya" = hari terakhir bulan ini.
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

// Bulan sebelum/sesudah. delta = -1 (mundur) atau +1 (maju). Tahun ikut berganti otomatis:
// new Date(2026, 12, 1) = 1 Jan 2027.
export function addMonths({ year, month }: CalendarMonth, delta: number): CalendarMonth {
  const date = new Date(year, month + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}

export function monthOf(date: Date): CalendarMonth {
  return { year: date.getFullYear(), month: date.getMonth() };
}

// Bulan dijadikan satu angka supaya mudah dibandingkan: Des 2026 < Jan 2027.
function monthIndex({ year, month }: CalendarMonth): number {
  return year * 12 + month;
}

// Tanggal tanpa jam (00:00 lokal), supaya batas min/max dibandingkan per HARI, bukan per detik.
function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Apakah tanggal ini boleh dipilih? (di dalam batas minimumDate..maximumDate, termasuk ujungnya)
export function isDayAllowed(date: Date, minimumDate?: Date, maximumDate?: Date): boolean {
  const day = startOfDay(date).getTime();
  if (minimumDate !== undefined && day < startOfDay(minimumDate).getTime()) return false;
  if (maximumDate !== undefined && day > startOfDay(maximumDate).getTime()) return false;
  return true;
}

// Tombol ‹ boleh ditekan kalau bulan sebelumnya masih punya tanggal yang boleh dipilih.
export function canGoToPreviousMonth(shown: CalendarMonth, minimumDate?: Date): boolean {
  return minimumDate === undefined || monthIndex(shown) > monthIndex(monthOf(minimumDate));
}

// Tombol › sama, tapi untuk batas maksimum.
export function canGoToNextMonth(shown: CalendarMonth, maximumDate?: Date): boolean {
  return maximumDate === undefined || monthIndex(shown) < monthIndex(monthOf(maximumDate));
}

// Ganti tanggalnya saja, JAM tetap dari `base`. Penting untuk transaksi: memilih tanggal kemarin
// tidak boleh mengubah jamnya jadi 00:00 (urutan transaksi dalam sehari tetap benar).
export function withDay(base: Date, year: number, month: number, day: number): Date {
  const result = new Date(base);
  result.setFullYear(year, month, day);
  return result;
}
