import { File } from "expo-file-system";
import {
  backupDatabaseAsync,
  deleteDatabaseAsync,
  openDatabaseAsync,
  type SQLiteDatabase,
} from "expo-sqlite";

import { backupFileName, backupsToDelete } from "@/lib/backupFiles";
import { deleteFile, listFiles, uploadFile, type DriveFile } from "@/lib/driveApi";

// Backup database ke Google Drive (Tahap 12b).
// Yang di-backup = salinan utuh file database (semua tabel + versi migrasi / user_version).

// Nama file salinan sementara di HP (di folder database yang sama dengan dompetku.db).
const TEMP_DB_NAME = "backup-upload.db";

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
    return uploaded;
  } finally {
    // 4. Hapus file sementara dari HP.
    await deleteDatabaseAsync(TEMP_DB_NAME).catch(() => undefined);
  }
}
