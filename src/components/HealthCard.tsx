import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { useHealthScore } from "@/hooks/useHealthScore";
import type { HealthGrade } from "@/lib/healthScore";
import { makeStyles, useTheme } from "@/theme";
import type { ThemeColors } from "@/theme/colors";

// Warna per predikat. Di-export untuk halaman Skor Kesehatan.
export function gradeColor(grade: HealthGrade, colors: ThemeColors): string {
  const byGrade: Record<HealthGrade, string> = {
    Sehat: colors.success,
    Cukup: colors.primary,
    "Perlu perhatian": colors.warning,
    "Kurang sehat": colors.danger,
  };
  return byGrade[grade];
}

// Kartu ringkas di beranda: skor kesehatan keuangan. Ditekan -> halaman rincian.
export function HealthCard() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { health, isLoading } = useHealthScore();

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => router.push("/health")}
    >
      <Text style={styles.title}>Skor Kesehatan Keuangan</Text>
      {isLoading ? null : health.score === null || health.grade === null ? (
        <Text style={styles.info}>Catat pemasukan & pengeluaran dulu untuk melihat skor.</Text>
      ) : (
        <View style={styles.row}>
          <Text style={[styles.score, { color: gradeColor(health.grade, colors) }]}>{health.score}</Text>
          <Text style={[styles.grade, { color: gradeColor(health.grade, colors) }]}>{health.grade}</Text>
        </View>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    gap: 4,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
  title: {
    fontSize: 14,
    color: colors.textMuted,
  },
  info: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  row: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  score: {
    fontSize: 28,
    fontWeight: "700",
  },
  grade: {
    fontSize: 16,
    fontWeight: "600",
  },
}));
