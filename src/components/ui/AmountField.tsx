import { useState } from "react";
import { Text, TextInput, View } from "react-native";

import { Field, type FieldProps } from "@/components/ui/Field";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import { makeStyles, numeric, useTheme } from "@/theme";

type AmountFieldProps = FieldProps & {
  // Nilai selalu integer rupiah (atau null = belum diisi). Format titik ribuan diurus di sini,
  // jadi halaman pemakai tidak perlu memanggil formatRupiahInput/parseRupiahInput sendiri.
  value: number | null;
  onChange: (amount: number | null) => void;
  // "lg" = angka besar, untuk nominal utama (mis. form transaksi).
  size?: "md" | "lg";
  autoFocus?: boolean;
  placeholder?: string;
};

export function AmountField({
  value,
  onChange,
  size = "md",
  autoFocus,
  placeholder = "0",
  ...fieldProps
}: AmountFieldProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const large = size === "lg";
  // Sama seperti TextField: garis hijau saat sedang diketik.
  const [isFocused, setIsFocused] = useState(false);

  return (
    <Field {...fieldProps}>
      <View
        style={[
          styles.row,
          isFocused && styles.rowFocused,
          fieldProps.error ? styles.rowError : null,
        ]}
      >
        <Text style={[styles.prefix, large && styles.prefixLarge]}>Rp</Text>
        <TextInput
          style={[styles.input, large && styles.inputLarge]}
          value={formatRupiahInput(value)}
          onChangeText={(text) => onChange(parseRupiahInput(text))}
          placeholder={placeholder}
          placeholderTextColor={colors.textSubtle}
          keyboardType="number-pad"
          autoFocus={autoFocus}
          cursorColor={colors.primary}
          selectionColor={colors.primaryTint}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />
      </View>
    </Field>
  );
}

// UI2-2: gaya "filled", sama dengan TextField (garis hanya saat fokus / error).
const useStyles = makeStyles(({ colors, radius, fontSize, touch }) => ({
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: touch,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: "transparent",
    backgroundColor: colors.surface,
  },
  rowFocused: {
    borderColor: colors.primary,
  },
  rowError: {
    borderColor: colors.danger,
  },
  prefix: {
    marginRight: 6,
    fontSize: fontSize.xl,
    fontWeight: "600",
    color: colors.textMuted,
  },
  prefixLarge: {
    fontSize: 20,
  },
  input: {
    ...numeric, // digit sama lebar: angka tidak "goyang" saat diketik
    flex: 1,
    paddingVertical: 12,
    fontSize: fontSize.xl,
    fontWeight: "600",
    color: colors.text,
  },
  inputLarge: {
    fontSize: fontSize.xxl,
  },
}));
