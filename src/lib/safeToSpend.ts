// Hitungan "aman dibelanjakan sampai gajian" + jadwal tagihan rutin (Tahap 8).
// Semua fungsi di sini murni (tanpa database / React), jadi mudah diuji dengan Jest
// (lihat src/lib/__tests__/safeToSpend.test.ts).
//
// Import memakai path relatif ("./creditCard"), bukan "@/lib/...", supaya Jest bisa menemukannya
// tanpa pengaturan tambahan. Import "type" boleh pakai "@/" karena dihapus saat kompilasi.

import type { RecurringBill } from "@/types/recurringBill";
import type { Wallet } from "@/types/wallet";

import { cardBill, dateInMonth, daysUntil, nextDayOfMonth, type CardCharge } from "./creditCard";import { fromDbDateTime } from "./dates";

// Date -> "2026-12" (bulan kalender lokal). Dipakai sebagai "bulan tagihan".
export function toPeriod(date: Date): string {
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  return `${date.getFullYear()}-${month}`;
}

// Tanggal 00:00 di hari yang sama (jam dibuang), supaya perbandingan hanya per tanggal.
function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Override gajian sekali pakai (mis. gaji Desember dirapel ke 25 Jan) masih berlaku?
// Berlaku selama tanggalnya SETELAH hari ini. Di hari H-nya gaji dianggap sudah masuk
// (aturan yang sama dengan nextPayday), jadi override otomatis berhenti tanpa perlu dihapus.
export function isPaydayOverrideActive(override: Date | null, today: Date): override is Date {
  return override !== null && startOfDay(override) > startOfDay(today);
}

// Tanggal gajian berikutnya, SETELAH hari ini.
// Kalau hari ini tanggal gajian, dianggap gaji sudah masuk -> hitungannya sampai gajian bulan depan.
// Caranya: cari tanggal gajian mulai dari BESOK (nextDayOfMonth menghitung harinya sendiri juga).
// Override yang masih berlaku menggantikan tanggal gajian biasa.
export function nextPayday(paydayDay: number, today: Date, override: Date | null = null): Date {
  if (isPaydayOverrideActive(override, today)) return startOfDay(override);
  const tomorrow = startOfDay(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return nextDayOfMonth(paydayDay, tomorrow);
}

export type BillOccurrence = {
  // Tanggal jatuh tempo tagihan yang sedang berjalan.
  dueDate: Date;
  // Bulan tagihannya, mis. "2026-12". Disimpan di transaksi saat dibayar.
  period: string;
  // true kalau jatuh temponya sudah lewat tapi belum dibayar.
  isOverdue: boolean;
};

// Tagihan "yang sedang berjalan" = bulan paling awal yang BELUM dibayar, dimulai dari bulan ini.
//   - Bulan ini sudah dibayar   -> lanjut ke bulan depan (dst.)
//   - Bulan ini belum dibayar   -> bulan ini (bisa "terlambat" kalau tanggalnya sudah lewat)
//   - Tagihan baru dibuat SETELAH jatuh tempo bulan ini -> bulan ini tidak ditagih, mulai bulan depan
// Bulan-bulan sebelum bulan ini tidak dicek lagi (supaya sederhana).
export function currentBillOccurrence(
  bill: Pick<RecurringBill, "dueDay" | "createdAt" | "paidPeriods">,
  today: Date,
): BillOccurrence {
  const todayStart = startOfDay(today);
  const createdDay = startOfDay(fromDbDateTime(bill.createdAt));

  let year = today.getFullYear();
  let month = today.getMonth();
  let dueDate = dateInMonth(year, month, bill.dueDay);
  // Batas 24 putaran hanya pengaman supaya tidak mungkin loop tanpa akhir.
  for (let i = 0; i < 24; i++) {
    const isBeforeCreated = dueDate < createdDay;
    const isPaid = bill.paidPeriods.includes(toPeriod(dueDate));
    if (!isBeforeCreated && !isPaid) break;
    month++; // new Date(2026, 12, ...) otomatis jadi Januari 2027
    dueDate = dateInMonth(year, month, bill.dueDay);
    year = dueDate.getFullYear();
    month = dueDate.getMonth();
  }

  return { dueDate, period: toPeriod(dueDate), isOverdue: dueDate < todayStart };
}

// SEMUA jatuh tempo yang belum dibayar sebelum `until` (gajian), mulai dari tagihan yang sedang
// berjalan. Biasanya cuma satu, tapi bisa lebih kalau gajian masih jauh (gaji dirapel) atau
// tagihan bulan lalu masih terlambat: mis. kos 5 Des DAN 5 Jan sebelum gajian 25 Jan.
export function billDueDatesBefore(
  bill: Pick<RecurringBill, "dueDay" | "createdAt" | "paidPeriods">,
  today: Date,
  until: Date,
): Date[] {
  const dates: Date[] = [];
  let dueDate = currentBillOccurrence(bill, today).dueDate;
  // Batas 24 putaran = pengaman yang sama dengan currentBillOccurrence.
  for (let i = 0; i < 24 && dueDate < until; i++) {
    if (!bill.paidPeriods.includes(toPeriod(dueDate))) dates.push(dueDate);
    dueDate = dateInMonth(dueDate.getFullYear(), dueDate.getMonth() + 1, bill.dueDay);
  }
  return dates;
}

// Satu baris "uang yang sudah ada pemiliknya" sebelum gajian.
export type DueItem = {
  kind: "bill" | "credit_card";
  name: string;
  amount: number;
  dueDate: Date;
};

export type SafeToSpend = {
  payday: Date;
  // true = `payday` berasal dari override (gaji telat/dirapel), bukan tanggal gajian biasa.
  isDelayed: boolean;
  // Sisa hari sampai gajian (minimal 1).
  daysLeft: number;
  // Total saldo dompet selain kartu kredit & dompet tabungan.
  spendable: number;
  // Total saldo dompet tabungan (Tahap 10b), tidak ikut "siap pakai". Hanya untuk ditampilkan.
  reserved: number;
  // Tagihan rutin & tagihan kartu kredit yang jatuh tempo sebelum gajian, urut tanggal.
  dueItems: DueItem[];
  totalDue: number;
  // spendable - totalDue. Bisa minus = uangnya kurang untuk bayar tagihan.
  safeAmount: number;
  // safeAmount dibagi sisa hari, dibulatkan ke bawah (rupiah tetap integer). 0 kalau minus.
  perDay: number;
};

export function computeSafeToSpend(
  wallets: Wallet[],
  bills: RecurringBill[],
  paydayDay: number,
  today: Date,
  // Dompet yang uangnya sudah "dipesan" untuk target tabungan (Tahap 10b). Default kosong,
  // supaya pemanggil lama (dan test lama) tetap jalan tanpa diubah.
  reservedWalletIds: number[] = [],
  // Gajian berikutnya yang diundur (setting next_payday_override). null = tanggal biasa.
  paydayOverride: Date | null = null,
  // Belanja kartu yang baru ditagih bulan depan / dicicil (migrasi 17). Kosong = semua utang
  // kartu dianggap jatuh tempo terdekat (seperti sebelumnya).
  cardCharges: CardCharge[] = [],
): SafeToSpend {
  const isDelayed = isPaydayOverrideActive(paydayOverride, today);
  const payday = nextPayday(paydayDay, today, paydayOverride);
  const daysLeft = daysUntil(payday, today);
  // Dompet yang di-exclude (migrasi 13) dianggap tidak ada: saldonya bukan uang siap pakai,
  // dan kalau kartu kredit, tagihannya juga tidak ikut dikurangkan.
  const activeWallets = wallets.filter((wallet) => !wallet.isArchived && !wallet.excludeFromTotal);

  // Uang siap pakai: semua dompet kecuali kartu kredit (saldo kartu kredit = utang, bukan uang)
  // dan dompet tabungan (uangnya untuk target, bukan untuk belanja).
  const cashWallets = activeWallets.filter((wallet) => wallet.type !== "credit_card");
  const spendable = cashWallets
    .filter((wallet) => !reservedWalletIds.includes(wallet.id))
    .reduce((sum, wallet) => sum + wallet.balance, 0);
  const reserved = cashWallets
    .filter((wallet) => reservedWalletIds.includes(wallet.id))
    .reduce((sum, wallet) => sum + wallet.balance, 0);

  const dueItems: DueItem[] = [];

  // Tagihan rutin yang belum dibayar dan jatuh tempo SEBELUM gajian (termasuk yang terlambat).
  // Satu tagihan bisa muncul beberapa kali kalau gajian masih lebih dari sebulan lagi.
  for (const bill of bills) {
    if (bill.isArchived) continue;
    for (const dueDate of billDueDatesBefore(bill, today, payday)) {
      dueItems.push({ kind: "bill", name: bill.name, amount: bill.amount, dueDate });
    }
  }

  // Tagihan kartu kredit yang jatuh tempo sebelum gajian. Kartu tanpa tanggal jatuh tempo dilewati.
  // Hanya bagian "due now": cicilan / belanja bulan depan belum perlu disisihkan sekarang.
  for (const wallet of activeWallets) {
    if (wallet.type !== "credit_card" || wallet.dueDay === null) continue;
    const bill = cardBill(wallet, cardCharges, today).dueNow;
    const dueDate = nextDayOfMonth(wallet.dueDay, today);
    if (bill > 0 && dueDate < payday) {
      dueItems.push({ kind: "credit_card", name: wallet.name, amount: bill, dueDate });
    }
  }

  // Urut dari yang paling dekat jatuh temponya.
  dueItems.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  const totalDue = dueItems.reduce((sum, item) => sum + item.amount, 0);
  const safeAmount = spendable - totalDue;
  const perDay = safeAmount > 0 ? Math.floor(safeAmount / daysLeft) : 0;

  return { payday, isDelayed, daysLeft, spendable, reserved, dueItems, totalDue, safeAmount, perDay };
}
