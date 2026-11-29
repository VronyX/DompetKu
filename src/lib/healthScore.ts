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
};

export type HealthComponentKey = "savings" | "emergency" | "debt" | "budget" | "bills";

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

export type HealthGrade = "Sehat" | "Cukup" | "Perlu perhatian" | "Kurang sehat";

export type HealthScore = {
  // null kalau belum ada satu pun komponen yang bisa dihitung.
  score: number | null;
  grade: HealthGrade | null;
  components: HealthComponent[];
};

// Target masing-masing komponen.
export const TARGET_SAVINGS_RATE = 20; // persen pemasukan yang tersisa
export const TARGET_EMERGENCY_MONTHS = 6; // kali pengeluaran sebulan
// Hutang sebesar ini (kali pemasukan sebulan) atau lebih -> skor hutang 0.
const MAX_DEBT_TO_INCOME = 1;

// Batasi nilai ke 0..1 lalu ubah ke 0..100 (dibulatkan).
function toScore(ratio: number): number {
  return Math.round(Math.min(Math.max(ratio, 0), 1) * 100);
}

function savingsComponent(input: HealthInput): HealthComponent {
  const base = { key: "savings" as const, label: "Rasio menabung", weight: 25 };
  // Pakai pemasukan yang benar-benar tercatat. Kalau belum ada, pakai gaji dari pengaturan.
  const useSalary = input.income <= 0 && input.salary !== null && input.salary > 0;
  const income = useSalary ? (input.salary ?? 0) : input.income;
  if (income <= 0) {
    return { ...base, score: null, detail: "Belum ada pemasukan 30 hari terakhir.", tip: null };
  }
  const incomeLabel = useSalary ? "gaji" : "pemasukan 30 hari terakhir";
  // Boleh minus: pengeluaran lebih besar dari pemasukan.
  const ratePercent = Math.round(((income - input.expense) * 100) / income);
  const score = toScore(ratePercent / TARGET_SAVINGS_RATE);
  return {
    ...base,
    score,
    detail:
      ratePercent >= 0
        ? `Sisa ${ratePercent}% dari ${incomeLabel}.`
        : `Pengeluaran melebihi ${incomeLabel} ${-ratePercent}%.`,
    tip:
      score < 100
        ? `Usahakan minimal ${TARGET_SAVINGS_RATE}% pemasukan tidak terpakai. Cek budget kategori terbesar.`
        : null,
  };
}

function emergencyComponent(input: HealthInput): HealthComponent {
  const base = { key: "emergency" as const, label: "Dana darurat", weight: 25 };
  if (input.expense <= 0) {
    return { ...base, score: null, detail: "Belum ada pengeluaran 30 hari terakhir.", tip: null };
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
      ? `Dana darurat cukup untuk ${months.toFixed(1)} bulan pengeluaran.`
      : `Semua uang tunai cukup untuk ${months.toFixed(1)} bulan pengeluaran (perkiraan: belum ada target dana darurat).`,
    tip: !hasFund
      ? `Buat target tabungan dan tandai "Dana darurat" supaya hitungannya akurat. Target ${TARGET_EMERGENCY_MONTHS} bulan = ${target}.`
      : score < 100
        ? `Target ${TARGET_EMERGENCY_MONTHS} bulan = ${target}.`
        : null,
  };
}

function debtComponent(input: HealthInput): HealthComponent {
  const base = { key: "debt" as const, label: "Hutang", weight: 20 };
  if (input.debtTotal <= 0) {
    return { ...base, score: 100, detail: "Tidak ada hutang & tagihan kartu kredit.", tip: null };
  }
  // Patokan: gaji (kalau diisi), kalau tidak pemasukan 30 hari terakhir.
  const hasSalary = input.salary !== null && input.salary > 0;
  const income = hasSalary ? (input.salary ?? 0) : input.income;
  if (income <= 0) {
    return {
      ...base,
      score: null,
      detail: `Hutang ${formatRupiah(input.debtTotal)}, tapi belum ada pemasukan untuk dibandingkan.`,
      tip: null,
    };
  }
  const ratio = input.debtTotal / income;
  const score = toScore(1 - ratio / MAX_DEBT_TO_INCOME);
  return {
    ...base,
    score,
    detail: `Hutang ${formatRupiah(input.debtTotal)} = ${Math.round(ratio * 100)}% ${hasSalary ? "gaji" : "pemasukan"} sebulan.`,
    tip: "Lunasi tagihan kartu kredit penuh tiap bulan dan cicil hutang yang paling besar dulu.",
  };
}

function budgetComponent(input: HealthInput): HealthComponent {
  const base = { key: "budget" as const, label: "Disiplin budget", weight: 15 };
  if (input.budgetCount === 0) {
    return { ...base, score: null, detail: "Belum ada budget.", tip: null };
  }
  const okCount = input.budgetCount - input.budgetOverCount;
  const score = toScore(okCount / input.budgetCount);
  return {
    ...base,
    score,
    detail: `${okCount} dari ${input.budgetCount} budget belum terlewati periode ini.`,
    tip: score < 100 ? "Kurangi belanja di kategori yang lewat, atau sesuaikan budgetnya." : null,
  };
}

function billsComponent(input: HealthInput): HealthComponent {
  const base = { key: "bills" as const, label: "Tagihan tepat waktu", weight: 15 };
  if (input.billCount === 0) {
    return { ...base, score: null, detail: "Belum ada tagihan rutin.", tip: null };
  }
  const score = toScore(1 - input.billOverdueCount / input.billCount);
  return {
    ...base,
    score,
    detail:
      input.billOverdueCount === 0
        ? "Tidak ada tagihan yang terlambat."
        : `${input.billOverdueCount} tagihan terlambat dibayar.`,
    tip: score < 100 ? "Bayar tagihan yang terlambat di halaman Gajian & Tagihan." : null,
  };
}

export function gradeFor(score: number): HealthGrade {
  if (score >= 80) return "Sehat";
  if (score >= 60) return "Cukup";
  if (score >= 40) return "Perlu perhatian";
  return "Kurang sehat";
}

export function computeHealthScore(input: HealthInput): HealthScore {
  const components = [
    savingsComponent(input),
    emergencyComponent(input),
    debtComponent(input),
    budgetComponent(input),
    billsComponent(input),
  ];

  // Rata-rata tertimbang dari komponen yang punya skor saja.
  let weightSum = 0;
  let weighted = 0;
  for (const component of components) {
    if (component.score === null) continue;
    weightSum += component.weight;
    weighted += component.score * component.weight;
  }

  if (weightSum === 0) return { score: null, grade: null, components };
  const score = Math.round(weighted / weightSum);
  return { score, grade: gradeFor(score), components };
}

// Kekayaan bersih = semua yang dimiliki − semua hutang.
//   saldo dompet (kartu kredit sudah minus = tagihan, RDN ikut di sini) + piutang − hutang
export function netWorth(parts: {
  walletBalances: number;
  receivable: number;
  payable: number;
}): number {
  return parts.walletBalances + parts.receivable - parts.payable;
}
