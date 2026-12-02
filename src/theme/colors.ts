// Warna aplikasi, diberi nama berdasarkan FUNGSINYA (semantic), bukan warnanya.
// Contoh: komponen memakai `colors.textMuted`, bukan "#6B7280". Kalau nanti warnanya diganti,
// cukup ubah di file ini, semua halaman ikut berubah. Mirip CSS variables / design tokens di web.
//
// Ada dua set: terang (light) dan gelap (dark). Keduanya WAJIB punya kunci yang sama
// (dijaga oleh tipe ThemeColors), jadi tidak mungkin ada warna yang lupa dibuat versi gelapnya.
import type { CategoryColor } from "@/types/category";

export type ThemeColors = {
  // --- Latar & permukaan ---
  background: string; // latar halaman
  surface: string; // latar kartu, input
  surfaceMuted: string; // latar abu-abu lembut (segment, jalur progress bar)
  surfaceRaised: string; // permukaan "di atas" kartu (input di dalam kartu, menu FAB)
  border: string; // garis kartu & pemisah
  borderStrong: string; // garis input & chip
  divider: string; // garis pemisah halus di dalam kartu
  overlay: string; // latar gelap transparan di belakang menu FAB (UI-2)

  // --- Teks ---
  text: string; // teks utama (judul, angka)
  textSecondary: string; // label form, teks chip
  textMuted: string; // keterangan, hint
  textSubtle: string; // placeholder, teks paling samar

  // --- Warna utama (tombol, chip terpilih) ---
  primary: string;
  primarySoft: string; // teks lembut di atas latar primary
  onPrimary: string; // teks/ikon di atas latar primary
  primaryTint: string; // latar transparan bernuansa primary (chip terpilih, highlight)

  // --- Status ---
  danger: string;
  success: string;
  successSoft: string; // latar kartu hijau lembut
  successBorder: string;
  successStrong: string; // teks di atas successSoft
  warning: string;

  // --- Jenis transaksi ---
  expense: string;
  income: string;
  transfer: string;

  // --- Grafik (UI-3) ---
  // Urutan warna TETAP (slot 1 dulu, lalu 2, dst.), dipilih & divalidasi supaya tetap bisa
  // dibedakan oleh orang buta warna. Jangan diacak/diulang; kategori ke-6 dst. masuk "Others".
  chart: string[];
  chartOther: string; // abu-abu untuk "Others"

  // --- Kategori (UI-4) ---
  // Kunci dari kolom categories.color -> warna. Record<CategoryColor, string> memaksa SEMUA
  // kunci punya warna (kalau ada kunci baru di types/category.ts, TypeScript langsung protes).
  // 5 warna pertama sama dengan palet grafik, sisanya tambahan.
  category: Record<CategoryColor, string>;
};

// UI2-1: tema baru "gelap minimalis". Kartu dibedakan dari TINGKAT TERANG latarnya, bukan
// dari garis border. Satu warna aksen: hijau sage (identik dengan uang, kalem di mata).
// Semua warna sengaja dibuat TIDAK terlalu jenuh (desaturated) supaya tidak "ngejreng".
export const lightColors: ThemeColors = {
  background: "#F4F5F6",
  surface: "#FFFFFF",
  surfaceMuted: "#EBEDEF",
  surfaceRaised: "#F4F5F6",
  border: "#E4E6E9",
  borderStrong: "#D0D4D9",
  divider: "#EFF0F2",
  overlay: "rgba(16, 18, 21, 0.45)",

  text: "#16181C",
  textSecondary: "#3D424A",
  textMuted: "#666C76",
  textSubtle: "#9A9FA8",

  // Hijau sage tua: di latar putih tetap terbaca sebagai teks (kontras > 4.5:1).
  primary: "#2F7D5E",
  primarySoft: "#D3E8DE",
  onPrimary: "#FFFFFF",
  primaryTint: "rgba(47, 125, 94, 0.10)",

  danger: "#C25450",
  success: "#2F7D5E",
  successSoft: "#EDF5F1",
  successBorder: "#C4DED2",
  successStrong: "#1F5641",
  warning: "#A67A28",

  expense: "#C25450",
  income: "#2F7D5E",
  transfer: "#3F6FA8",

  chart: ["#4F7FBF", "#C9774A", "#3E9A88", "#B8902E", "#C26A8E"],
  chartOther: "#9A9FA8",

  category: {
    blue: "#4F7FBF",
    orange: "#C9774A",
    teal: "#3E9A88",
    yellow: "#B8902E",
    pink: "#C26A8E",
    purple: "#8370C2",
    red: "#C25450",
    green: "#4E9A55",
    gray: "#8A909B",
    indigo: "#6A72C2",
    cyan: "#3D8FA6",
    lime: "#7A9A3A",
    brown: "#9A6E4A",
  },
};

// Versi gelap. Dipakai otomatis saat HP dalam mode gelap (lihat useTheme, UI-5).
// Latar hampir hitam (bukan hitam pekat #000), teks putih agak redup (bukan #FFF):
// kontrasnya tetap cukup, tapi mata tidak cepat lelah.
export const darkColors: ThemeColors = {
  background: "#0F1012",
  surface: "#17181B",
  surfaceMuted: "#212328",
  surfaceRaised: "#1E2024",
  border: "#222429",
  borderStrong: "#2E3137",
  divider: "#1D1F23",
  overlay: "rgba(0, 0, 0, 0.65)",

  text: "#E4E5E8",
  textSecondary: "#B6BAC2",
  textMuted: "#8D929C",
  textSubtle: "#62666F",

  // Sage kalem. Teks di atas tombol sage dibuat gelap (putih kurang kontras di warna terang).
  primary: "#7DB89C",
  primarySoft: "#1C3329",
  onPrimary: "#0E1A15",
  primaryTint: "rgba(125, 184, 156, 0.12)",

  danger: "#D98080",
  success: "#7DB89C",
  successSoft: "#16211C",
  successBorder: "#27392F",
  successStrong: "#B7D9C8",
  warning: "#CFAE6E",

  expense: "#D98080",
  income: "#7DB89C",
  transfer: "#86A6CF",

  chart: ["#7F9FCB", "#C98F6B", "#68AE9F", "#C4A96A", "#C48BA4"],
  chartOther: "#62666F",

  category: {
    blue: "#7F9FCB",
    orange: "#C98F6B",
    teal: "#68AE9F",
    yellow: "#C4A96A",
    pink: "#C48BA4",
    purple: "#9E93C9",
    red: "#D98080",
    green: "#83B583",
    gray: "#80858F",
    indigo: "#8D93C9",
    cyan: "#6EA9B9",
    lime: "#A0B86E",
    brown: "#AD8B6C",
  },
};

// Membuat warna hex jadi transparan, mis. withAlpha("#FF8A4C", 0.16) -> "#FF8A4C29".
// Dipakai untuk latar lembut ikon kategori (ikon berwarna di atas lingkaran tipis warnanya).
export function withAlpha(hex: string, alpha: number): string {
  const value = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `${hex.slice(0, 7)}${value}`;
}
