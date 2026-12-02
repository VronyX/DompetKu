import type { ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";

import { makeStyles, useTheme } from "@/theme";

type CardProps = {
  children: ReactNode;
  // Ada onPress -> kartu bisa ditekan (Pressable). Tidak ada -> View biasa.
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

// Kotak permukaan untuk semua kartu di aplikasi.
// UI2-2: tanpa garis border. Kartu terlihat "terangkat" hanya karena warnanya sedikit berbeda
// dari latar halaman -> tampilan lebih bersih & tenang.
export function Card({ children, onPress, style }: CardProps) {
  const styles = useStyles();
  const { colors } = useTheme();

  if (!onPress) {
    return <View style={[styles.card, style]}>{children}</View>;
  }
  return (
    <Pressable
      // android_ripple = efek "gelombang" bawaan Android dari titik yang disentuh.
      // Lebih jelas daripada sekadar memudar (opacity), dan terasa "native".
      android_ripple={{ color: colors.primaryTint }}
      style={({ pressed }) => [styles.card, style, pressed && styles.pressed]}
      onPress={onPress}
    >
      {children}
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius }) => ({
  card: {
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    // Tanpa ini, ripple Android "bocor" keluar dari sudut yang membulat.
    overflow: "hidden",
  },
  pressed: {
    opacity: 0.9,
  },
}));
