import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
  type User,
} from "@react-native-google-signin/google-signin";

// Login Google untuk backup ke Google Drive (Tahap 12).
// Semua pemanggilan library Google Sign-In dikumpulkan di file ini, supaya halaman cukup memanggil
// fungsi sederhana (signIn, signOut, getAccessToken) tanpa tahu detail library-nya.
// Mirip "service" di .NET yang membungkus SDK pihak ketiga.

// Izin (scope) yang diminta: HANYA folder tersembunyi khusus aplikasi di Drive ("appDataFolder").
// Aplikasi tidak bisa melihat file Drive lain milikmu, dan file backup tidak muncul di daftar Drive biasa.
const DRIVE_APPDATA_SCOPE = "https://www.googleapis.com/auth/drive.appdata";

// Web client ID dari Google Cloud Console. Dibaca dari file .env.local (tidak ikut di-commit).
// Awalan EXPO_PUBLIC_ = variabel ini boleh dibaca kode aplikasi (mirip VITE_ / REACT_APP_ di web).
// Client ID bukan rahasia (password), tapi tetap lebih rapi tidak ditulis langsung di kode.
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

export type GoogleAccount = {
  email: string;
  name: string | null;
};

let isConfigured = false;

// configure() wajib dipanggil sekali sebelum fungsi lain. Dipanggil otomatis oleh fungsi di bawah.
function ensureConfigured(): void {
  if (isConfigured) return;
  if (!webClientId) {
    throw new Error("EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is not set in .env.local");
  }
  GoogleSignin.configure({ webClientId, scopes: [DRIVE_APPDATA_SCOPE] });
  isConfigured = true;
}

function toAccount(user: User): GoogleAccount {
  return { email: user.user.email, name: user.user.name };
}

// Akun yang sudah login sebelumnya, tanpa menampilkan layar login (dipakai saat halaman dibuka).
// null = belum pernah login (atau sudah sign out).
export async function getSignedInAccount(): Promise<GoogleAccount | null> {
  ensureConfigured();
  if (!GoogleSignin.hasPreviousSignIn()) return null;
  const response = await GoogleSignin.signInSilently();
  // type "noSavedCredentialFound" = tidak ada akun tersimpan.
  return response.type === "success" ? toAccount(response.data) : null;
}

// Tampilkan layar pilih akun Google. null = pengguna membatalkan.
export async function signIn(): Promise<GoogleAccount | null> {
  ensureConfigured();
  await GoogleSignin.hasPlayServices();
  const response = await GoogleSignin.signIn();
  return isSuccessResponse(response) ? toAccount(response.data) : null;
}

export async function signOut(): Promise<void> {
  ensureConfigured();
  await GoogleSignin.signOut();
}

// Access token untuk memanggil Google Drive API (header "Authorization: Bearer <token>").
// Token berlaku sekitar 1 jam; library memperbaruinya sendiri setiap kali fungsi ini dipanggil.
// Dipakai oleh src/lib/driveApi.ts.
export async function getAccessToken(): Promise<string> {
  ensureConfigured();
  const { accessToken } = await GoogleSignin.getTokens();
  return accessToken;
}

// Dipanggil kalau Drive menjawab 401 (token ditolak): buang token lama dari cache, minta yang baru.
export async function refreshAccessToken(): Promise<string> {
  ensureConfigured();
  const oldToken = await getAccessToken();
  await GoogleSignin.clearCachedAccessToken(oldToken);
  return getAccessToken();
}

// Ubah error library jadi pesan yang bisa ditampilkan ke pengguna.
export function describeSignInError(error: unknown): string {
  if (isErrorWithCode(error)) {
    switch (error.code) {
      case statusCodes.IN_PROGRESS:
        return "Sign-in is already in progress.";
      case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
        return "Google Play services is not available or needs an update.";
      default:
        // Kode "10" (DEVELOPER_ERROR) biasanya berarti package name / SHA-1 di Google Cloud Console
        // tidak cocok dengan APK yang sedang terpasang.
        return `Sign-in failed (code ${error.code}). ${error.message}`;
    }
  }
  return error instanceof Error ? error.message : String(error);
}
