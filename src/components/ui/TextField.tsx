import { TextInput, type TextInputProps } from "react-native";

import { Field, type FieldProps } from "@/components/ui/Field";
import { makeStyles, useTheme } from "@/theme";

// Semua props TextInput biasa (value, onChangeText, placeholder, ...) + props Field
// (label, error, hint). "&" di TypeScript = gabungan dua tipe.
type TextFieldProps = FieldProps & Omit<TextInputProps, "style">;

export function TextField({ label, error, hint, style, ...inputProps }: TextFieldProps) {
  const styles = useInputStyles();
  const { colors } = useTheme();
  return (
    <Field label={label} error={error} hint={hint} style={style}>
      <TextInput
        style={[styles.input, error ? styles.inputError : null]}
        placeholderTextColor={colors.textSubtle}
        // ...inputProps = sisa props diteruskan apa adanya ke TextInput.
        {...inputProps}
      />
    </Field>
  );
}

// Di-export supaya input yang bentuknya tidak biasa (mis. baris nama di split bill)
// tetap bisa memakai tampilan yang sama.
export const useInputStyles = makeStyles(({ colors, radius, fontSize }) => ({
  input: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  inputError: {
    borderColor: colors.danger,
  },
}));
