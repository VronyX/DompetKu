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

// Catatan otomatis untuk transaksi hutang, supaya di daftar transaksi jelas uangnya untuk apa.
// Contoh: "Pinjamkan ke Andi (bensin)", "Pinjam dari Budi".
export function openingNote(direction: DebtDirection, personName: string, note: string | null): string {
  const base = direction === "receivable" ? `Pinjamkan ke ${personName}` : `Pinjam dari ${personName}`;
  return note ? `${base} (${note})` : base;
}

// Contoh: "Pelunasan dari Andi", "Bayar hutang ke Budi".
export function repaymentNote(direction: DebtDirection, personName: string): string {
  return direction === "receivable"
    ? `Pelunasan dari ${personName}`
    : `Bayar hutang ke ${personName}`;
}
