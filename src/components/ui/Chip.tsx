import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { makeStyles } from "@/theme";

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
};

// Tombol kecil berbentuk pil. Yang terpilih berwarna biru penuh.
export function Chip({ label, selected = false, onPress }: ChipProps) {
  const styles = useStyles();
  return (
    <Pressable style={[styles.chip, selected && styles.chipSelected]} onPress={onPress}>
      <Text style={[styles.text, selected && styles.textSelected]}>{label}</Text>
    </Pressable>
  );
}

// Wadah deretan chip: berjajar ke samping, turun ke baris baru kalau tidak muat.
export function ChipRow({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.row}>{children}</View>;
}

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  text: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  textSelected: {
    color: colors.onPrimary,
    fontWeight: "600",
  },
}));
