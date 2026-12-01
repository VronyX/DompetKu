import { formatDate } from "@/lib/dates";

// Fungsi murni untuk backup (Tahap 12b): nama file, berapa yang dihapus, format tampilan.
// Dipisah dari backup.ts karena file itu memakai modul native (SQLite, file system)
// yang tidak bisa dijalankan di Jest.

// Jumlah backup yang disimpan di Drive. Yang lebih lama dihapus otomatis setelah backup baru berhasil.
export const MAX_BACKUPS = 5;

// Nama file backup di Drive, mis. "dompetku-2026-11-29-1530.db" (jam lokal HP).
// Pure function -> mudah dites.
export function backupFileName(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `dompetku-${day}-${pad(date.getHours())}${pad(date.getMinutes())}.db`;
}

// Backup mana yang harus dihapus: semua setelah `keep` file terbaru. `files` harus urut terbaru dulu.
export function backupsToDelete<T>(files: T[], keep: number = MAX_BACKUPS): T[] {
  return files.slice(keep);
}

// Contoh: "29 Nov 2026, 15:30" (jam lokal HP). `iso` = createdTime dari Drive.
export function formatBackupTime(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${formatDate(date)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// Contoh: 512 -> "512 B", 245760 -> "240 KB", 1572864 -> "1.5 MB".
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Boleh di-restore? null = boleh; selain itu = pesan alasan ditolak (Tahap 12c).
// - hasWalletsTable: file tanpa tabel wallets = bukan database Dompetku (atau rusak).
// - version > latest: backup dari versi aplikasi yang lebih BARU; skemanya belum dikenal kode ini.
// Backup versi LEBIH LAMA boleh: migrasi yang kurang akan dijalankan setelah aplikasi dimuat ulang.
export function checkRestorable(version: number, hasWalletsTable: boolean, latest: number): string | null {
  if (!hasWalletsTable || version === 0) return "This file is not a valid Dompetku backup.";
  if (version > latest) return "This backup was made by a newer version of the app. Update the app first.";
  return null;
}

// --- Auto backup (setelah Tahap 12) ---

// Seberapa sering backup otomatis. "off" = mati.
export type AutoBackupFrequency = "off" | "daily" | "weekly" | "monthly";

// Dipakai kalau setting belum pernah diisi.
export const DEFAULT_AUTO_BACKUP: AutoBackupFrequency = "weekly";

// Jarak minimal antar backup otomatis, dalam hari. "monthly" = 30 hari (cukup dekat, tidak perlu
// menghitung panjang bulan yang berbeda-beda).
const FREQUENCY_DAYS: Record<Exclude<AutoBackupFrequency, "off">, number> = {
  daily: 1,
  weekly: 7,
  monthly: 30,
};

// Ubah teks dari tabel settings jadi frekuensi. Nilai kosong / tidak dikenal -> default.
export function parseAutoBackupFrequency(value: string | null): AutoBackupFrequency {
  return value === "off" || value === "daily" || value === "weekly" || value === "monthly"
    ? value
    : DEFAULT_AUTO_BACKUP;
}

// Sudah waktunya backup otomatis? `lastBackupAt` = null kalau belum pernah backup.
// Pure function -> `now` dikirim dari luar supaya mudah dites.
export function isBackupDue(
  frequency: AutoBackupFrequency,
  lastBackupAt: Date | null,
  now: Date,
): boolean {
  if (frequency === "off") return false;
  if (lastBackupAt === null) return true;
  const dayMs = 24 * 60 * 60 * 1000;
  return now.getTime() - lastBackupAt.getTime() >= FREQUENCY_DAYS[frequency] * dayMs;
}
