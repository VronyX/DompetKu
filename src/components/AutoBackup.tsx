import { useSQLiteContext } from "expo-sqlite";
import { useEffect } from "react";

import { runAutoBackupIfDue } from "@/lib/backup";

// Komponen "tak terlihat" (tidak menampilkan apa-apa) yang menjalankan backup otomatis
// sekali saat aplikasi dibuka. Mirip IHostedService di .NET yang jalan saat aplikasi start.
//
// Kenapa saat dibuka, bukan di background? Tugas background di Android (WorkManager) butuh
// modul native baru dan jadwalnya bisa ditunda/dilewati oleh penghemat baterai. Aplikasi ini
// dibuka hampir setiap hari, jadi cek saat dibuka sudah cukup.
export function AutoBackup() {
  const db = useSQLiteContext();

  useEffect(() => {
    // "Fire and forget": tidak ditunggu dan tidak menghalangi tampilan.
    // Kalau gagal (offline, token kedaluwarsa), cukup dicatat; dicoba lagi saat aplikasi dibuka berikutnya,
    // karena last_backup_at hanya diperbarui setelah backup berhasil.
    runAutoBackupIfDue(db).catch((err: unknown) => {
      console.warn("Auto backup failed", err);
    });
  }, [db]);

  return null;
}
