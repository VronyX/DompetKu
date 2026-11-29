// Helper tanggal. Di database waktu disimpan sebagai teks UTC "YYYY-MM-DD HH:MM:SS"
// (format yang sama dengan datetime('now') di SQLite), supaya bisa diurutkan sebagai teks biasa.
// Di layar ditampilkan dalam jam lokal HP (WIB).

// Date -> "2026-11-29 07:30:00" (UTC)
export function toDbDateTime(date: Date): string {
  // toISOString() = "2026-11-29T07:30:00.000Z" -> ambil 19 karakter pertama, ganti "T" jadi spasi.
  return date.toISOString().slice(0, 19).replace("T", " ");
}

// "2026-11-29 07:30:00" (UTC) -> Date
export function fromDbDateTime(text: string): Date {
  // Tambah "Z" supaya JavaScript tahu ini UTC, bukan jam lokal.
  return new Date(text.replace(" ", "T") + "Z");
}

// Apakah dua waktu jatuh di tanggal (kalender lokal) yang sama?
export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// Waktu sekarang dikurangi satu hari (jam & menitnya tetap).
export function yesterday(): Date {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return date;
}

const monthNames = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

// Contoh: "29 Nov 2026". Ditulis manual (bukan Intl) dengan alasan yang sama seperti formatRupiah.
export function formatDate(date: Date): string {
  return `${date.getDate()} ${monthNames[date.getMonth()]} ${date.getFullYear()}`;
}

// Contoh: "29 Nov" (tanpa tahun). Dipakai untuk tanggal jatuh tempo kartu kredit.
export function formatDayMonth(date: Date): string {
  return `${date.getDate()} ${monthNames[date.getMonth()]}`;
}

// Bulan tagihan "2026-12" -> "Des 2026". Dipakai untuk tagihan rutin (Tahap 8).
export function formatPeriod(period: string): string {
  const [year, month] = period.split("-").map(Number);
  return `${monthNames[month - 1]} ${year}`;
}

// "Hari ini", "Kemarin", atau "29 Nov 2026".
export function formatDateLabel(date: Date): string {
  if (isSameDay(date, new Date())) return "Hari ini";
  if (isSameDay(date, yesterday())) return "Kemarin";
  return formatDate(date);
}

// Nama bulan bahasa Inggris (UI-2, teks UI baru langsung bahasa Inggris; yang lama menyusul di UI-4).
const englishMonthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// Kunci bulan "2026-11" -> "November 2026". Dipakai header tab Transactions.
export function formatMonthYear(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return `${englishMonthNames[month - 1]} ${year}`;
}

const englishWeekdayNames = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];

// Nama hari untuk kartu per tanggal di tab Transactions (UI-4b): "Today", "Yesterday",
// atau nama hari ("Friday"). getDay(): 0 = Minggu, 1 = Senin, ... (aturan JavaScript).
export function formatWeekday(date: Date): string {
  if (isSameDay(date, new Date())) return "Today";
  if (isSameDay(date, yesterday())) return "Yesterday";
  return englishWeekdayNames[date.getDay()];
}

// Kunci bulan "2026-11" -> "Nov". Dipakai label grafik batang (UI-3).
export function formatShortMonth(key: string): string {
  const month = Number(key.split("-")[1]);
  return englishMonthNames[month - 1].slice(0, 3);
}
