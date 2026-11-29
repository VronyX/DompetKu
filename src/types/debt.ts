// Hutang & piutang (Tahap 9).
// - receivable = PIUTANG: orang lain berhutang ke saya (saya meminjamkan / menalangi split bill)
// - payable    = HUTANG: saya berhutang ke orang lain (saya meminjam)
export type DebtDirection = "receivable" | "payable";

export type Debt = {
  id: number;
  personName: string;
  direction: DebtDirection;
  note: string | null;
  // Tiga angka di bawah BUKAN kolom tabel: dihitung SQL dari transaksi yang terhubung
  // (lihat getAllDebts). Rupiah, INTEGER.
  // Total yang dipinjam/dipinjamkan.
  principal: number;
  // Total yang sudah dilunasi.
  paid: number;
  // Sisa yang diikhlaskan / dibebaskan tanpa uang berpindah. Ini SATU-SATUNYA kolom tabel
  // di antara angka-angka ini (debts.forgiven_amount, migrasi 7).
  forgiven: number;
  // principal - paid - forgiven. <= 0 berarti lunas.
  remaining: number;
  // Tanggal transaksi pertama (format database), atau created_at kalau belum ada transaksi.
  startedAt: string;
  isArchived: boolean;
};
