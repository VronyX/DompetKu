import type { SQLiteDatabase } from "expo-sqlite";

import type { Debt, DebtDirection } from "@/types/debt";

// Semua query untuk tabel `debts` (pola "Repository", sama seperti wallets.ts).

// Data yang diisi lewat form. Nominal TIDAK ada di sini: nominal = transaksi yang terhubung.
export type DebtInput = {
  personName: string;
  direction: DebtDirection;
  note: string | null;
};

type DebtRow = {
  id: number;
  person_name: string;
  direction: DebtDirection;
  note: string | null;
  is_archived: number;
  forgiven_amount: number;
  principal: number;
  paid: number;
  started_at: string;
};

// READ: semua hutang/piutang (termasuk arsip), LENGKAP dengan nominal yang dihitung SQL.
//
// Bedanya dengan getAllWallets (subquery per baris): di sini dipakai LEFT JOIN + GROUP BY.
//   LEFT JOIN  = ambil semua hutang, sambungkan dengan transaksinya (hutang tanpa transaksi tetap ikut)
//   GROUP BY   = kumpulkan per hutang, lalu SUM menjumlahkan transaksi tiap kelompok
// Syarat transaksi (confirmed, belum diarsipkan) ditaruh di ON, bukan WHERE. Kalau di WHERE,
// hutang yang semua transaksinya terhapus akan ikut hilang dari hasil.
//
// Arti debt_out / debt_in tergantung arah:
//   piutang (receivable): debt_out = saya meminjamkan  (principal), debt_in  = dia melunasi (paid)
//   hutang  (payable):    debt_in  = saya meminjam     (principal), debt_out = saya melunasi (paid)
export async function getAllDebts(db: SQLiteDatabase): Promise<Debt[]> {
  const rows = await db.getAllAsync<DebtRow>(
    `SELECT
       d.id, d.person_name, d.direction, d.note, d.is_archived, d.forgiven_amount,
       COALESCE(SUM(CASE
         WHEN d.direction = 'receivable' AND t.type = 'debt_out' THEN t.amount
         WHEN d.direction = 'payable'    AND t.type = 'debt_in'  THEN t.amount
       END), 0) AS principal,
       COALESCE(SUM(CASE
         WHEN d.direction = 'receivable' AND t.type = 'debt_in'  THEN t.amount
         WHEN d.direction = 'payable'    AND t.type = 'debt_out' THEN t.amount
       END), 0) AS paid,
       COALESCE(MIN(t.occurred_at), d.created_at) AS started_at
     FROM debts d
     LEFT JOIN transactions t
       ON t.debt_id = d.id
      AND t.status = 'confirmed'
      AND t.is_archived = 0
     -- Kolom d.* boleh dipilih walau di-GROUP BY d.id, karena d.id adalah primary key
     -- (satu kelompok = tepat satu baris debts).
     GROUP BY d.id
     ORDER BY started_at DESC, d.id DESC`,
  );

  return rows.map((row) => ({
    id: row.id,
    personName: row.person_name,
    direction: row.direction,
    note: row.note,
    principal: row.principal,
    paid: row.paid,
    forgiven: row.forgiven_amount,
    remaining: row.principal - row.paid - row.forgiven_amount,
    startedAt: row.started_at,
    isArchived: row.is_archived === 1,
  }));
}

// CREATE. Dipanggil di dalam transaksi database, bersama insertTransaction (lihat TransactionsContext).
export async function insertDebt(db: SQLiteDatabase, input: DebtInput): Promise<number> {
  const result = await db.runAsync(
    "INSERT INTO debts (person_name, direction, note) VALUES (?, ?, ?)",
    input.personName,
    input.direction,
    input.note,
  );
  return result.lastInsertRowId;
}

// Ikhlaskan / bebaskan sisa: simpan nominal yang diikhlaskan (nilai baru, bukan tambahan).
// 0 = batalkan. Tidak ada transaksi, jadi saldo dompet tidak berubah.
export async function setForgivenAmount(
  db: SQLiteDatabase,
  id: number,
  amount: number,
): Promise<void> {
  await db.runAsync(
    "UPDATE debts SET forgiven_amount = ?, updated_at = datetime('now') WHERE id = ?",
    amount,
    id,
  );
}

// DELETE = ARSIP hutangnya BESERTA semua transaksinya (salah catat -> batalkan semuanya),
// supaya saldo dompet ikut kembali. Dua UPDATE ini harus dijalankan di dalam satu transaksi.
export async function archiveDebt(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(
    "UPDATE debts SET is_archived = 1, updated_at = datetime('now') WHERE id = ?",
    id,
  );
  await db.runAsync(
    `UPDATE transactions SET is_archived = 1, updated_at = datetime('now')
     WHERE debt_id = ? AND is_archived = 0`,
    id,
  );
}
