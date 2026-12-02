import { useState } from "react";
import { TextInput, type TextInputProps } from "react-native";

import { Field, type FieldProps } from "@/components/ui/Field";
import { makeStyles, useTheme } from "@/theme";

// Semua props TextInput biasa (value, onChangeText, placeholder, ...) + props Field
// (label, error, hint). "&" di TypeScript = gabungan dua tipe.
type TextFieldProps = FieldProps & Omit<TextInputProps, "style">;

export function TextField({
  label,
  error,
  hint,
  style,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const styles = useInputStyles();
  const { colors } = useTheme();
  // UI2-2: input yang sedang diketik diberi garis warna aksen, supaya jelas kursor ada di mana.
  const [isFocused, setIsFocused] = useState(false);

  return (
    <Field label={label} error={error} hint={hint} style={style}>
      <TextInput
        style={[
          styles.input,
          isFocused && styles.inputFocused,
          error ? styles.inputError : null,
        ]}
        placeholderTextColor={colors.textSubtle}
        cursorColor={colors.primary}
        selectionColor={colors.primaryTint}
        // onFocus/onBlur milik pemakai tetap dipanggil, setelah state kita diperbarui.
        onFocus={(event) => {
          setIsFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setIsFocused(false);
          onBlur?.(event);
        }}
        // ...inputProps = sisa props diteruskan apa adanya ke TextInput.
        {...inputProps}
      />
    </Field>
  );
}

// Di-export supaya input yang bentuknya tidak biasa (mis. baris nama di split bill)
// tetap bisa memakai tampilan yang sama.
// UI2-2: gaya "filled" = kotak berlatar tanpa garis. Garis hanya muncul saat fokus / error.
export const useInputStyles = makeStyles(({ colors, radius, fontSize, touch }) => ({
  input: {
    minHeight: touch,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    // Garis transparan tetap ada supaya ukuran kotak tidak berubah saat garis berwarna muncul.
    borderWidth: 1.5,
    borderColor: "transparent",
    backgroundColor: colors.surface,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  inputFocused: {
    borderColor: colors.primary,
  },
  inputError: {
    borderColor: colors.danger,
  },
}));
