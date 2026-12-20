import type { Debt, DebtDirection } from "@/types/debt";
import type { TransactionType } from "@/types/transaction";

// Helper hutang & piutang (Tahap 9). Fungsi murni, di-test di __tests__/debts.test.ts.

// Jenis transaksi saat hutang DIBUAT (uang pertama kali berpindah).
//   piutang: saya meminjamkan -> uang keluar dari dompet saya (debt_out)
//   hutang:  saya meminjam    -> uang masuk ke dompet saya (debt_in)
export function openingType(direction: DebtDirection): TransactionType {
  return direction === "receivable" ? "debt_out" : "debt_in";
}

// Jenis transaksi saat hutang DILUNASI = kebalikan dari openingType.
export function repaymentType(direction: DebtDirection): TransactionType {
  return direction === "receivable" ? "debt_in" : "debt_out";
}

// Bagi pembayaran menjadi bagian pelunasan dan KELEBIHAN.
// Contoh: sisa 60.000, dibayar 70.000 -> { repayment: 60.000, extra: 10.000 }.
// Kelebihannya dicatat terpisah (pemasukan/pengeluaran, atau hutang baru arah sebaliknya),
// supaya sisa hutang tidak pernah minus.
export function splitPayment(remaining: number, amount: number): { repayment: number; extra: number } {
  const repayment = Math.min(amount, Math.max(remaining, 0));
  return { repayment, extra: amount - repayment };
}

export function oppositeDirection(direction: DebtDirection): DebtDirection {
  return direction === "receivable" ? "payable" : "receivable";
}

export function isSettled(debt: Debt): boolean {
  return debt.remaining <= 0;
}

// Hutang yang tampil & masih berjalan: belum diarsipkan dan belum lunas.
export function openDebts(debts: Debt[]): Debt[] {
  return debts.filter((debt) => !debt.isArchived && !isSettled(debt));
}

// Total sisa per arah, untuk kartu ringkasan di beranda.
export function totalRemaining(debts: Debt[], direction: DebtDirection): number {
  return openDebts(debts)
    .filter((debt) => debt.direction === direction)
    .reduce((sum, debt) => sum + debt.remaining, 0);
}

export type PersonGroup = {
  personName: string;
  total: number;
  debts: Debt[];
};

// Kelompokkan hutang per orang (nama dianggap sama tanpa peduli huruf besar/kecil dan spasi
// di pinggir). Nama yang ditampilkan = nama dari catatan pertama. Urutan: total terbesar dulu.
export function groupByPerson(debts: Debt[]): PersonGroup[] {
  // Map = kamus key -> value (mirip Dictionary<string, PersonGroup> di C#).
  const groups = new Map<string, PersonGroup>();
  for (const debt of debts) {
    const key = debt.personName.trim().toLowerCase();
    const group = groups.get(key);
    if (group) {
      group.total += debt.remaining;
      group.debts.push(debt);
    } else {
      groups.set(key, { personName: debt.personName.trim(), total: debt.remaining, debts: [debt] });
    }
  }
  return [...groups.values()].sort((a, b) => b.total - a.total);
}

// Nama dianggap sama tanpa peduli huruf besar/kecil dan spasi di pinggir ("Andi" = " andi ").
function samePerson(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

// Toggle "Paid for someone else" di form transaksi: piutang ke orang ini yang MASIH BERJALAN
// (belum lunas, belum diarsipkan). Kalau ada, nominal baru ditambahkan ke sana, bukan catatan baru.
// Kalau ada beberapa, pakai yang paling lama (startedAt terkecil; format database bisa
// dibandingkan sebagai teks karena urutannya tahun-bulan-tanggal).
export function findOpenReceivable(debts: Debt[], personName: string): Debt | null {
  return findOpenDebt(debts, personName, "receivable");
}

// Kebalikannya: hutang SAYA ke orang itu yang masih berjalan ("Paid by someone else").
export function findOpenPayable(debts: Debt[], personName: string): Debt | null {
  return findOpenDebt(debts, personName, "payable");
}

function findOpenDebt(debts: Debt[], personName: string, direction: DebtDirection): Debt | null {
  const matches = openDebts(debts).filter(
    (debt) => debt.direction === direction && samePerson(debt.personName, personName),
  );
  if (matches.length === 0) return null;
  return matches.reduce((oldest, debt) => (debt.startedAt < oldest.startedAt ? debt : oldest));
}

// Catatan baris debt_in untuk "Paid by someone else", mis. "Paid by Andi (sepatu)".
export function paidByNote(personName: string, note: string | null): string {
  return note ? `Paid by ${personName} (${note})` : `Paid by ${personName}`;
}

type PairRow = {
  id: number;
  walletId: number;
  type: TransactionType;
  amount: number;
  occurredAt: string;
  debtId: number | null;
  isArchived: boolean;
};

// "Paid by someone else" disimpan sebagai PASANGAN: expense (barangnya) + debt_in (hutangnya),
// dompet, nominal, tanggal, dan debt_id sama persis -> saldo dompet tidak berubah.
// Fungsi ini mencari pasangan dari salah satu barisnya, atau null kalau bukan pasangan.
// (Tidak ada kolom penghubung khusus; kedua baris dibuat bersamaan dan dikunci dari form Ubah,
// jadi isinya selalu sama.)
export function findPaidByPartner<T extends PairRow>(row: T, transactions: T[]): T | null {
  if (row.debtId === null || (row.type !== "expense" && row.type !== "debt_in")) return null;
  const partnerType: TransactionType = row.type === "expense" ? "debt_in" : "expense";
  return (
    transactions.find(
      (t) =>
        t.id !== row.id &&
        !t.isArchived &&
        t.type === partnerType &&
        t.debtId === row.debtId &&
        t.walletId === row.walletId &&
        t.amount === row.amount &&
        t.occurredAt === row.occurredAt,
    ) ?? null
  );
}

// Catatan otomatis untuk transaksi hutang, supaya di daftar transaksi jelas uangnya untuk apa.
// Contoh: "Lent to Andi (bensin)", "Borrowed from Budi".
export function openingNote(direction: DebtDirection, personName: string, note: string | null): string {
  const base = direction === "receivable" ? `Lent to ${personName}` : `Borrowed from ${personName}`;
  return note ? `${base} (${note})` : base;
}

// Contoh: "Repayment from Andi", "Repaid to Budi".
export function repaymentNote(direction: DebtDirection, personName: string): string {
  return direction === "receivable"
    ? `Repayment from ${personName}`
    : `Repaid to ${personName}`;
}
