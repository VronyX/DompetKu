import { Pressable, Text, View } from "react-native";

import { CategoryIcon } from "@/components/CategoryIcon";
import { makeStyles } from "@/theme";
import type { Category } from "@/types/category";

type CategoryGridProps = {
  categories: Category[];
  // null = belum/tanpa kategori.
  value: number | null;
  onChange: (categoryId: number | null) => void;
};

// Pilihan kategori berbentuk grid 4 kolom: ikon besar + nama kecil di bawahnya (UI-4c).
// Dibanding deretan chip, kotaknya lebih besar (mudah diketuk dengan jempol) dan posisinya
// selalu sama, jadi lama-lama kamu hafal letaknya tanpa membaca.
// Ketuk lagi kategori yang sedang terpilih = batalkan pilihan (tanpa kategori).
export function CategoryGrid({ categories, value, onChange }: CategoryGridProps) {
  const styles = useStyles();
  return (
    <View style={styles.grid}>
      {categories.map((category) => {
        const selected = category.id === value;
        return (
          <Pressable
            key={category.id}
            style={({ pressed }) => [
              styles.tile,
              selected && styles.tileSelected,
              pressed && styles.pressed,
            ]}
            onPress={() => onChange(selected ? null : category.id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={category.name}
          >
            <CategoryIcon icon={category.icon} color={category.color} size="lg" />
            {/* adjustsFontSizeToFit: nama panjang ("Entertainment") mengecil sendiri
                supaya muat satu baris, bukan terpotong "Entertai...". */}
            <Text
              style={[styles.label, selected && styles.labelSelected]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {category.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius }) => ({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    // Margin negatif + padding di tiap kotak = jarak antar kotak yang rata,
    // tanpa jarak berlebih di tepi kiri/kanan.
    marginHorizontal: -spacing.xs,
  },
  tile: {
    width: "25%", // 4 kolom
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
  },
  // UI2-2: kotak terpilih = latar hijau transparan (tanpa garis tebal), lebih kalem.
  tileSelected: {
    backgroundColor: colors.primaryTint,
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  labelSelected: {
    fontWeight: "700",
    color: colors.primary,
  },
}));
