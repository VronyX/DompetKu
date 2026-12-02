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
      // UI2-3: header & tab bar SEWARNA dengan latar halaman -> tidak ada "pita" warna lain
      // di atas & bawah layar, jadi isi halaman terasa lebih lapang.
      card: colors.background, // latar header & tab bar
      text: colors.text, // judul header
      border: colors.divider, // garis atas tab bar (sangat halus)
      notification: colors.danger, // badge (belum dipakai)
    },
  };
}
