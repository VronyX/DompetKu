import { router } from "expo-router";
import { Text, View, type StyleProp, type ViewStyle } from "react-native";

import { Card } from "@/components/ui";
import { useHealthScore } from "@/hooks/useHealthScore";
import type { HealthGrade } from "@/lib/healthScore";
import { makeStyles, numeric, useTheme } from "@/theme";
import type { ThemeColors } from "@/theme/colors";

// Warna per predikat. Di-export untuk halaman Skor Kesehatan.
export function gradeColor(grade: HealthGrade, colors: ThemeColors): string {
  const byGrade: Record<HealthGrade, string> = {
    Healthy: colors.success,
    Fair: colors.primary,
    "Needs attention": colors.warning,
    Unhealthy: colors.danger,
  };
  return byGrade[grade];
}

// Kartu ringkas di beranda: skor kesehatan keuangan. Ditekan -> halaman rincian.
// UI2-4: dibuat ringkas (skor besar + predikat di bawahnya) supaya muat setengah lebar layar,
// berdampingan dengan kartu Budget.
export function HealthCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { health, isLoading } = useHealthScore();

  return (
    <Card style={[styles.card, style]} onPress={() => router.push("/health")}>
      <Text style={styles.title}>Health</Text>
      {isLoading ? null : health.score === null || health.grade === null ? (
        <Text style={styles.info}>Record income & expenses to see your score.</Text>
      ) : (
        <View>
          <Text style={[styles.score, { color: gradeColor(health.grade, colors) }]}>
            {health.score}
            <Text style={styles.outOf}> / 100</Text>
          </Text>
          <Text style={styles.grade} numberOfLines={1}>
            {health.grade}
          </Text>
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  card: {
    gap: spacing.xs,
  },
  title: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  info: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  score: {
    ...numeric,
    fontSize: fontSize.display,
    fontWeight: "700",
  },
  outOf: {
    fontSize: fontSize.sm,
    fontWeight: "400",
    color: colors.textMuted,
  },
  grade: {
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.textSecondary,
  },
}));
