import { Text, TextInput, View } from "react-native";

import { Field, type FieldProps } from "@/components/ui/Field";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import { makeStyles, useTheme } from "@/theme";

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

  return (
    <Field {...fieldProps}>
      <View style={[styles.row, fieldProps.error ? styles.rowError : null]}>
        <Text style={[styles.prefix, large && styles.prefixLarge]}>Rp</Text>
        <TextInput
          style={[styles.input, large && styles.inputLarge]}
          value={formatRupiahInput(value)}
          onChangeText={(text) => onChange(parseRupiahInput(text))}
          placeholder={placeholder}
          placeholderTextColor={colors.textSubtle}
          keyboardType="number-pad"
          autoFocus={autoFocus}
        />
      </View>
    </Field>
  );
}

const useStyles = makeStyles(({ colors, radius, fontSize }) => ({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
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
