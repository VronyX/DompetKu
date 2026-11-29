import type { SQLiteDatabase } from "expo-sqlite";

// Query untuk tabel `settings` (pasangan key -> value).
// Daftar key yang dipakai ditulis di sini supaya tidak salah ketik di tempat lain.
export type SettingKey =
  // Tanggal gajian tiap bulan, mis. "25" (Tahap 8).
  "payday";

// Nilai setting, atau null kalau belum pernah diisi.
export async function getSetting(db: SQLiteDatabase, key: SettingKey): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM settings WHERE key = ?",
    key,
  );
  return row?.value ?? null;
}

// "UPSERT": INSERT kalau key belum ada, UPDATE kalau sudah ada (key adalah PRIMARY KEY).
// Mirip AddOrUpdate di EF Core, tapi dikerjakan langsung oleh SQLite dalam satu perintah.
export async function setSetting(db: SQLiteDatabase, key: SettingKey, value: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    key,
    value,
  );
}
