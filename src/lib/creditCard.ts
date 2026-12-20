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

// "today", "tomorrow", atau "in 16 days".
export function formatDaysLeft(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

// ---------- Tagihan per bulan & cicilan (migrasi 17) ----------
//
// Ide utamanya: saldo kartu tetap satu angka (total utang). Yang baru hanya PEMBAGIANNYA:
//   Due now = total utang − belanja yang baru ditagih di bulan-bulan SETELAH jatuh tempo terdekat.
// Pembayaran (transfer ke kartu) cukup menaikkan saldo, jadi otomatis mengurangi "Due now" dulu.
// Tidak perlu tabel cicilan; potongan per bulan dihitung dari nominal + jumlah bulan.

// Data belanja kartu yang dibutuhkan hitungan ini (diambil dari transaksi, lihat toCardCharges).
export type CardCharge = {
  walletId: number;
  amount: number;
  // Bulan jatuh tempo tagihan pertama, "YYYY-MM".
  billMonth: string;
  // 1 = tidak dicicil.
  installmentMonths: number;
};

// Date -> kunci bulan "YYYY-MM" (bulan 01–12). padStart menambah nol di depan: 1 -> "01".
export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

// "2026-12" + 1 bulan -> "2027-01". Memakai Date supaya pergantian tahun otomatis benar.
export function addMonthsToKey(key: string, months: number): string {
  const [year, month] = key.split("-").map(Number);
  return monthKey(new Date(year, month - 1 + months, 1));
}

// Tanggal jatuh tempo di bulan tagihan tertentu, mis. ("2027-01", 5) -> 5 Jan 2027.
export function dueDateInMonth(key: string, dueDay: number): Date {
  const [year, month] = key.split("-").map(Number);
  return dateInMonth(year, month - 1, dueDay);
}

// Bagi nominal ke beberapa bulan. Rupiah tetap INTEGER: sisa pembagian masuk ke cicilan PERTAMA.
// Contoh: 300.000 / 3 -> [100.000, 100.000, 100.000]; 250.000 / 3 -> [83.334, 83.333, 83.333].
export function installmentPortions(amount: number, months: number): number[] {
  const count = Math.max(1, Math.floor(months));
  const base = Math.floor(amount / count);
  const remainder = amount - base * count;
  return Array.from({ length: count }, (_, i) => (i === 0 ? base + remainder : base));
}

// Bulan tagihan "terdekat" dari sebuah tanggal = bulan jatuh tempo berikutnya (tanggal itu ikut).
// Contoh (jatuh tempo tgl 5): belanja 20 Des -> "2027-01" (tagihan 5 Jan).
// Kartu tanpa tanggal jatuh tempo: bulan tanggal itu sendiri ("bulan ini").
export function nearestBillMonth(date: Date, dueDay: number | null): string {
  if (dueDay === null) return monthKey(date);
  return monthKey(nextDayOfMonth(dueDay, date));
}

// Tebakan awal di form: belanja ini masuk tagihan terdekat (0) atau tagihan berikutnya (1)?
// Hanya bisa ditebak kalau tanggal cetak tagihan DAN jatuh tempo diisi; selain itu 0.
// Aturan bank: belanja s/d tanggal cetak masuk lembar tagihan itu; setelahnya masuk lembar berikutnya.
// Contoh (cetak tgl 20, jatuh tempo tgl 5):
//   belanja 10 Des -> dicetak 20 Des -> jatuh tempo 5 Jan = tagihan terdekat (0)
//   belanja 22 Des -> dicetak 20 Jan -> jatuh tempo 5 Feb = tagihan berikutnya (1)
export function defaultBillOffset(
  date: Date,
  statementDay: number | null,
  dueDay: number | null,
): 0 | 1 {
  if (statementDay === null || dueDay === null) return 0;
  const statement = nextDayOfMonth(statementDay, date);
  // Jatuh tempo = tanggal jatuh tempo pertama SETELAH tanggal cetak (besoknya ikut dihitung).
  const dayAfter = new Date(statement.getFullYear(), statement.getMonth(), statement.getDate() + 1);
  const due = nextDayOfMonth(dueDay, dayAfter);
  // Kunci bulan "YYYY-MM" bisa dibandingkan seperti teks biasa: "2027-01" > "2026-12".
  return monthKey(due) > nearestBillMonth(date, dueDay) ? 1 : 0;
}

// Ambil belanja kartu dari daftar transaksi: hanya yang punya bulan tagihan, sudah dikonfirmasi,
// dan belum dihapus. Transaksi tanpa bulan tagihan (lama) tidak perlu: selalu ikut tagihan terdekat.
export function toCardCharges(
  transactions: {
    walletId: number;
    type: string;
    amount: number;
    billMonth: string | null;
    installmentMonths: number;
    status: string;
    isArchived: boolean;
  }[],
): CardCharge[] {
  const charges: CardCharge[] = [];
  for (const t of transactions) {
    if (t.type !== "expense" || t.billMonth === null || t.status !== "confirmed" || t.isArchived) {
      continue;
    }
    charges.push({
      walletId: t.walletId,
      amount: t.amount,
      billMonth: t.billMonth,
      installmentMonths: t.installmentMonths,
    });
  }
  return charges;
}

// Total potongan belanja yang ditagih SETELAH bulan `currentMonth` (= belum waktunya dibayar).
export function laterChargesTotal(charges: CardCharge[], currentMonth: string): number {
  let total = 0;
  for (const charge of charges) {
    installmentPortions(charge.amount, charge.installmentMonths).forEach((portion, i) => {
      if (addMonthsToKey(charge.billMonth, i) > currentMonth) total += portion;
    });
  }
  return total;
}

export type CardBill = {
  // Yang harus dibayar di jatuh tempo terdekat.
  dueNow: number;
  // Sisa utang yang baru ditagih bulan-bulan berikutnya (cicilan / belanja "next month").
  later: number;
  // Jatuh tempo terdekat. null = tanggal jatuh tempo belum diisi.
  dueDate: Date | null;
};

// Bagi utang satu kartu menjadi "Due now" dan "Later".
// Contoh: utang 300rb dari cicilan 3x mulai Jan, hari ini 20 Des, jatuh tempo tgl 5
//   -> tagihan terdekat = Jan -> potongan Feb + Mar (200rb) = later -> dueNow 100rb.
// dueNow tidak pernah minus: kalau sudah bayar lebih dulu, dueNow 0 dan sisanya tetap "later".
export function cardBill(
  wallet: { id: number; balance: number; dueDay: number | null },
  charges: CardCharge[],
  today: Date,
): CardBill {
  const outstanding = outstandingBill(wallet.balance);
  const current = nearestBillMonth(today, wallet.dueDay);
  const later = laterChargesTotal(
    charges.filter((charge) => charge.walletId === wallet.id),
    current,
  );
  const dueNow = Math.max(0, outstanding - later);
  return {
    dueNow,
    later: outstanding - dueNow,
    dueDate: wallet.dueDay === null ? null : nextDayOfMonth(wallet.dueDay, today),
  };
}

// ---------- Rincian tagihan & daftar cicilan (halaman wallet kartu) ----------

// Selisih bulan antara dua kunci bulan: ("2026-12", "2027-02") -> 2.
export function monthsBetween(from: string, to: string): number {
  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);
  return (toYear - fromYear) * 12 + (toMonth - fromMonth);
}

export type UpcomingBill = {
  month: string; // "YYYY-MM"
  // Tanggal jatuh tempo di bulan itu. null = kartu tanpa tanggal jatuh tempo.
  dueDate: Date | null;
  amount: number;
};

// Perkiraan tagihan per bulan, mulai dari tagihan terdekat. Bulan yang nol tidak ditampilkan.
// - Bulan terdekat = Due now dari cardBill() (termasuk belanja biasa & tagihan yang belum lunas).
// - Bulan berikutnya = jumlah potongan cicilan / belanja "next month" di bulan itu.
// Kalau sudah bayar lebih dulu (Due now 0 tapi masih ada sisa bayaran), kelebihannya mengurangi
// bulan-bulan TERDEKAT dulu, sama seperti bank memakai pembayaran untuk tagihan paling awal.
export function upcomingBills(
  wallet: { id: number; balance: number; dueDay: number | null },
  charges: CardCharge[],
  today: Date,
): UpcomingBill[] {
  const bill = cardBill(wallet, charges, today);
  const current = nearestBillMonth(today, wallet.dueDay);
  const dueDateOf = (key: string) =>
    wallet.dueDay === null ? null : dueDateInMonth(key, wallet.dueDay);

  // Jumlah potongan per bulan setelah bulan terdekat. Map = seperti Dictionary<string, int> di C#.
  const byMonth = new Map<string, number>();
  for (const charge of charges) {
    if (charge.walletId !== wallet.id) continue;
    installmentPortions(charge.amount, charge.installmentMonths).forEach((portion, i) => {
      const month = addMonthsToKey(charge.billMonth, i);
      if (month > current) byMonth.set(month, (byMonth.get(month) ?? 0) + portion);
    });
  }

  let laterTotal = 0;
  byMonth.forEach((amount) => (laterTotal += amount));
  // Bagian "later" yang sudah terbayar duluan.
  let prepaid = laterTotal - bill.later;

  const result: UpcomingBill[] = [];
  if (bill.dueNow > 0) {
    result.push({ month: current, dueDate: dueDateOf(current), amount: bill.dueNow });
  }
  // Kunci "YYYY-MM" diurutkan seperti teks = urut waktu.
  for (const month of [...byMonth.keys()].sort()) {
    const scheduled = byMonth.get(month) ?? 0;
    const paid = Math.min(scheduled, prepaid);
    prepaid -= paid;
    if (scheduled - paid > 0) {
      result.push({ month, dueDate: dueDateOf(month), amount: scheduled - paid });
    }
  }
  return result;
}

export type ActiveInstallment = {
  transactionId: number;
  note: string | null;
  categoryId: number | null;
  // Total belanja & jumlah bulan.
  amount: number;
  months: number;
  // Potongan bulan ini (atau bulan pertama kalau belum mulai).
  perMonth: number;
  // Cicilan ke berapa di tagihan terdekat. 0 = belum mulai (tagihan pertamanya bulan depan).
  current: number;
  firstMonth: string;
  lastMonth: string;
};

// Cicilan satu kartu yang masih berjalan: tagihan terakhirnya belum lewat dari tagihan terdekat.
// "Cicilan ke-" dihitung dari bulan tagihan, bukan dari pembayaran (pembayaran tidak ditautkan
// ke cicilan tertentu; kekurangan bayar tetap terlihat di Due now). Urut dari yang paling cepat selesai.
export function activeInstallments(
  transactions: {
    id: number;
    walletId: number;
    type: string;
    amount: number;
    note: string | null;
    categoryId: number | null;
    billMonth: string | null;
    installmentMonths: number;
    status: string;
    isArchived: boolean;
  }[],
  walletId: number,
  dueDay: number | null,
  today: Date,
): ActiveInstallment[] {
  const current = nearestBillMonth(today, dueDay);
  const result: ActiveInstallment[] = [];
  for (const t of transactions) {
    if (
      t.walletId !== walletId ||
      t.type !== "expense" ||
      t.status !== "confirmed" ||
      t.isArchived ||
      t.billMonth === null ||
      t.installmentMonths < 2
    ) {
      continue;
    }
    const lastMonth = addMonthsToKey(t.billMonth, t.installmentMonths - 1);
    if (lastMonth < current) continue; // sudah selesai
    const index = Math.max(0, monthsBetween(t.billMonth, current) + 1);
    const portions = installmentPortions(t.amount, t.installmentMonths);
    result.push({
      transactionId: t.id,
      note: t.note,
      categoryId: t.categoryId,
      amount: t.amount,
      months: t.installmentMonths,
      perMonth: portions[Math.max(index, 1) - 1],
      current: index,
      firstMonth: t.billMonth,
      lastMonth,
    });
  }
  return result.sort((a, b) => a.lastMonth.localeCompare(b.lastMonth));
}
