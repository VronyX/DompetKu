import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { CategoryIcon } from "@/components/CategoryIcon";
import { budgetStatusColor, ProgressBar } from "@/components/ProgressBar";
import { useBudgets } from "@/context/BudgetsContext";
import { useCategories } from "@/context/CategoriesContext";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import {
  budgetStatus,
  formatBudgetPeriod,
  remainingPerDay,
  usedPercent,
} from "@/lib/budget";
import { daysUntil, formatDaysLeft } from "@/lib/creditCard";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, useTheme } from "@/theme";
import type { Budget } from "@/types/budget";
import type { Category } from "@/types/category";

// Halaman "Budget": daftar batas belanja per kategori untuk periode berjalan.
export default function Budgets() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { budgets, period } = useBudgets();
  const { categories } = useCategories();
  const { payday } = useRecurringBills();

  // Sisa hari termasuk hari ini (end = hari pertama periode berikutnya).
  const daysLeft = daysUntil(period.end, new Date());

  const totalAmount = budgets.reduce((sum, budget) => sum + budget.amount, 0);
  const totalSpent = budgets.reduce((sum, budget) => sum + budget.spent, 0);

  function getCategory(categoryId: number): Category | undefined {
    return categories.find((category) => category.id === categoryId);
  }

  // Urutkan: yang paling banyak terpakai (persentase) di atas, supaya yang perlu diwaspadai
  // langsung terlihat. [...budgets] = salinan, karena sort() mengubah array aslinya
  // (state React tidak boleh diubah langsung).
  const sortedBudgets = [...budgets].sort(
    (a, b) => usedPercent(b.spent, b.amount) - usedPercent(a.spent, a.amount),
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* --- Periode & total --- */}
      <View style={styles.summary}>
        <Text style={styles.periodText}>
          Periode {formatBudgetPeriod(period)} · berakhir {formatDaysLeft(daysLeft - 1)}
        </Text>
        {budgets.length > 0 && (
          <>
            <Text style={styles.summaryAmount}>
              {formatRupiah(totalSpent)}{" "}
              <Text style={styles.summaryOf}>dari {formatRupiah(totalAmount)}</Text>
            </Text>
            <ProgressBar
              percent={usedPercent(totalSpent, totalAmount)}
              color={budgetStatusColor(budgetStatus(totalSpent, totalAmount), colors)}
            />
          </>
        )}
      </View>

      {payday === null && (
        <Pressable onPress={() => router.push("/bills")}>
          <Text style={styles.notice}>
            Tanggal gajian belum diatur, jadi periode = bulan kalender. Ketuk untuk mengatur.
          </Text>
        </Pressable>
      )}

      {/* --- Daftar budget --- */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Per kategori</Text>
        <Pressable onPress={() => router.push("/add-budget")} hitSlop={8}>
          <Text style={styles.link}>+ Budget</Text>
        </Pressable>
      </View>

      {budgets.length === 0 ? (
        <Text style={styles.emptyText}>
          Belum ada budget. Tekan &quot;+ Budget&quot; untuk membatasi belanja per kategori.
        </Text>
      ) : (
        <View style={styles.list}>
          {sortedBudgets.map((budget) => (
            <BudgetItem
              key={budget.id}
              budget={budget}
              category={getCategory(budget.categoryId)}
              daysLeft={daysLeft}
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

type BudgetItemProps = {
  budget: Budget;
  // undefined = kategorinya tidak ditemukan (seharusnya tidak terjadi).
  category: Category | undefined;
  daysLeft: number;
};

// Satu kartu budget. Ditekan -> halaman Ubah Budget.
function BudgetItem({ budget, category, daysLeft }: BudgetItemProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const percent = usedPercent(budget.spent, budget.amount);
  const status = budgetStatus(budget.spent, budget.amount);
  const remaining = budget.amount - budget.spent;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => router.push({ pathname: "/budget/[id]", params: { id: budget.id } })}
    >
      <View style={styles.cardRow}>
        <View style={styles.categoryRow}>
          <CategoryIcon icon={category?.icon} color={category?.color ?? "gray"} />
          <Text style={styles.categoryName}>{category?.name ?? "?"}</Text>
        </View>
        <Text style={[styles.percent, { color: budgetStatusColor(status, colors) }]}>{percent}%</Text>
      </View>
      <Text style={styles.amountText}>
        {formatRupiah(budget.spent)} dari {formatRupiah(budget.amount)}
      </Text>
      <ProgressBar percent={percent} color={budgetStatusColor(status, colors)} />
      <Text style={[styles.info, status === "over" && styles.over]}>
        {remaining >= 0
          ? `Sisa ${formatRupiah(remaining)} · ${formatRupiah(
              remainingPerDay(budget.spent, budget.amount, daysLeft),
            )}/hari`
          : `Lewat ${formatRupiah(-remaining)}`}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  summary: {
    gap: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  periodText: {
    fontSize: 14,
    color: colors.textMuted,
  },
  summaryAmount: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
  },
  summaryOf: {
    fontSize: 14,
    fontWeight: "400",
    color: colors.textMuted,
  },
  notice: {
    marginTop: 12,
    fontSize: 13,
    color: colors.primary,
  },
  headerRow: {
    marginTop: 24,
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  link: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.primary,
  },
  emptyText: {
    marginTop: 8,
    fontSize: 15,
    color: colors.textMuted,
  },
  list: {
    gap: 12,
  },
  card: {
    gap: 6,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
  cardRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  categoryName: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  percent: {
    fontSize: 15,
    fontWeight: "700",
  },
  amountText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  info: {
    fontSize: 13,
    color: colors.textMuted,
  },
  over: {
    color: colors.danger,
    fontWeight: "600",
  },
}));
