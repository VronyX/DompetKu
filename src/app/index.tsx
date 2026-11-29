import { router } from "expo-router";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";

import { BudgetCard } from "@/components/BudgetCard";
import { CalculatorCard } from "@/components/CalculatorCard";
import { DebtsCard } from "@/components/DebtsCard";
import { GoalsCard } from "@/components/GoalsCard";
import { HealthCard } from "@/components/HealthCard";
import { QuickInput } from "@/components/QuickInput";
import { SalaryCard } from "@/components/SalaryCard";
import { SafeToSpendCard } from "@/components/SafeToSpendCard";
import { TransactionItem } from "@/components/TransactionItem";
import { WalletCard } from "@/components/WalletCard";
import { useBudgets } from "@/context/BudgetsContext";
import { useCategories } from "@/context/CategoriesContext";
import { useDebts } from "@/context/DebtsContext";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, useTheme } from "@/theme";

export default function Index() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { wallets: allWallets, isLoading: isLoadingWallets } = useWallets();
  const { transactions, isLoading: isLoadingTransactions } = useTransactions();
  const { categories, isLoading: isLoadingCategories } = useCategories();
  const { isLoading: isLoadingBills } = useRecurringBills();
  const { isLoading: isLoadingDebts } = useDebts();
  const { isLoading: isLoadingBudgets } = useBudgets();
  const { isLoading: isLoadingGoals } = useSavingsGoals();

  // Dompet yang diarsipkan (dihapus) tidak ditampilkan.
  const wallets = allWallets.filter((wallet) => !wallet.isArchived);
  // Tahap 5: pakai saldo hasil hitungan SQL, bukan saldo awal lagi.
  const totalBalance = wallets.reduce((sum, wallet) => sum + wallet.balance, 0);

  // Nama dompet dicari dari daftar dompet (termasuk yang diarsipkan, karena transaksi lama
  // bisa merujuk dompet yang sudah dihapus). Dengan begini, kalau dompet diganti namanya,
  // daftar transaksi langsung ikut berubah tanpa perlu memuat ulang transaksi.
  function getWalletName(walletId: number): string {
    return allWallets.find((wallet) => wallet.id === walletId)?.name ?? "?";
  }

  // Sama seperti nama dompet: dicari dari daftar kategori. null = tanpa kategori.
  function getCategoryName(categoryId: number | null): string | null {
    if (categoryId === null) return null;
    return categories.find((category) => category.id === categoryId)?.name ?? null;
  }

  if (
    isLoadingWallets ||
    isLoadingTransactions ||
    isLoadingCategories ||
    isLoadingBills ||
    isLoadingDebts ||
    isLoadingBudgets ||
    isLoadingGoals
  ) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Satu FlatList untuk seluruh halaman, supaya semuanya ikut ter-scroll bersama.
          Item list = transaksi; ringkasan & kartu dompet ditaruh di ListHeaderComponent.
          (Dompet hanya sedikit, jadi cukup di-.map() biasa di dalam header.) */}
      <FlatList
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        data={transactions}
        keyExtractor={(transaction) => transaction.id.toString()}
        renderItem={({ item }) => (
          <TransactionItem
            transaction={item}
            walletName={getWalletName(item.walletId)}
            toWalletName={item.toWalletId !== null ? getWalletName(item.toWalletId) : null}
            categoryName={getCategoryName(item.categoryId)}
            onPress={() =>
              router.push({ pathname: "/transaction/[id]", params: { id: item.id } })
            }
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.rowSeparator} />}
        ListHeaderComponent={
          <View>
            <View style={styles.summary}>
              <Text style={styles.summaryLabel}>Total Saldo</Text>
              <Text style={styles.summaryAmount}>{formatRupiah(totalBalance)}</Text>
            </View>

            {/* Kartu "aman dibelanjakan", input cepat, & hutang hanya muncul kalau sudah ada dompet. */}
            {wallets.length > 0 && <SalaryCard />}
            {wallets.length > 0 && <SafeToSpendCard />}
            {wallets.length > 0 && <QuickInput />}
            {wallets.length > 0 && <HealthCard />}
            {wallets.length > 0 && <BudgetCard />}
            {wallets.length > 0 && <GoalsCard />}
            {wallets.length > 0 && <DebtsCard />}
            <CalculatorCard />

            {wallets.length === 0 ? (
              <Text style={styles.emptyText}>
                Belum ada dompet. Tekan &quot;+ Dompet&quot; di kanan atas untuk mulai.
              </Text>
            ) : (
              <View style={styles.walletList}>
                {wallets.map((wallet) => (
                  <WalletCard
                    key={wallet.id}
                    wallet={wallet}
                    onPress={() =>
                      router.push({ pathname: "/wallet/[id]", params: { id: wallet.id } })
                    }
                  />
                ))}
              </View>
            )}

            <Text style={styles.sectionTitle}>Transaksi Terbaru</Text>
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            Belum ada transaksi. Tekan &quot;+ Transaksi&quot; untuk mencatat.
          </Text>
        }
      />

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={() => router.push("/add-transaction")}
      >
        <Text style={styles.fabText}>+ Transaksi</Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    marginTop: 16,
    textAlign: "center",
    fontSize: 15,
    color: colors.textMuted,
  },
  content: {
    padding: 16,
    paddingBottom: 96, // ruang supaya item terakhir tidak tertutup tombol
  },
  walletList: {
    gap: 12, // jarak antar kartu dompet
  },
  rowSeparator: {
    height: 1,
    backgroundColor: colors.surfaceMuted,
  },
  sectionTitle: {
    marginTop: 24,
    marginBottom: 8,
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  summary: {
    marginBottom: 16,
    padding: 20,
    borderRadius: 16,
    backgroundColor: colors.primary,
  },
  summaryLabel: {
    fontSize: 14,
    color: colors.primarySoft,
  },
  summaryAmount: {
    marginTop: 4,
    fontSize: 28,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  fab: {
    position: "absolute",
    right: 16,
    bottom: 24,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 28,
    backgroundColor: colors.primary,
    elevation: 4,
  },
  fabPressed: {
    opacity: 0.7,
  },
  fabText: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.onPrimary,
  },
}));
