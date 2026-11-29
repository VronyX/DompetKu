import type { SQLiteDatabase } from "expo-sqlite";

// Daftar migrasi, urut dari yang paling lama.
// Migrasi ke-1 ada di index 0, migrasi ke-2 di index 1, dan seterusnya.
//
// ATURAN PENTING: migrasi yang sudah pernah jalan di HP JANGAN PERNAH diubah.
// Kalau butuh perubahan skema (tambah kolom, tabel baru), TAMBAHKAN entri baru di akhir.
// Mirip "Migrations" di Entity Framework: tiap migrasi hanya jalan satu kali.
const migrations: string[] = [
  // 1: tabel dompet
  `
  CREATE TABLE wallets (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT    NOT NULL,
    type            TEXT    NOT NULL CHECK (type IN ('bank', 'ewallet', 'cash', 'credit_card')),
    initial_balance INTEGER NOT NULL DEFAULT 0,
    is_archived     INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- Nama dompet AKTIF tidak boleh kembar (huruf besar/kecil dianggap sama).
  -- Dompet yang diarsipkan boleh punya nama yang sama dengan dompet aktif.
  CREATE UNIQUE INDEX idx_wallets_active_name
    ON wallets (name COLLATE NOCASE)
    WHERE is_archived = 0;
  `,
];

// Dipanggil oleh <SQLiteProvider onInit={...}> setiap kali aplikasi dibuka,
// SEBELUM halaman mana pun tampil.
export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  // Pengaturan koneksi (bukan bagian skema), jadi dijalankan setiap kali buka.
  // WAL = mode jurnal yang lebih cepat & aman. foreign_keys = ON wajib di-set per koneksi di SQLite.
  await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

  // user_version = angka yang disimpan di dalam file database. Kita pakai sebagai
  // "sudah sampai migrasi ke berapa". Database baru nilainya 0.
  const row = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  const currentVersion = row?.user_version ?? 0;

  for (let version = currentVersion + 1; version <= migrations.length; version++) {
    // Satu migrasi = satu transaksi. Kalau gagal di tengah, semuanya dibatalkan
    // dan user_version tidak naik, jadi akan dicoba lagi saat aplikasi dibuka berikutnya.
    await db.withTransactionAsync(async () => {
      await db.execAsync(migrations[version - 1]);
      // PRAGMA tidak bisa memakai parameter "?", jadi angkanya ditulis langsung.
      // Aman, karena `version` berasal dari kode kita sendiri (bukan input user).
      await db.execAsync(`PRAGMA user_version = ${version}`);
    });
  }
}
