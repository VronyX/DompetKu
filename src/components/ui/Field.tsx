import type { ReactNode } from "react";
import { Text, View, type StyleProp, type ViewStyle } from "react-native";

import { makeStyles } from "@/theme";

export type FieldProps = {
  label?: string;
  // Pesan error (merah). undefined/null = tidak ada error.
  error?: string | null;
  // Keterangan kecil abu-abu di bawah isian.
  hint?: string;
  style?: StyleProp<ViewStyle>;
};

// Kerangka satu isian form: label di atas, isian di tengah, error & hint di bawah.
// Isiannya bebas (children): input teks, deretan chip, pilihan tanggal, dll.
// Mirip komponen <FormItem> / <FormField> di library form React web.
export function Field({ label, error, hint, style, children }: FieldProps & { children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={style}>
      {label !== undefined && <Text style={styles.label}>{label}</Text>}
      {children}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {hint !== undefined && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  label: {
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    fontSize: fontSize.sm,
    fontWeight: "500",
    color: colors.textMuted,
  },
  error: {
    marginTop: spacing.xs,
    fontSize: fontSize.xs,
    color: colors.danger,
  },
  hint: {
    marginTop: spacing.xs,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
}));
