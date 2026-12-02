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

  // --- Identitas logo ---
  // Tiga warna gradasi logo (navy -> teal -> hijau), dipakai BrandGradient untuk aksen kecil
  // (garis di hero, tombol +). Tipe tuple [a, b, c] = harus tepat tiga warna.
  brandGradient: [string, string, string];
};

// UI2: tema "gelap minimalis". Kartu dibedakan dari TINGKAT TERANG latarnya, bukan dari garis
// border. Palet mengikuti logo (assets/logo/logo.svg): aksen = biru logo, pemasukan = hijau
// panah logo, teal logo untuk grafik/kategori, latar bernuansa navy.
// Warna sengaja tidak terlalu jenuh (supaya tidak "ngejreng"), tapi juga tidak pucat.
export const lightColors: ThemeColors = {
  // Latar sedikit kebiruan (bukan abu netral) supaya serasi dengan navy di logo.
  background: "#F3F5F8",
  surface: "#FFFFFF",
  surfaceMuted: "#EAEDF2",
  surfaceRaised: "#F3F5F8",
  border: "#E1E5EB",
  borderStrong: "#CCD3DC",
  divider: "#EDF0F4",
  overlay: "rgba(14, 18, 25, 0.45)",

  text: "#141820",
  textSecondary: "#3A414C",
  textMuted: "#626A76",
  textSubtle: "#98A0AA",

  // Biru dari logo (#1C63B0). Di latar putih kontrasnya > 4.5:1, teks di atasnya putih.
  primary: "#1C63B0",
  primarySoft: "#D5E3F4",
  onPrimary: "#FFFFFF",
  primaryTint: "rgba(28, 99, 176, 0.10)",

  // Hijau panah logo (#46C95A), digelapkan supaya angka tetap terbaca di latar putih.
  danger: "#CF4A46",
  success: "#26814A",
  successSoft: "#E9F6EC",
  successBorder: "#BEE3C6",
  successStrong: "#1C5E32",
  warning: "#B07A1A",

  expense: "#CF4A46",
  income: "#26814A",
  transfer: "#6A6FC0",

  // Urutan slot tetap (biru, oranye, teal, kuning, pink); biru & teal diambil dari logo.
  chart: ["#2F72C4", "#D4703C", "#14998F", "#C2921F", "#CC5F8F"],
  chartOther: "#98A0AA",

  category: {
    blue: "#2F72C4",
    orange: "#D4703C",
    teal: "#14998F",
    yellow: "#C2921F",
    pink: "#CC5F8F",
    purple: "#7E62D0",
    red: "#CF4A46",
    green: "#2F9A4C",
    gray: "#8A909B",
    indigo: "#4F5CC4",
    cyan: "#158DA6",
    lime: "#6E9B2A",
    brown: "#9C6A42",
  },

  // Warna asli logo (assets/logo/logo.svg).
  brandGradient: ["#1D4E9E", "#1497B0", "#46C95A"],
};

// Versi gelap. Dipakai otomatis saat HP dalam mode gelap (lihat useTheme, UI-5).
// Bukan hitam pekat #000.
// Teks putih agak redup (bukan #FFF): kontrasnya tetap cukup, tapi mata tidak cepat lelah.
export const darkColors: ThemeColors = {
  // Latar hampir hitam dengan nuansa navy (dari logo), bukan abu netral.
  background: "#0E1219",
  surface: "#161B24",
  surfaceMuted: "#212834",
  surfaceRaised: "#1C222C",
  border: "#222A35",
  borderStrong: "#2F3846",
  divider: "#1A2029",
  overlay: "rgba(0, 0, 0, 0.65)",

  text: "#E7EAEF",
  textSecondary: "#B7BEC9",
  textMuted: "#8C94A1",
  textSubtle: "#616977",

  // Biru logo yang diterangkan supaya terbaca di latar gelap. Teks di atas tombol dibuat navy gelap.
  primary: "#6FA6E6",
  primarySoft: "#172A44",
  onPrimary: "#0A1628",
  primaryTint: "rgba(111, 166, 230, 0.14)",

  // Hijau panah logo, sedikit diredam.
  danger: "#E57373",
  success: "#6CCB7E",
  successSoft: "#13261A",
  successBorder: "#23432C",
  successStrong: "#B6E6C0",
  warning: "#DDB75C",

  expense: "#E57373",
  income: "#6CCB7E",
  transfer: "#A3A9E0",

  chart: ["#6AA2E8", "#E0905F", "#45C2B2", "#DDB75C", "#DE86AC"],
  chartOther: "#616977",

  category: {
    blue: "#6AA2E8",
    orange: "#E0905F",
    teal: "#45C2B2",
    yellow: "#DDB75C",
    pink: "#DE86AC",
    purple: "#A894E6",
    red: "#E57373",
    green: "#6CCB7E",
    gray: "#858B96",
    indigo: "#8C95E6",
    cyan: "#4FB6CF",
    lime: "#A5C766",
    brown: "#C2916A",
  },

  // Versi lebih terang: navy asli logo akan tenggelam di latar gelap.
  brandGradient: ["#4F86D9", "#2BB5A8", "#5CCB6E"],
};

// Membuat warna hex jadi transparan, mis. withAlpha("#FF8A4C", 0.16) -> "#FF8A4C29".
// Dipakai untuk latar lembut ikon kategori (ikon berwarna di atas lingkaran tipis warnanya).
export function withAlpha(hex: string, alpha: number): string {
  const value = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `${hex.slice(0, 7)}${value}`;
}
