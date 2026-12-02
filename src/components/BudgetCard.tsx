import { router } from "expo-router";
import { Text, type StyleProp, type ViewStyle } from "react-native";

import { budgetStatusColor, ProgressBar } from "@/components/ProgressBar";
import { Card } from "@/components/ui";
import { useBudgets } from "@/context/BudgetsContext";
import { budgetStatus, formatBudgetPeriod, usedPercent } from "@/lib/budget";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, numeric, useTheme } from "@/theme";

// Kartu ringkas di beranda: total budget periode ini. Ditekan -> halaman Budget.
// UI2-4: dibuat ringkas supaya muat setengah lebar layar, berdampingan dengan kartu Health.
export function BudgetCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { budgets, period } = useBudgets();

  const totalAmount = budgets.reduce((sum, budget) => sum + budget.amount, 0);
  const totalSpent = budgets.reduce((sum, budget) => sum + budget.spent, 0);
  const overCount = budgets.filter(
    (budget) => budgetStatus(budget.spent, budget.amount) === "over",
  ).length;

  return (
    <Card style={[styles.card, style]} onPress={() => router.push("/budgets")}>
      <Text style={styles.title} numberOfLines={1}>
        Budget · {formatBudgetPeriod(period)}
      </Text>
      {budgets.length === 0 ? (
        <Text style={styles.empty}>No budgets yet. Tap to set one up.</Text>
      ) : (
        <>
          {/* adjustsFontSizeToFit: nominal panjang mengecil sendiri, tidak terpotong. */}
          <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
            {formatRupiah(totalSpent)}
          </Text>
          <Text style={styles.of} numberOfLines={1}>
            of {formatRupiah(totalAmount)}
          </Text>
          <ProgressBar
            percent={usedPercent(totalSpent, totalAmount)}
            color={budgetStatusColor(budgetStatus(totalSpent, totalAmount), colors)}
          />
          {overCount > 0 && (
            <Text style={styles.over} numberOfLines={1}>
              {overCount} over budget
            </Text>
          )}
        </>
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
  empty: {
    fontSize: fontSize.xs,
    color: colors.primary,
  },
  amount: {
    ...numeric,
    fontSize: fontSize.xl,
    fontWeight: "700",
    color: colors.text,
  },
  of: {
    ...numeric,
    marginBottom: spacing.xs,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  over: {
    fontSize: fontSize.xs,
    fontWeight: "600",
    color: colors.danger,
  },
}));
