import { Pressable, Switch, Text, View } from "react-native";

import { makeStyles, useTheme } from "@/theme";

type ToggleFieldProps = {
  label: string;
  // Keterangan kecil di bawah label: menjelaskan apa akibatnya kalau dinyalakan.
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

// Satu baris pilihan ya/tidak: label (+ hint) di kiri, sakelar di kanan.
// Seluruh baris bisa diketuk (bukan hanya sakelarnya yang kecil), supaya mudah dengan jempol.
// Switch = sakelar bawaan React Native (mirip <input type="checkbox"> bergaya toggle di web);
// warnanya diambil dari tema supaya cocok di mode terang & gelap.
export function ToggleField({ label, hint, value, onChange }: ToggleFieldProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable style={styles.row} onPress={() => onChange(!value)}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        {hint !== undefined && <Text style={styles.hint}>{hint}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.borderStrong, true: colors.primary }}
        thumbColor={colors.surface}
      />
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  text: {
    flex: 1,
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  hint: {
    marginTop: 2,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
}));
