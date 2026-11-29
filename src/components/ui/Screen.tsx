import type { ReactNode } from "react";
import { ScrollView, type StyleProp, type ViewStyle } from "react-native";

import { makeStyles } from "@/theme";

type ScreenProps = {
  children: ReactNode;
  // Style tambahan untuk isi (mis. padding bawah lebih besar).
  contentStyle?: StyleProp<ViewStyle>;
};

// Kerangka halaman form/daftar yang bisa di-scroll: latar abu-abu + padding.
// Hampir semua halaman form memakai pola ScrollView yang sama, jadi dijadikan satu komponen.
// keyboardShouldPersistTaps="handled": tombol tetap bisa ditekan walau keyboard sedang terbuka.
export function Screen({ children, contentStyle }: ScreenProps) {
  const styles = useStyles();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, contentStyle]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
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
