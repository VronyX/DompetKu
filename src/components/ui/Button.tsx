import { Pressable, Text, type StyleProp, type ViewStyle } from "react-native";

import { makeStyles } from "@/theme";

// primary  = tombol biru penuh (Simpan)
// secondary = teks abu-abu tanpa kotak (Batal)
// outline  = garis biru (aksi kedua, mis. "Bayar tagihan")
// danger   = garis merah (Hapus / Arsipkan)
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
  return (
    <Pressable
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        style,
        (pressed || disabled) && styles.pressed,
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      {/* styles[`${variant}Text`] = pilih style teks sesuai varian, mis. "dangerText". */}
      <Text style={styles[`${variant}Text`]}>{title}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, radius, fontSize }) => ({
  base: {
    paddingVertical: 14,
    borderRadius: radius.md,
    alignItems: "center",
  },
  primary: {
    backgroundColor: colors.primary,
  },
  secondary: {
    paddingVertical: 12,
  },
  outline: {
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  danger: {
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.danger,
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
    opacity: 0.7,
  },
}));
