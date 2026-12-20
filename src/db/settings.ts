import type { SQLiteDatabase } from "expo-sqlite";

// Query untuk tabel `settings` (pasangan key -> value).
// Daftar key yang dipakai ditulis di sini supaya tidak salah ketik di tempat lain.
export type SettingKey =
  // Tanggal gajian tiap bulan, mis. "25" (Tahap 8).
  | "payday"
  // Gaji bersih per bulan (rupiah), mis. "8000000". Patokan skor kesehatan & tombol "Gaji masuk".
  | "salary"
  // Gajian berikutnya diundur sekali (mis. gaji dirapel), tanggal lokal "2027-01-25".
  // Diabaikan otomatis setelah tanggalnya tiba; tidak ada = pakai "payday" biasa.
  | "next_payday_override"
  // Fee broker saham dalam persen, mis. "0.15" (kalkulator average down, Tahap 10c).
  | "stock_buy_fee_percent"
  | "stock_sell_fee_percent"
  // Frekuensi backup otomatis: "off" | "daily" | "weekly" | "monthly". Kosong = "weekly".
  | "auto_backup"
  // Waktu backup terakhir yang berhasil (ISO, mis. "2026-12-01T03:15:00.000Z").
  | "last_backup_at"
  // "1" = saldo di Dashboard disembunyikan (tombol mata, UI2-4). Kosong / "0" = tampil.
  | "hide_balances"
  // "1" = kunci aplikasi dengan sidik jari / kunci layar HP (S-1). Kosong / "0" = mati.
  | "app_lock"
  // "1" = pengingat tagihan lewat notifikasi lokal (S-2). Kosong / "0" = mati.
  | "bill_reminders"
  // Pengingat berapa hari sebelum jatuh tempo: "0" | "1" | "3". Kosong = "1".
  | "reminder_days_before"
  // Nama model Groq untuk scan struk dengan AI (Tahap 13D). Kosong = DEFAULT_AI_MODEL.
  // API key-nya TIDAK di sini (tabel ini ikut ter-backup ke Drive), tapi di SecureStore.
  | "ai_model";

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

// Hapus setting -> getSetting kembali null (dipakai untuk "Clear" next payday override).
export async function deleteSetting(db: SQLiteDatabase, key: SettingKey): Promise<void> {
  await db.runAsync("DELETE FROM settings WHERE key = ?", key);
}
