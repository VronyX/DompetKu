import type { ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";

import { makeStyles } from "@/theme";

type CardProps = {
  children: ReactNode;
  // Ada onPress -> kartu bisa ditekan (Pressable). Tidak ada -> View biasa.
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

// Kotak putih bergaris tipis, dipakai untuk semua kartu di aplikasi.
export function Card({ children, onPress, style }: CardProps) {
  const styles = useStyles();

  if (!onPress) {
    return <View style={[styles.card, style]}>{children}</View>;
  }
  return (
    <Pressable
      // style boleh berupa fungsi: React Native memberi tahu apakah sedang ditekan.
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
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
}));
