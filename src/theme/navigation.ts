import { DarkTheme, DefaultTheme, type Theme as NavigationTheme } from "expo-router";

import type { Theme } from "@/theme";

// Tema untuk bagian yang digambar oleh NAVIGASI, bukan oleh komponen kita sendiri:
// header di atas halaman (Stack & Tabs), latar modal, dan tab bar (UI-5).
// Navigasi punya format temanya sendiri (6 warna), jadi warna tema kita "diterjemahkan" ke sana.
// Mulai dari DefaultTheme / DarkTheme bawaan supaya bagian lain (mis. font) tetap terisi.
export function toNavigationTheme({ dark, colors }: Theme): NavigationTheme {
  const base = dark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    dark,
    colors: {
      ...base.colors,
      primary: colors.primary, // tombol kembali, tab aktif
      background: colors.background, // latar setiap halaman
      card: colors.surface, // latar header & tab bar
      text: colors.text, // judul header
      border: colors.border, // garis bawah header, garis atas tab bar
      notification: colors.danger, // badge (belum dipakai)
    },
  };
}
