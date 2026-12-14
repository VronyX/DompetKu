// Skor kesehatan keuangan (Tahap 10d). Semua fungsi murni, diuji di
// src/lib/__tests__/healthScore.test.ts. Datanya dikumpulkan oleh halaman (src/app/health.tsx)
// dari context lain; file ini hanya menghitung.
//
// Skor 0–100 = rata-rata tertimbang dari beberapa komponen. Komponen yang datanya belum ada
// (mis. belum ada pemasukan tercatat, atau belum punya budget) TIDAK dihitung, dan bobotnya
// dibagi ke komponen lain. Jadi skor tidak jatuh hanya karena fiturnya belum dipakai.

import { formatRupiah } from "./formatRupiah";

// Rentang "30 hari terakhir" (termasuk hari ini), jam lokal, end eksklusif:
// 29 Nov -> 31 Okt 00:00 <= waktu < 30 Nov 00:00.
// Dipakai untuk pemasukan & pengeluaran "sebulan". Bukan siklus gajian, supaya selalu berisi
// tepat satu bulan data (siklus gajian yang sedang berjalan baru terisi sebagian).
export function last30Days(today: Date): { start: Date; end: Date } {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const start = new Date(end);
  start.setDate(start.getDate() - 30);
  return { start, end };
}

export type HealthInput = {
  // Pemasukan & pengeluaran 30 hari terakhir (hanya income/expense, tanpa transfer & hutang).
  income: number;
  expense: number;
  // Gaji bersih per bulan dari pengaturan, null kalau belum diisi. Patokan rasio hutang
  // (lebih stabil daripada pemasukan 30 hari), dan cadangan kalau belum ada pemasukan tercatat.
  salary: number | null;
  // true = gaji sedang diundur (next payday override masih berlaku). Savings rate lalu memakai
  // gaji dari pengaturan sebagai patokan, supaya skornya tidak jeblok hanya karena gaji telat.
  // Opsional (default false) supaya pemanggil & test lama tetap jalan.
  salaryDelayed?: boolean;
  // Uang tunai: saldo semua dompet aktif selain kartu kredit (termasuk tabungan & RDN).
  liquidCash: number;
  // Saldo dompet target yang ditandai "dana darurat", atau null kalau belum ada yang ditandai
  // (komponen dana darurat lalu memakai liquidCash sebagai perkiraan).
  emergencyFund: number | null;
  // Hutang ke orang lain yang belum lunas + tagihan kartu kredit.
  debtTotal: number;
  // Budget periode berjalan.
  budgetCount: number;
  budgetOverCount: number;
  // Tagihan rutin aktif.
  billCount: number;
  billOverdueCount: number;
  // Dari hitungan safe to spend: uang siap pakai vs total tagihan (rutin + kartu kredit) yang
  // jatuh tempo sebelum gajian berikutnya. null/tidak diisi = tanggal gajian belum diatur.
  billsCoverage?: { cash: number; due: number } | null;
};

export type HealthComponentKey = "savings" | "emergency" | "debt" | "budget" | "bills" | "coverage";

export type HealthComponent = {
  key: HealthComponentKey;
  label: string;
  weight: number; // persen, total semua komponen = 100
  // 0–100, atau null kalau datanya belum ada (tidak ikut dihitung).
  score: number | null;
  // Angka di balik skor, mis. "Sisa 15% dari pemasukan".
  detail: string;
  // Saran perbaikan. null kalau skornya sudah 100 (atau tidak dihitung).
  tip: string | null;
};

export type HealthGrade = "Healthy" | "Fair" | "Needs attention" | "Unhealthy";

export type HealthScore = {
  // null kalau belum ada satu pun komponen yang bisa dihitung.
  score: number | null;
  grade: HealthGrade | null;
  components: HealthComponent[];
  // Alasan skor total dibatasi (mis. uang tidak cukup untuk tagihan sebelum gajian), atau null.
  cappedReason: string | null;
};

// Target masing-masing komponen.
export const TARGET_SAVINGS_RATE = 20; // persen pemasukan yang tersisa
export const TARGET_EMERGENCY_MONTHS = 6; // kali pengeluaran sebulan
// Hutang sebesar ini (kali pemasukan sebulan) atau lebih -> skor hutang 0.
const MAX_DEBT_TO_INCOME = 1;
// Uang tidak cukup untuk tagihan sebelum gajian -> skor total paling tinggi segini
// ("Needs attention"), walaupun komponen lain bagus. Kekurangan uang yang sudah pasti terjadi
// lebih penting daripada rata-rata 30 hari terakhir.
export const SHORTFALL_MAX_SCORE = 59;

// Batasi nilai ke 0..1 lalu ubah ke 0..100 (dibulatkan).
function toScore(ratio: number): number {
  return Math.round(Math.min(Math.max(ratio, 0), 1) * 100);
}

function savingsComponent(input: HealthInput): HealthComponent {
  const base = { key: "savings" as const, label: "Savings rate", weight: 20 };
  const hasSalary = input.salary !== null && input.salary > 0;
  // Gaji diundur: pemasukan 30 hari bisa hanya berisi pemasukan kecil (mis. refund), jadi
  // pakai yang lebih besar antara pemasukan tercatat dan gaji bulanan.
  const delayedSalary = input.salaryDelayed === true && hasSalary;
  // Biasanya: pakai pemasukan yang benar-benar tercatat. Kalau belum ada, pakai gaji dari pengaturan.
  const useSalary = delayedSalary
    ? (input.salary ?? 0) > input.income
    : input.income <= 0 && hasSalary;
  const income = useSalary ? (input.salary ?? 0) : input.income;
  if (income <= 0) {
    return { ...base, score: null, detail: "No income in the last 30 days.", tip: null };
  }
  let incomeLabel = "income from the last 30 days";
  if (useSalary) incomeLabel = delayedSalary ? "monthly salary (salary delayed)" : "salary";
  // Boleh minus: pengeluaran lebih besar dari pemasukan.
  const ratePercent = Math.round(((income - input.expense) * 100) / income);
  const score = toScore(ratePercent / TARGET_SAVINGS_RATE);
  return {
    ...base,
    score,
    detail:
      ratePercent >= 0
        ? `${ratePercent}% of your ${incomeLabel} is left over.`
        : `Spending is ${-ratePercent}% over your ${incomeLabel}.`,
    tip:
      score < 100
        ? `Try to keep at least ${TARGET_SAVINGS_RATE}% of your income unspent. Check the budget of your biggest category.`
        : null,
  };
}

function emergencyComponent(input: HealthInput): HealthComponent {
  const base = { key: "emergency" as const, label: "Emergency fund", weight: 20 };
  if (input.expense <= 0) {
    return { ...base, score: null, detail: "No expenses in the last 30 days.", tip: null };
  }
  // Pakai dompet dana darurat kalau sudah ditandai; kalau belum, perkiraan dari semua uang tunai.
  const hasFund = input.emergencyFund !== null;
  const cash = input.emergencyFund ?? input.liquidCash;
  const months = Math.max(cash, 0) / input.expense;
  const score = toScore(months / TARGET_EMERGENCY_MONTHS);
  const target = formatRupiah(input.expense * TARGET_EMERGENCY_MONTHS);
  return {
    ...base,
    score,
    detail: hasFund
      ? `Your emergency fund covers ${months.toFixed(1)} months of expenses.`
      : `All your cash covers ${months.toFixed(1)} months of expenses (estimate: no emergency fund goal yet).`,
    tip: !hasFund
      ? `Create a savings goal and mark it as "Emergency fund" for an accurate number. Target: ${TARGET_EMERGENCY_MONTHS} months = ${target}.`
      : score < 100
        ? `Target: ${TARGET_EMERGENCY_MONTHS} months = ${target}.`
        : null,
  };
}

function debtComponent(input: HealthInput): HealthComponent {
  const base = { key: "debt" as const, label: "Debt", weight: 15 };
  if (input.debtTotal <= 0) {
    return { ...base, score: 100, detail: "No debts or credit card bills.", tip: null };
  }
  // Patokan: gaji (kalau diisi), kalau tidak pemasukan 30 hari terakhir.
  const hasSalary = input.salary !== null && input.salary > 0;
  const income = hasSalary ? (input.salary ?? 0) : input.income;
  if (income <= 0) {
    return {
      ...base,
      score: null,
      detail: `Debt of ${formatRupiah(input.debtTotal)}, but no income to compare it with yet.`,
      tip: null,
    };
  }
  const ratio = input.debtTotal / income;
  const score = toScore(1 - ratio / MAX_DEBT_TO_INCOME);
  return {
    ...base,
    score,
    detail: `Debt of ${formatRupiah(input.debtTotal)} = ${Math.round(ratio * 100)}% of a month's ${hasSalary ? "salary" : "income"}.`,
    tip: "Pay your credit card bill in full every month and pay down the biggest debt first.",
  };
}

function budgetComponent(input: HealthInput): HealthComponent {
  const base = { key: "budget" as const, label: "Budget discipline", weight: 10 };
  if (input.budgetCount === 0) {
    return { ...base, score: null, detail: "No budgets yet.", tip: null };
  }
  const okCount = input.budgetCount - input.budgetOverCount;
  const score = toScore(okCount / input.budgetCount);
  return {
    ...base,
    score,
    detail: `${okCount} of ${input.budgetCount} budgets are within their limit this period.`,
    tip: score < 100 ? "Cut back in the categories over budget, or adjust those budgets." : null,
  };
}

function billsComponent(input: HealthInput): HealthComponent {
  const base = { key: "bills" as const, label: "Bills on time", weight: 15 };
  if (input.billCount === 0) {
    return { ...base, score: null, detail: "No recurring bills yet.", tip: null };
  }
  const score = toScore(1 - input.billOverdueCount / input.billCount);
  return {
    ...base,
    score,
    detail:
      input.billOverdueCount === 0
        ? "No overdue bills."
        : `${input.billOverdueCount} bill(s) paid late.`,
    tip: score < 100 ? "Pay overdue bills on the Payday & Bills page." : null,
  };
}

// Cukupkah uang siap pakai untuk semua tagihan sebelum gajian? Melihat ke DEPAN, melengkapi
// komponen lain yang melihat ke belakang (30 hari terakhir).
function coverageComponent(input: HealthInput): HealthComponent {
  const base = { key: "coverage" as const, label: "Bills coverage until payday", weight: 20 };
  const coverage = input.billsCoverage;
  if (coverage === null || coverage === undefined) {
    return { ...base, score: null, detail: "Payday not set yet.", tip: null };
  }
  if (coverage.due <= 0) {
    return { ...base, score: 100, detail: "No bills due before payday.", tip: null };
  }
  const ratio = Math.max(coverage.cash, 0) / coverage.due;
  const score = toScore(ratio);
  const shortfall = coverage.due - coverage.cash;
  return {
    ...base,
    score,
    detail:
      shortfall > 0
        ? `Your cash covers ${Math.round(ratio * 100)}% of the ${formatRupiah(coverage.due)} in bills before payday (short ${formatRupiah(shortfall)}).`
        : `Your cash covers all ${formatRupiah(coverage.due)} in bills before payday.`,
    tip:
      score < 100
        ? "Move money from savings, delay non-essential spending, or plan which bill to pay first."
        : null,
  };
}

export function gradeFor(score: number): HealthGrade {
  if (score >= 80) return "Healthy";
  if (score >= 60) return "Fair";
  if (score >= 40) return "Needs attention";
  return "Unhealthy";
}

export function computeHealthScore(input: HealthInput): HealthScore {
  const components = [
    savingsComponent(input),
    emergencyComponent(input),
    debtComponent(input),
    budgetComponent(input),
    billsComponent(input),
    coverageComponent(input),
  ];

  // Rata-rata tertimbang dari komponen yang punya skor saja.
  let weightSum = 0;
  let weighted = 0;
  for (const component of components) {
    if (component.score === null) continue;
    weightSum += component.weight;
    weighted += component.score * component.weight;
  }

  if (weightSum === 0) return { score: null, grade: null, components, cappedReason: null };
  let score = Math.round(weighted / weightSum);

  // Uang kurang untuk tagihan sebelum gajian -> skor total dibatasi.
  let cappedReason: string | null = null;
  const coverage = input.billsCoverage;
  if (coverage && coverage.cash < coverage.due && score > SHORTFALL_MAX_SCORE) {
    score = SHORTFALL_MAX_SCORE;
    cappedReason = `Capped at ${SHORTFALL_MAX_SCORE}: not enough cash for the bills before payday.`;
  }
  return { score, grade: gradeFor(score), components, cappedReason };
}

// Kekayaan bersih = semua yang dimiliki − semua hutang.
//   saldo dompet (kartu kredit sudah minus = tagihan, RDN ikut di sini) + valas (dalam rupiah,
//   Tahap 14) + piutang − hutang
export function netWorth(parts: {
  walletBalances: number;
  // Opsional supaya pemanggil lama tetap jalan; tidak diisi = 0.
  foreignCurrency?: number;
  receivable: number;
  payable: number;
}): number {
  return parts.walletBalances + (parts.foreignCurrency ?? 0) + parts.receivable - parts.payable;
}
