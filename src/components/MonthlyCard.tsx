import { Text } from "react-native";

import { BarChart } from "@/components/charts/BarChart";
import { Card } from "@/components/ui";
import type { MonthIncomeExpense } from "@/db/reports";
import { makeStyles } from "@/theme";

type MonthlyCardProps = {
  monthly: MonthIncomeExpense[];
};

// Kartu Dashboard: pemasukan vs pengeluaran 6 bulan terakhir (grafik batang).
export function MonthlyCard({ monthly }: MonthlyCardProps) {
  const styles = useStyles();
  const hasData = monthly.some((month) => month.income > 0 || month.expense > 0);

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Income vs expense · last {monthly.length} months</Text>
      {hasData ? (
        <BarChart months={monthly} />
      ) : (
        <Text style={styles.empty}>No income or expenses recorded yet.</Text>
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
