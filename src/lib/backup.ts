import { File, Paths } from "expo-file-system";
import { reloadAppAsync } from "expo";
import { shareAsync } from "expo-sharing";
import {
  backupDatabaseAsync,
  defaultDatabaseDirectory,
  deleteDatabaseAsync,
  openDatabaseAsync,
  type SQLiteDatabase,
} from "expo-sqlite";

import {
  backupFileName,
  backupsToDelete,
  checkRestorable,
  isBackupDue,
  parseAutoBackupFrequency,
  type AutoBackupFrequency,
} from "@/lib/backupFiles";
import { LATEST_DB_VERSION } from "@/db/migrations";
import { getSetting, setSetting } from "@/db/settings";
import { deleteFile, downloadFile, listFiles, uploadFile, type DriveFile } from "@/lib/driveApi";
import { getSignedInAccount } from "@/lib/googleAuth";

// Backup database ke Google Drive (Tahap 12b).
// Yang di-backup = salinan utuh file database (semua tabel + versi migrasi / user_version).

// Nama file salinan sementara di HP (di folder database yang sama dengan dompetku.db).
const TEMP_DB_NAME = "backup-upload.db";
const RESTORE_DB_NAME = "backup-restore.db";

// Daftar backup di Drive, terbaru dulu. Hanya file buatan fitur ini (nama diawali "dompetku-").
export async function listBackups(): Promise<DriveFile[]> {
  const files = await listFiles();
  return files.filter((file) => file.name.startsWith("dompetku-"));
}

// Buat backup baru dan upload ke Drive. Mengembalikan file yang baru dibuat.
export async function createBackup(db: SQLiteDatabase): Promise<DriveFile> {
  // 1. Salin database yang SEDANG DIPAKAI ke file sementara, memakai SQLite backup API.
  //    Kenapa tidak copy file dompetku.db langsung? Saat aplikasi berjalan, sebagian perubahan
  //    terbaru masih ada di file pendamping (-wal). Backup API menjamin salinannya utuh & konsisten.
  const tempDb = await openDatabaseAsync(TEMP_DB_NAME);
  try {
    await backupDatabaseAsync({ sourceDatabase: db, destDatabase: tempDb });
  } finally {
    // Ditutup dulu supaya semua isi benar-benar tertulis ke file sebelum di-upload.
    await tempDb.closeAsync();
  }

  try {
    // 2. Upload file sementara ke Drive.
    // databasePath = path biasa ("/data/..."); expo-file-system butuh bentuk URI ("file:///data/...").
    const localFile = new File(`file://${tempDb.databasePath}`);
    const uploaded = await uploadFile(localFile, backupFileName(new Date()));

    // 3. Simpan hanya MAX_BACKUPS terbaru. Dikerjakan SETELAH upload berhasil,
    //    jadi kalau upload gagal, backup lama tetap aman.
    const all = await listBackups();
    for (const old of backupsToDelete(all)) {
      await deleteFile(old.id);
    }
    // Catat waktunya, dipakai auto backup untuk menghitung kapan backup berikutnya.
    // Berlaku juga untuk "Back up now", jadi backup manual ikut "mereset" jadwal otomatis.
    await setSetting(db, "last_backup_at", new Date().toISOString());
    return uploaded;
  } finally {
    // 4. Hapus file sementara dari HP.
    await deleteDatabaseAsync(TEMP_DB_NAME).catch(() => undefined);
  }
}

// Ganti SEMUA data di HP dengan isi `backup` (Tahap 12c), lalu muat ulang aplikasi.
// Kalau ada yang gagal SEBELUM langkah 3, data di HP tidak tersentuh sama sekali.
export async function restoreBackup(db: SQLiteDatabase, backup: DriveFile): Promise<void> {
  try {
    // 1. Download backup ke file sementara di folder database.
    //    defaultDatabaseDirectory = path biasa; expo-file-system butuh bentuk URI ("file://...").
    await downloadFile(backup.id, new File(`file://${defaultDatabaseDirectory}/${RESTORE_DB_NAME}`));

    const restoreDb = await openDatabaseAsync(RESTORE_DB_NAME);
    try {
      // 2. Periksa dulu: benar database Dompetku? versinya tidak lebih baru dari aplikasi ini?
      const version = await restoreDb.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
      const wallets = await restoreDb.getFirstAsync<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'wallets'",
      );
      const problem = checkRestorable(version?.user_version ?? 0, wallets !== null, LATEST_DB_VERSION);
      if (problem) throw new Error(problem);

      // 3. Timpa database aktif dengan isi backup. Arahnya kebalikan dari createBackup():
      //    sumber = file backup, tujuan = database yang sedang dipakai aplikasi.
      await backupDatabaseAsync({ sourceDatabase: restoreDb, destDatabase: db });
    } finally {
      await restoreDb.closeAsync();
    }
  } finally {
    await deleteDatabaseAsync(RESTORE_DB_NAME).catch(() => undefined);
  }

  // 4. Muat ulang aplikasi (seperti menutup & membuka lagi). Semua Context membaca ulang data,
  //    dan SQLiteProvider menjalankan migrasi kalau backup-nya dari versi aplikasi yang lebih lama.
  await reloadAppAsync("Backup restored");
}

// Export (setelah 12c): download backup ke HP lalu buka menu share Android, supaya file .db bisa
// disimpan ke Files / dikirim ke laptop dan dibuka dengan DB Browser for SQLite.
// Data di HP tidak disentuh sama sekali.
export async function exportBackup(backup: DriveFile): Promise<void> {
  // Disimpan di folder cache dengan nama aslinya (mis. "dompetku-2026-11-29-1530.db"),
  // supaya nama itu yang terlihat di aplikasi tujuan. File cache boleh dihapus Android kapan saja,
  // dan export berikutnya dengan nama sama akan menimpanya.
  const file = new File(Paths.cache, backup.name);
  await downloadFile(backup.id, file);
  // "application/octet-stream" = "file biner apa saja". Lebih banyak aplikasi tujuan yang mau
  // menerimanya dibanding tipe khusus "application/x-sqlite3".
  await shareAsync(file.uri, { mimeType: "application/octet-stream", dialogTitle: "Export backup" });
}

// --- Auto backup ---

export type AutoBackupSettings = {
  frequency: AutoBackupFrequency;
  // null = belum pernah backup (sejak fitur ini ada).
  lastBackupAt: Date | null;
};

export async function getAutoBackupSettings(db: SQLiteDatabase): Promise<AutoBackupSettings> {
  const frequency = parseAutoBackupFrequency(await getSetting(db, "auto_backup"));
  const last = await getSetting(db, "last_backup_at");
  return { frequency, lastBackupAt: last ? new Date(last) : null };
}

export async function setAutoBackupFrequency(
  db: SQLiteDatabase,
  frequency: AutoBackupFrequency,
): Promise<void> {
  await setSetting(db, "auto_backup", frequency);
}

// Dipanggil sekali setiap aplikasi dibuka (src/components/AutoBackup.tsx).
// Backup hanya kalau: auto backup tidak "off", sudah waktunya, DAN sudah login Google.
// Mengembalikan true kalau backup benar-benar dibuat.
export async function runAutoBackupIfDue(db: SQLiteDatabase): Promise<boolean> {
  const { frequency, lastBackupAt } = await getAutoBackupSettings(db);
  if (!isBackupDue(frequency, lastBackupAt, new Date())) return false;

  // Login "diam-diam": tidak pernah menampilkan layar pilih akun.
  // Belum login = lewati saja; pengguna bisa login di halaman Backup kapan pun.
  const account = await getSignedInAccount();
  if (!account) return false;

  await createBackup(db);
  return true;
}
