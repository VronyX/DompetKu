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

export const lightColors: ThemeColors = {
  background: "#F3F4F6",
  surface: "#FFFFFF",
  surfaceMuted: "#E5E7EB",
  border: "#E5E7EB",
  borderStrong: "#D1D5DB",
  divider: "#F3F4F6",
  overlay: "rgba(17, 24, 39, 0.45)",

  text: "#111827",
  textSecondary: "#374151",
  textMuted: "#6B7280",
  textSubtle: "#9CA3AF",

  primary: "#208AEF",
  primarySoft: "#DBEAFE",
  onPrimary: "#FFFFFF",

  danger: "#DC2626",
  success: "#059669",
  successSoft: "#ECFDF5",
  successBorder: "#A7F3D0",
  successStrong: "#065F46",
  warning: "#D97706",

  expense: "#DC2626",
  income: "#16A34A",
  transfer: "#208AEF",

  chart: ["#257DE0", "#F47230", "#00B894", "#F2A600", "#EE7FAC"],
  chartOther: "#9CA3AF",

  category: {
    blue: "#257DE0",
    orange: "#F47230",
    teal: "#00B894",
    yellow: "#F2A600",
    pink: "#EE7FAC",
    purple: "#8B5CF6",
    red: "#E5484D",
    green: "#16A34A",
    gray: "#9CA3AF",
    indigo: "#6366F1",
    cyan: "#0891B2",
    lime: "#65A30D",
    brown: "#A0663A",
  },
};

// Versi gelap. Dipakai otomatis saat HP dalam mode gelap (lihat useTheme, UI-5).
export const darkColors: ThemeColors = {
  background: "#0B0F17",
  surface: "#161B26",
  surfaceMuted: "#232A38",
  border: "#232A38",
  borderStrong: "#323B4C",
  divider: "#1E2430",
  overlay: "rgba(0, 0, 0, 0.6)",

  text: "#F3F4F6",
  textSecondary: "#D1D5DB",
  textMuted: "#9CA3AF",
  textSubtle: "#6B7280",

  primary: "#3B9BF5",
  primarySoft: "#BFDBFE",
  onPrimary: "#FFFFFF",

  danger: "#F87171",
  success: "#34D399",
  successSoft: "#0F2A22",
  successBorder: "#1F5140",
  successStrong: "#A7F3D0",
  warning: "#FBBF24",

  expense: "#F87171",
  income: "#4ADE80",
  transfer: "#3B9BF5",

  chart: ["#338CED", "#E76624", "#00A888", "#D28E05", "#E24D8B"],
  chartOther: "#6B7280",

  category: {
    blue: "#338CED",
    orange: "#E76624",
    teal: "#00A888",
    yellow: "#D28E05",
    pink: "#E24D8B",
    purple: "#A78BFA",
    red: "#F87171",
    green: "#4ADE80",
    gray: "#6B7280",
    indigo: "#818CF8",
    cyan: "#22B8CF",
    lime: "#7CB518",
    brown: "#B9814F",
  },
};
