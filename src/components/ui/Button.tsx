import { Pressable, Text, type StyleProp, type ViewStyle } from "react-native";

import { makeStyles, useTheme, withAlpha } from "@/theme";

// primary   = tombol warna aksen penuh (Save). Hanya SATU per layar, supaya jelas mana aksi utama.
// secondary = teks abu-abu tanpa kotak (Cancel)
// outline   = latar aksen transparan (aksi kedua, mis. "Pay bill"). Namanya tetap "outline"
//             supaya halaman lama tidak perlu diubah, tapi bentuknya sekarang "tonal".
// danger    = latar merah transparan (Delete / Archive)
type ButtonVariant = "primary" | "secondary" | "outline" | "danger";

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  // true = tombol tidak bisa ditekan & tampak samar (mis. saat sedang menyimpan).
  disabled?: boolean;
  // Jarak/posisi diatur oleh pemakai, bukan oleh tombolnya.
  style?: StyleProp<ViewStyle>;
};

export function Button({ title, onPress, variant = "primary", disabled, style }: ButtonProps) {
  const styles = useStyles();
  const { colors } = useTheme();

  return (
    <Pressable
      android_ripple={{ color: variant === "primary" ? withAlpha(colors.onPrimary, 0.15) : colors.primaryTint }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        style,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
    >
      {/* styles[`${variant}Text`] = pilih style teks sesuai varian, mis. "dangerText". */}
      <Text style={styles[`${variant}Text`]}>{title}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, radius, fontSize, touch, spacing }) => ({
  base: {
    minHeight: touch, // minimal 48: mudah kena jempol
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden", // ripple tidak keluar dari sudut bulat
  },
  primary: {
    backgroundColor: colors.primary,
  },
  secondary: {},
  outline: {
    backgroundColor: colors.primaryTint,
  },
  danger: {
    backgroundColor: withAlpha(colors.danger, 0.12),
  },
  primaryText: {
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.onPrimary,
  },
  secondaryText: {
    fontSize: fontSize.lg,
    color: colors.textMuted,
  },
  outlineText: {
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.primary,
  },
  dangerText: {
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.danger,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.45,
  },
}));
