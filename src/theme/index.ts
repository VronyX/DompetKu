import { useMemo } from "react";
import {
  StyleSheet,
  useColorScheme,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import { darkColors, lightColors, type ThemeColors } from "@/theme/colors";

// Ukuran yang dipakai berulang. Angka-angkanya diambil dari style yang sudah ada,
// jadi tampilan tidak berubah; hanya sekarang punya nama.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 10, // input
  md: 12, // kartu, tombol
  lg: 16, // kartu besar (ringkasan saldo)
  pill: 999, // chip & tombol bulat (999 = pasti bulat penuh)
};

export const fontSize = {
  xs: 13, // hint, error, keterangan kecil
  sm: 14, // label, teks chip
  md: 15, // teks biasa
  lg: 16, // input, tombol, judul kartu
  xl: 18, // nominal di form
  xxl: 22,
  display: 28, // angka besar (total saldo)
};

export type Theme = {
  dark: boolean;
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  fontSize: typeof fontSize;
};

// Dibuat sekali di luar komponen, supaya objeknya selalu sama (penting untuk useMemo di bawah).
const lightTheme: Theme = { dark: false, colors: lightColors, spacing, radius, fontSize };
const darkTheme: Theme = { dark: true, colors: darkColors, spacing, radius, fontSize };

// Hook untuk mengambil tema yang sedang aktif (UI-5): mengikuti mode terang/gelap HP.
// useColorScheme() dari React Native mengembalikan "light" / "dark" (atau null kalau tidak
// diketahui -> anggap terang). Saat mode HP diganti, hook ini memicu render ulang, jadi semua
// komponen yang memakai useTheme / makeStyles langsung ikut berganti warna.
// Ini bekerja karena app.json berisi "userInterfaceStyle": "automatic".
export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === "dark" ? darkTheme : lightTheme;
}

// Tipe "kumpulan style bernama", sama seperti yang diterima StyleSheet.create.
type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

// Pembungkus StyleSheet.create yang bisa membaca tema.
// StyleSheet.create biasa dijalankan SEKALI saat file dimuat, jadi tidak bisa tahu tema
// (terang/gelap) yang bisa berubah saat aplikasi berjalan. makeStyles mengubahnya jadi hook:
//
//   const useStyles = makeStyles(({ colors }) => ({ card: { backgroundColor: colors.surface } }));
//   function MyCard() { const styles = useStyles(); ... }
//
// useMemo: style baru dibuat ulang hanya kalau tema berubah, bukan di setiap render.
export function makeStyles<T extends NamedStyles<T>>(factory: (theme: Theme) => T) {
  return function useStyles(): T {
    const theme = useTheme();
    return useMemo(() => StyleSheet.create(factory(theme)), [theme]);
  };
}
