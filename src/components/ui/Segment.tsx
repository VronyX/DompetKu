import { Pressable, Text, View } from "react-native";

import { makeStyles, useTheme, withAlpha } from "@/theme";

export type SegmentOption<T> = {
  value: T;
  label: string;
  // Warna saat terpilih. Kosong = warna aksen (primary).
  color?: string;
};

type SegmentProps<T> = {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
};

// Tombol-tombol berdampingan, hanya satu yang bisa terpilih (segmented control).
// <T> = komponen generic, seperti List<T> di C#: nilai bisa berupa TransactionType,
// DebtDirection, dll., dan TypeScript memastikan onChange menerima tipe yang sama.
// UI2-2: yang terpilih diberi latar transparan + teks berwarna (bukan warna penuh).
export function Segment<T extends string | boolean>({ options, value, onChange }: SegmentProps<T>) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.segment} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;
        const color = option.color ?? colors.primary;
        return (
          <Pressable
            key={String(option.value)}
            style={[styles.item, selected && { backgroundColor: withAlpha(color, 0.16) }]}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.text, selected && { color }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  segment: {
    flexDirection: "row",
    padding: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  item: {
    flex: 1, // semua tombol berbagi lebar sama rata
    minHeight: 40,
    justifyContent: "center",
    borderRadius: radius.sm,
    alignItems: "center",
  },
  text: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.textMuted,
  },
}));
