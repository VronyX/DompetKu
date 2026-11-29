import { router } from "expo-router";
import { Text } from "react-native";

import { DonutChart, type DonutItem } from "@/components/charts/DonutChart";
import { Card } from "@/components/ui";
import { useBudgets } from "@/context/BudgetsContext";
import { useCategories } from "@/context/CategoriesContext";
import type { CategoryTotal } from "@/db/reports";
import { formatBudgetPeriod } from "@/lib/budget";
import { topCategories } from "@/lib/charts";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles } from "@/theme";

type SpendingCardProps = {
  expenseByCategory: CategoryTotal[];
};

// Kartu Dashboard: pengeluaran per kategori pada periode budget berjalan (donut).
// Ditekan -> halaman Budget (tempat mengatur batas per kategori).
export function SpendingCard({ expenseByCategory }: SpendingCardProps) {
  const styles = useStyles();
  const { period } = useBudgets();
  const { categories } = useCategories();
  // Tempelkan warna & ikon kategori ke setiap irisan. "Others" (gabungan) dan transaksi
  // tanpa kategori -> abu-abu dengan ikon umum.
  const slices: DonutItem[] = topCategories(expenseByCategory).map((slice) => {
    const category = slice.isOther
      ? undefined
      : categories.find((item) => item.id.toString() === slice.key);
    return {
      ...slice,
      color: category?.color ?? "gray",
      icon: category?.icon ?? (slice.isOther ? "apps" : "help"),
    };
  });
  const total = expenseByCategory.reduce((sum, item) => sum + item.total, 0);

  return (
    <Card style={styles.card} onPress={() => router.push("/budgets")}>
      <Text style={styles.title}>Spending · {formatBudgetPeriod(period)}</Text>
      {slices.length === 0 ? (
        <Text style={styles.empty}>No expenses in this period yet.</Text>
      ) : (
        <DonutChart slices={slices} centerLabel="Total" centerValue={formatRupiah(total)} />
      )}
    </Card>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  card: {
    gap: spacing.md,
    marginBottom: spacing.lg, // sama dengan jarak kartu lain di Dashboard
  },
  title: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  empty: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
}));
