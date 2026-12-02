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

// UI2: tema "gelap minimalis". Kartu dibedakan dari TINGKAT TERANG latarnya, bukan dari garis
// border. Satu warna aksen: biru dusty (tenang, terkesan "bank"). Pemasukan tetap hijau sendiri.
// Warna sengaja tidak terlalu jenuh (supaya tidak "ngejreng"), tapi juga tidak pucat.
export const lightColors: ThemeColors = {
  background: "#F4F5F7",
  surface: "#FFFFFF",
  surfaceMuted: "#EBEDF0",
  surfaceRaised: "#F4F5F7",
  border: "#E3E6EA",
  borderStrong: "#CFD4DA",
  divider: "#EEF0F3",
  overlay: "rgba(15, 17, 20, 0.45)",

  text: "#15181D",
  textSecondary: "#3C424B",
  textMuted: "#646B76",
  textSubtle: "#9AA0A9",

  // Biru tua: di latar putih tetap terbaca sebagai teks (kontras > 4.5:1), teks di atasnya putih.
  primary: "#2F6FCC",
  primarySoft: "#D6E4F8",
  onPrimary: "#FFFFFF",
  primaryTint: "rgba(47, 111, 204, 0.10)",

  danger: "#CF4A46",
  success: "#2E8A5E",
  successSoft: "#EAF6EF",
  successBorder: "#BFE2CF",
  successStrong: "#1D5E3F",
  warning: "#B07A1A",

  expense: "#CF4A46",
  income: "#2E8A5E",
  transfer: "#6A6FC0",

  chart: ["#3F79CF", "#D4703C", "#2E9C85", "#C2921F", "#CC5F8F"],
  chartOther: "#9AA0A9",

  category: {
    blue: "#3F79CF",
    orange: "#D4703C",
    teal: "#2E9C85",
    yellow: "#C2921F",
    pink: "#CC5F8F",
    purple: "#7E62D0",
    red: "#CF4A46",
    green: "#3E9C52",
    gray: "#8A909B",
    indigo: "#5C66CF",
    cyan: "#2B8DAA",
    lime: "#6E9B2A",
    brown: "#9C6A42",
  },
};

// Versi gelap. Dipakai otomatis saat HP dalam mode gelap (lihat useTheme, UI-5).
// Latar hampir hitam dengan sedikit nuansa biru (serasi dengan aksen), bukan hitam pekat #000.
// Teks putih agak redup (bukan #FFF): kontrasnya tetap cukup, tapi mata tidak cepat lelah.
export const darkColors: ThemeColors = {
  background: "#0F1114",
  surface: "#171A1F",
  surfaceMuted: "#22262D",
  surfaceRaised: "#1E2228",
  border: "#23272E",
  borderStrong: "#30353D",
  divider: "#1D2026",
  overlay: "rgba(0, 0, 0, 0.65)",

  text: "#E8EAED",
  textSecondary: "#B9BEC7",
  textMuted: "#8E949F",
  textSubtle: "#636975",

  // Biru dusty. Teks di atas tombol biru dibuat gelap (putih kurang kontras di warna terang).
  primary: "#75A3EC",
  primarySoft: "#1B2A42",
  onPrimary: "#0B1526",
  primaryTint: "rgba(117, 163, 236, 0.14)",

  danger: "#E57373",
  success: "#6CC79A",
  successSoft: "#14241C",
  successBorder: "#24402F",
  successStrong: "#B5E3CB",
  warning: "#DDB75C",

  expense: "#E57373",
  income: "#6CC79A",
  transfer: "#A3A9E0",

  chart: ["#6FA0EE", "#E0905F", "#4FC0A8", "#DDB75C", "#DE86AC"],
  chartOther: "#636975",

  category: {
    blue: "#6FA0EE",
    orange: "#E0905F",
    teal: "#4FC0A8",
    yellow: "#DDB75C",
    pink: "#DE86AC",
    purple: "#A894E6",
    red: "#E57373",
    green: "#78C48A",
    gray: "#858B96",
    indigo: "#8C95E6",
    cyan: "#5BB8D0",
    lime: "#A5C766",
    brown: "#C2916A",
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
