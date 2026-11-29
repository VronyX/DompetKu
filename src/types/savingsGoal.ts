// Target tabungan (Tahap 10b), mis. "Dana darurat 10jt" atau "Liburan Bali 5jt, Juni 2027".
// Uang terkumpul TIDAK disimpan: = saldo dompet `walletId` (lihat goalProgress di src/lib/savingsGoal.ts).
export type SavingsGoal = {
  id: number;
  name: string;
  // Target (rupiah, INTEGER).
  targetAmount: number;
  // Tanggal lokal "YYYY-MM-DD" (tanpa jam), atau null kalau tanpa tenggat.
  targetDate: string | null;
  // Dompet tempat uangnya dikumpulkan.
  walletId: number;
  // true = target ini dana darurat (maksimal satu). Saldonya dipakai skor kesehatan.
  isEmergencyFund: boolean;
};
