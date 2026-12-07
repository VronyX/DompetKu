// Aturan kunci aplikasi (S-1). Fungsi "murni" (tanpa database/UI), jadi mudah diuji dengan Jest.

// Lama aplikasi boleh ditinggal (di background) tanpa perlu buka kunci lagi.
// Berguna saat pindah sebentar ke aplikasi lain (mis. salin nomor rekening, lalu kembali).
export const RELOCK_GRACE_MS = 60 * 1000;

// Perlu dikunci lagi? `backgroundAt` = waktu (ms) aplikasi masuk background, null = tidak pernah.
// Contoh: ditinggal 30 detik -> false; ditinggal 2 menit -> true.
export function shouldRelock(
  backgroundAt: number | null,
  now: number,
  graceMs: number = RELOCK_GRACE_MS,
): boolean {
  if (backgroundAt === null) return false;
  return now - backgroundAt >= graceMs;
}

// Error dari authenticateAsync yang artinya "HP ini sudah tidak punya kunci layar sama sekali"
// (mis. sidik jari & PIN dihapus dari Settings HP). Kalau tetap dikunci, pengguna tidak akan
// pernah bisa masuk lagi. Jadi untuk error ini aplikasi dibuka saja.
// Error lain (batal, salah sidik jari, terlalu banyak percobaan) tetap terkunci.
const NO_SCREEN_LOCK_ERRORS = ["not_enrolled", "passcode_not_set", "not_available"];

export function isScreenLockMissing(error: string): boolean {
  return NO_SCREEN_LOCK_ERRORS.includes(error);
}
