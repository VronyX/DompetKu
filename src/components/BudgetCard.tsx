import { router } from "expo-router";
import { Pressable, Text } from "react-native";

import { budgetStatusColor, ProgressBar } from "@/components/ProgressBar";
import { useBudgets } from "@/context/BudgetsContext";
import { budgetStatus, formatBudgetPeriod, usedPercent } from "@/lib/budget";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, useTheme } from "@/theme";

// Kartu ringkas di beranda: total budget periode ini. Ditekan -> halaman Budget.
export function BudgetCard() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { budgets, period } = useBudgets();

  const totalAmount = budgets.reduce((sum, budget) => sum + budget.amount, 0);
  const totalSpent = budgets.reduce((sum, budget) => sum + budget.spent, 0);
  const overCount = budgets.filter(
    (budget) => budgetStatus(budget.spent, budget.amount) === "over",
  ).length;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => router.push("/budgets")}
    >
      <Text style={styles.title}>Budget · {formatBudgetPeriod(period)}</Text>
      {budgets.length === 0 ? (
        <Text style={styles.empty}>Belum ada budget. Ketuk untuk mengatur.</Text>
      ) : (
        <>
          <Text style={styles.amount}>
            {formatRupiah(totalSpent)}{" "}
            <Text style={styles.of}>dari {formatRupiah(totalAmount)}</Text>
          </Text>
          <ProgressBar
            percent={usedPercent(totalSpent, totalAmount)}
            color={budgetStatusColor(budgetStatus(totalSpent, totalAmount), colors)}
          />
          {overCount > 0 && (
            <Text style={styles.over}>{overCount} kategori melebihi budget</Text>
          )}
        </>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    gap: 8,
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
  empty: {
    fontSize: 15,
    color: colors.primary,
  },
  amount: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  of: {
    fontSize: 13,
    fontWeight: "400",
    color: colors.textMuted,
  },
  over: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.danger,
  },
}));
