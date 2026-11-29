import { router } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { BudgetCard } from "@/components/BudgetCard";
import { FabMenu } from "@/components/FabMenu";
import { HealthCard } from "@/components/HealthCard";
import { MonthlyCard } from "@/components/MonthlyCard";
import { QuickInput } from "@/components/QuickInput";
import { SafeToSpendCard } from "@/components/SafeToSpendCard";
import { SalaryCard } from "@/components/SalaryCard";
import { SpendingCard } from "@/components/SpendingCard";
import { TransactionItem } from "@/components/TransactionItem";
import { Screen } from "@/components/ui";
import { WalletCard } from "@/components/WalletCard";
import { useBudgets } from "@/context/BudgetsContext";
import { useCategories } from "@/context/CategoriesContext";
import { useDebts } from "@/context/DebtsContext";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { useReports } from "@/hooks/useReports";
import { useTransactionLabels } from "@/hooks/useTransactionLabels";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, useTheme } from "@/theme";

// Berapa transaksi terbaru yang tampil di Dashboard. Sisanya ada di tab Transactions.
const RECENT_COUNT = 5;

// Dashboard (UI-3). Urutan dari atas: total saldo -> hal yang perlu dilakukan sekarang
// (gajian, aman dibelanjakan, input cepat) -> dompet -> kesehatan & budget -> grafik ->
// transaksi terbaru. Halaman lain (goals, hutang, kalkulator, ...) dibuka lewat FAB menu.
export default function Dashboard() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { wallets: allWallets, isLoading: isLoadingWallets } = useWallets();
  const { transactions, isLoading: isLoadingTransactions } = useTransactions();
  const { isLoading: isLoadingCategories } = useCategories();
  const { isLoading: isLoadingBills } = useRecurringBills();
  const { isLoading: isLoadingDebts } = useDebts();
  const { isLoading: isLoadingBudgets } = useBudgets();
  const { isLoading: isLoadingGoals } = useSavingsGoals();
  const { expenseByCategory, monthly, isLoading: isLoadingReports } = useReports();
  const { getWalletName, getCategory } = useTransactionLabels();

  // Dompet yang diarsipkan (dihapus) tidak ditampilkan.
  const wallets = allWallets.filter((wallet) => !wallet.isArchived);
  // Saldo hasil hitungan SQL (Tahap 5), tidak pernah disimpan.
  // Dompet yang di-exclude (migrasi 13) tetap tampil di daftar, tapi tidak dijumlahkan.
  const excludedCount = wallets.filter((wallet) => wallet.excludeFromTotal).length;
  const totalBalance = wallets
    .filter((wallet) => !wallet.excludeFromTotal)
    .reduce((sum, wallet) => sum + wallet.balance, 0);
  // Context sudah memuat SEMUA transaksi (terbaru di atas); Dashboard cukup 5 pertama.
  const recent = transactions.slice(0, RECENT_COUNT);

  if (
    isLoadingWallets ||
    isLoadingTransactions ||
    isLoadingCategories ||
    isLoadingBills ||
    isLoadingDebts ||
    isLoadingBudgets ||
    isLoadingGoals ||
    isLoadingReports
  ) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const hasWallets = wallets.length > 0;

  return (
    <View style={styles.screen}>
      {/* Dulu FlatList (karena berisi 50 transaksi). Sekarang hanya 5, jadi ScrollView biasa
          (lewat komponen Screen) sudah cukup dan lebih sederhana. */}
      <Screen contentStyle={styles.content}>
        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>Total balance</Text>
          <Text style={styles.summaryAmount}>{formatRupiah(totalBalance)}</Text>
          {excludedCount > 0 && (
            <Text style={styles.summaryNote}>
              {excludedCount} excluded wallet{excludedCount > 1 ? "s" : ""} not counted
            </Text>
          )}
        </View>

        {!hasWallets ? (
          <Text style={styles.emptyText}>
            No wallets yet. Tap &quot;+ Wallet&quot; at the top right to get started.
          </Text>
        ) : (
          <>
            <SalaryCard />
            <SafeToSpendCard />
            <QuickInput />

            <View style={styles.walletHeader}>
              <Text style={styles.sectionTitleInline}>Wallets</Text>
              {/* Atur urutan baru berguna kalau ada lebih dari satu dompet. */}
              {wallets.length > 1 && (
                <Pressable onPress={() => router.push("/reorder-wallets")} hitSlop={8}>
                  <Text style={styles.seeAll}>Reorder</Text>
                </Pressable>
              )}
            </View>
            {/* ScrollView horizontal: kartu dompet berjajar dan bisa digeser ke samping.
                Margin negatif + padding: supaya kartu bisa digeser sampai tepi layar,
                tapi kartu pertama tetap sejajar dengan isi halaman. */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.walletScroll}
              contentContainerStyle={styles.walletRow}
            >
              {wallets.map((wallet) => (
                <WalletCard
                  key={wallet.id}
                  wallet={wallet}
                  style={styles.walletCard}
                  onPress={() =>
                    router.push({ pathname: "/wallet/[id]", params: { id: wallet.id } })
                  }
                />
              ))}
            </ScrollView>

            <HealthCard />
            <BudgetCard />
            <SpendingCard expenseByCategory={expenseByCategory} />
            <MonthlyCard monthly={monthly} />

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitleInline}>Recent transactions</Text>
              {/* navigate (bukan push): pindah ke tab yang sudah ada, tidak menumpuk halaman baru. */}
              <Pressable onPress={() => router.navigate("/transactions")} hitSlop={8}>
                <Text style={styles.seeAll}>See all</Text>
              </Pressable>
            </View>
            {recent.length === 0 ? (
              <Text style={styles.emptyText}>
                No transactions yet. Tap the + button below to add one.
              </Text>
            ) : (
              <View style={styles.recentList}>
                {recent.map((transaction, index) => (
                  <View key={transaction.id}>
                    {index > 0 && <View style={styles.rowSeparator} />}
                    <TransactionItem
                      transaction={transaction}
                      walletName={getWalletName(transaction.walletId)}
                      toWalletName={
                        transaction.toWalletId !== null
                          ? getWalletName(transaction.toWalletId)
                          : null
                      }
                      category={getCategory(transaction.categoryId)}
                      onPress={() =>
                        router.push({
                          pathname: "/transaction/[id]",
                          params: { id: transaction.id },
                        })
                      }
                    />
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </Screen>

      {/* Paling akhir supaya tampil DI ATAS isi halaman (posisi absolute). */}
      <FabMenu />
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingBottom: 96, // ruang supaya isi terakhir tidak tertutup tombol FAB
  },
  emptyText: {
    marginTop: spacing.lg,
    textAlign: "center",
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
  summary: {
    marginBottom: spacing.lg,
    padding: spacing.xl - 4,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  summaryLabel: {
    fontSize: fontSize.sm,
    color: colors.primarySoft,
  },
  summaryNote: {
    marginTop: spacing.xs,
    fontSize: fontSize.xs,
    color: colors.primarySoft,
  },
  summaryAmount: {
    marginTop: spacing.xs,
    fontSize: fontSize.display,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  walletHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  walletScroll: {
    marginHorizontal: -spacing.lg,
    marginBottom: spacing.lg,
  },
  walletRow: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  walletCard: {
    width: 260,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  sectionTitleInline: {
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.text,
  },
  seeAll: {
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.primary,
  },
  recentList: {
    borderRadius: radius.md,
    overflow: "hidden", // sudut membulat ikut memotong baris transaksi di dalamnya
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowSeparator: {
    height: 1,
    backgroundColor: colors.surfaceMuted,
  },
}));
