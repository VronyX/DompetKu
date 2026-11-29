import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

import { budgetStatusColor, ProgressBar } from "@/components/ProgressBar";
import { useBudgets } from "@/context/BudgetsContext";
import { budgetStatus, formatBudgetPeriod, usedPercent } from "@/lib/budget";
import { formatRupiah } from "@/lib/formatRupiah";

// Kartu ringkas di beranda: total budget periode ini. Ditekan -> halaman Budget.
export function BudgetCard() {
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
            color={budgetStatusColor[budgetStatus(totalSpent, totalAmount)]}
          />
          {overCount > 0 && (
            <Text style={styles.over}>{overCount} kategori melebihi budget</Text>
          )}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  pressed: {
    opacity: 0.7,
  },
  title: {
    fontSize: 14,
    color: "#6B7280",
  },
  empty: {
    fontSize: 15,
    color: "#208AEF",
  },
  amount: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },
  of: {
    fontSize: 13,
    fontWeight: "400",
    color: "#6B7280",
  },
  over: {
    fontSize: 13,
    fontWeight: "600",
    color: "#DC2626",
  },
});
