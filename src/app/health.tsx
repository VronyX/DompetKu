import { ScrollView, Text, View } from "react-native";

import { gradeColor } from "@/components/HealthCard";
import { ProgressBar } from "@/components/ProgressBar";
import { useHealthScore } from "@/hooks/useHealthScore";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, useTheme } from "@/theme";
import type { ThemeColors } from "@/theme/colors";

// Warna bar komponen: hijau >= 80, kuning >= 50, merah di bawahnya.
function componentColor(score: number, colors: ThemeColors): string {
  if (score >= 80) return colors.success;
  if (score >= 50) return colors.warning;
  return colors.danger;
}

// Halaman "Skor Kesehatan Keuangan": skor total, kekayaan bersih, dan rincian per komponen.
export default function Health() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { health, incomeExpense, netWorth } = useHealthScore();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* --- Skor total --- */}
      <View style={styles.card}>
        {health.score === null || health.grade === null ? (
          <Text style={styles.detail}>
            Not enough data yet. Record income and expenses for a few weeks, then check again.
          </Text>
        ) : (
          <View style={styles.scoreRow}>
            <Text style={[styles.score, { color: gradeColor(health.grade, colors) }]}>{health.score}</Text>
            <Text style={[styles.grade, { color: gradeColor(health.grade, colors) }]}>{health.grade}</Text>
          </View>
        )}
        {health.cappedReason !== null && (
          <Text style={[styles.detail, { color: colors.danger }]}>{health.cappedReason}</Text>
        )}
        <Text style={styles.detail}>
          Last 30 days: income {formatRupiah(incomeExpense.income)}, expenses{" "}
          {formatRupiah(incomeExpense.expense)}.
        </Text>
      </View>

      {/* --- Kekayaan bersih --- */}
      <View style={[styles.card, { marginTop: 12 }]}>
        <Text style={styles.detail}>Net worth</Text>
        <Text style={[styles.netWorth, netWorth < 0 && { color: colors.danger }]}>
          {formatRupiah(netWorth)}
        </Text>
        <Text style={styles.detail}>
          All wallet balances (including RDN; credit card bills already subtracted) + foreign currency
          (in rupiah, latest rates) + receivables − debts.
        </Text>
      </View>

      {/* --- Rincian --- */}
      <Text style={styles.sectionTitle}>Breakdown</Text>
      <View style={styles.list}>
        {health.components.map((component) => (
          <View key={component.key} style={styles.card}>
            <View style={styles.componentHeader}>
              <Text style={styles.componentLabel}>
                {component.label} <Text style={styles.weight}>(weight {component.weight}%)</Text>
              </Text>
              <Text style={styles.componentScore}>
                {component.score === null ? "–" : component.score}
              </Text>
            </View>
            {component.score !== null && (
              <ProgressBar percent={component.score} color={componentColor(component.score, colors)} />
            )}
            <Text style={styles.detail}>{component.detail}</Text>
            {component.score === null && (
              <Text style={styles.detail}>Not counted until there is data.</Text>
            )}
            {component.tip !== null && <Text style={styles.tip}>💡 {component.tip}</Text>}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors, radius }) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  card: {
    gap: 6,
    padding: 16,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  score: {
    fontSize: 40,
    fontWeight: "700",
  },
  grade: {
    fontSize: 18,
    fontWeight: "600",
  },
  netWorth: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  sectionTitle: {
    marginTop: 24,
    marginBottom: 8,
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  list: {
    gap: 12,
  },
  componentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  componentLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
  },
  weight: {
    fontSize: 12,
    fontWeight: "400",
    color: colors.textMuted,
  },
  componentScore: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  detail: {
    fontSize: 13,
    color: colors.textMuted,
  },
  tip: {
    fontSize: 13,
    color: colors.textSecondary,
  },
}));
