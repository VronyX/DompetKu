import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { makeStyles } from "@/theme";

type ScreenProps = {
  children: ReactNode;
  // Style tambahan untuk isi (mis. padding bawah lebih besar).
  contentStyle?: StyleProp<ViewStyle>;
  // Bagian yang DIAM di bawah layar (tidak ikut di-scroll), mis. tombol Save/Cancel/Delete.
  footer?: ReactNode;
};

// Jarak antara textbox yang sedang diketik dan tepi atas keyboard.
const KEYBOARD_GAP = 24;

// Kerangka halaman form/daftar yang bisa di-scroll: latar abu-abu + padding.
// Hampir semua halaman form memakai pola ScrollView yang sama, jadi dijadikan satu komponen.
// keyboardShouldPersistTaps="handled": tombol tetap bisa ditekan walau keyboard sedang terbuka.
//
// KeyboardAwareScrollView (dari react-native-keyboard-controller) = ScrollView biasa + satu
// kemampuan: saat keyboard muncul, isi halaman otomatis di-scroll supaya textbox yang sedang
// fokus terlihat di atas keyboard. ScrollView bawaan tidak bisa, karena Android sekarang
// "edge-to-edge" (layar tidak lagi mengecil saat keyboard muncul).
//
// Kalau ada `footer`: layoutnya jadi kolom [area scroll (flex: 1)] + [footer]. Area scroll
// mengambil sisa tinggi layar, footer selalu terlihat di bawah (mirip `position: sticky;
// bottom: 0` di CSS). insets.bottom = tinggi tombol navigasi Android, supaya footer tidak
// tertutup tombol back/home (karena edge-to-edge, aplikasi menggambar sampai ke bawahnya).
export function Screen({ children, contentStyle, footer }: ScreenProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <KeyboardAwareScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, footer != null && styles.contentWithFooter, contentStyle]}
        keyboardShouldPersistTaps="handled"
        bottomOffset={KEYBOARD_GAP}
      >
        {children}
      </KeyboardAwareScrollView>
      {footer != null && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>{footer}</View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: 48,
  },
  // Footer sudah memberi jarak sendiri, jadi ruang kosong di akhir scroll cukup sedikit.
  contentWithFooter: {
    paddingBottom: spacing.xl,
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
}));
