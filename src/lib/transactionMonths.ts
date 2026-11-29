import { fromDbDateTime } from "@/lib/dates";
import type { Transaction } from "@/types/transaction";

// Fungsi murni untuk tab Transactions (UI-2): membagi transaksi per bulan & per hari.
// Semua tanggal memakai kalender LOKAL HP (WIB), bukan UTC: transaksi jam 01:00 WIB tanggal 1
// (= 18:00 UTC tanggal sebelumnya) harus masuk bulan/hari yang baru.

// Kunci bulan "YYYY-MM", mis. "2026-11". Teks, supaya mudah dibandingkan & dipakai sebagai key.
export function monthKey(date: Date): string {
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  return `${date.getFullYear()}-${month}`;
}

// Kunci hari "YYYY-MM-DD" (lokal).
export function dayKey(date: Date): string {
  return `${monthKey(date)}-${date.getDate().toString().padStart(2, "0")}`;
}

// "2026-11" -> "2026-12". Desember otomatis pindah ke Januari tahun berikutnya.
export function nextMonthKey(key: string): string {
  const [year, month] = key.split("-").map(Number);
  // new Date(tahun, 12, 1) = 1 Januari tahun berikutnya (JavaScript membereskan sendiri).
  return monthKey(new Date(year, month, 1));
}

// Daftar bulan dari bulan transaksi PALING LAMA sampai bulan ini, urut dari lama ke baru.
// Bulan tanpa transaksi tetap ada (halamannya kosong), supaya geser kiri/kanan selalu 1 bulan.
// Belum ada transaksi -> hanya bulan ini.
export function listMonths(transactions: Transaction[], today: Date): string[] {
  const current = monthKey(today);
  let first = current;
  for (const transaction of transactions) {
    const key = monthKey(fromDbDateTime(transaction.occurredAt));
    // Teks "YYYY-MM" bisa dibandingkan langsung karena formatnya urut seperti angka.
    if (key < first) first = key;
  }
  const months: string[] = [];
  for (let key = first; key <= current; key = nextMonthKey(key)) {
    months.push(key);
  }
  return months;
}

// Kelompokkan transaksi per bulan: { "2026-11": [...], "2026-10": [...] }.
// Urutan di dalam tiap bulan mengikuti urutan input (dari database: terbaru di atas).
export function groupByMonth(transactions: Transaction[]): Record<string, Transaction[]> {
  const groups: Record<string, Transaction[]> = {};
  for (const transaction of transactions) {
    const key = monthKey(fromDbDateTime(transaction.occurredAt));
    (groups[key] ??= []).push(transaction);
  }
  return groups;
}

export type DaySection = {
  day: string; // "YYYY-MM-DD"
  data: Transaction[]; // nama "data" wajib untuk SectionList
};

// Kelompokkan transaksi (yang sudah terurut terbaru di atas) per hari, untuk SectionList.
// Karena input sudah terurut, transaksi di hari yang sama pasti berurutan -> cukup cek hari terakhir.
export function groupByDay(transactions: Transaction[]): DaySection[] {
  const sections: DaySection[] = [];
  for (const transaction of transactions) {
    const key = dayKey(fromDbDateTime(transaction.occurredAt));
    const last = sections[sections.length - 1];
    if (last && last.day === key) {
      last.data.push(transaction);
    } else {
      sections.push({ day: key, data: [transaction] });
    }
  }
  return sections;
}

// Total pemasukan & pengeluaran. Sama dengan aturan laporan: hanya income/expense yang confirmed
// (transfer & hutang/piutang bukan pemasukan/pengeluaran; draft belum dihitung).
export function sumIncomeExpense(transactions: Transaction[]): { income: number; expense: number } {
  let income = 0;
  let expense = 0;
  for (const transaction of transactions) {
    if (transaction.status !== "confirmed") continue;
    // Migrasi 13: di-exclude dari laporan -> tidak dijumlahkan (saldo dompet tetap berubah).
    if (transaction.excludeFromReport) continue;
    if (transaction.type === "income") income += transaction.amount;
    if (transaction.type === "expense") expense += transaction.amount;
  }
  return { income, expense };
}
