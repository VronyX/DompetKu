import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { makeStyles } from "@/theme";

type ScreenProps = {
  children: ReactNode;
  // Style tambahan untuk isi (mis. padding bawah lebih besar).
  contentStyle?: StyleProp<ViewStyle>;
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
export function Screen({ children, contentStyle }: ScreenProps) {
  const styles = useStyles();
  return (
    <KeyboardAwareScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, contentStyle]}
      keyboardShouldPersistTaps="handled"
      bottomOffset={KEYBOARD_GAP}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: 48,
  },
}));
