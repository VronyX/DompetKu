import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { makeStyles, useTheme } from "@/theme";

type ChipProps = {
  label: string;
  selected?: boolean;
  // Opsional: elemen kecil di kiri label, mis. <CategoryIcon size="sm" />.
  icon?: ReactNode;
  onPress: () => void;
};

// Tombol kecil berbentuk pil.
// UI2-2: yang terpilih = latar hijau TRANSPARAN + teks hijau (bukan hijau penuh), supaya
// deretan chip tetap kalem tapi pilihannya jelas terlihat.
export function Chip({ label, selected = false, icon, onPress }: ChipProps) {
  const styles = useStyles();
  const { colors } = useTheme();

  return (
    <Pressable
      android_ripple={{ color: colors.primaryTint }}
      // hitSlop: area sentuh diperluas 4 titik ke segala arah tanpa memperbesar tampilannya.
      hitSlop={4}
      style={[
        styles.chip,
        icon !== undefined && styles.chipWithIcon,
        selected && styles.chipSelected,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      {icon}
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
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    // Border transparan tetap ada supaya ukuran chip tidak "lompat" saat terpilih.
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden",
  },
  // Chip berikon: ikon & teks berjajar, dan padding kiri dikecilkan supaya lingkaran ikonnya
  // terlihat menempel rapi di ujung pil.
  chipWithIcon: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingLeft: 8,
  },
  chipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryTint,
  },
  text: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  textSelected: {
    color: colors.primary,
    fontWeight: "600",
  },
}));
