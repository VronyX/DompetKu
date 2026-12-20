import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Card } from "@/components/ui";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { HIDDEN_AMOUNT } from "@/hooks/useHideBalances";
import { formatDaysLeft } from "@/lib/creditCard";
import { formatDayMonth } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { computeSafeToSpend } from "@/lib/safeToSpend";
import { makeStyles, numeric, useTheme } from "@/theme";

type SafeToSpendCardProps = {
  // UI2-4: true = semua nominal diganti "Rp ••••••" (tombol mata di Dashboard).
  hideAmounts?: boolean;
};

// Kartu "Aman dibelanjakan sampai gajian" di beranda. Ditekan -> halaman Gajian & Tagihan.
// Komponen ini hanya MENAMPILKAN; semua hitungannya ada di computeSafeToSpend (fungsi murni + test).
export function SafeToSpendCard({ hideAmounts = false }: SafeToSpendCardProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { wallets } = useWallets();
  const { bills, payday, paydayOverride } = useRecurringBills();
  const { goals } = useSavingsGoals();
  const { cardCharges } = useTransactions();
  // UI2-4: rincian dilipat secara default, supaya Dashboard tidak terlalu panjang.
  // Angka utamanya sudah cukup untuk sekali lihat; rincian dibuka kalau perlu.
  const [showDetails, setShowDetails] = useState(false);

  const openBills = () => router.push("/bills");
  const money = (amount: number) => (hideAmounts ? HIDDEN_AMOUNT : formatRupiah(amount));

  // Belum atur tanggal gajian -> ajak user mengaturnya dulu.
  if (payday === null) {
    return (
      <Card style={styles.card} onPress={openBills}>
        <Text style={styles.title}>Safe to spend</Text>
        <Text style={styles.info}>
          Set your payday and recurring bills to see how much is safe to spend until payday.
        </Text>
      </Card>
    );
  }

  // Dihitung ulang setiap render. Murah (datanya sedikit), dan otomatis ikut berubah saat
  // saldo/tagihan berubah, karena wallets & bills berasal dari context.
  // Dompet target tabungan tidak ikut dihitung (Tahap 10b).
  const goalWalletIds = goals.map((goal) => goal.walletId);
  const result = computeSafeToSpend(
    wallets,
    bills,
    payday,
    new Date(),
    goalWalletIds,
    paydayOverride,
    cardCharges,
  );
  const isShort = result.safeAmount < 0;

  return (
    <Card style={styles.card} onPress={openBills}>
      <Text style={styles.title}>
        Safe to spend until {result.isDelayed ? "delayed payday" : "payday"} ·{" "}
        {formatDayMonth(result.payday)}, {formatDaysLeft(result.daysLeft)}
      </Text>
      <Text style={[styles.amount, isShort && styles.negative]}>{money(result.safeAmount)}</Text>
      <Text style={[styles.info, isShort && styles.negative]}>
        {isShort
          ? "Not enough money for the bills before payday."
          : `± ${money(result.perDay)} / day`}
      </Text>

      {/* Pressable di dalam Card yang juga bisa ditekan: ketukan di tombol ini hanya
          membuka/menutup rincian, TIDAK ikut membuka halaman Bills (yang paling dalam menang). */}
      <Pressable
        style={styles.toggle}
        onPress={() => setShowDetails((value) => !value)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityState={{ expanded: showDetails }}
      >
        <Text style={styles.toggleText}>{showDetails ? "Hide details" : "Show details"}</Text>
        <Ionicons
          name={showDetails ? "chevron-up" : "chevron-down"}
          size={14}
          color={colors.textMuted}
        />
      </Pressable>

      {/* Rincian: dari mana angka di atas berasal. */}
      {showDetails && (
        <View style={styles.breakdown}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Available cash (excluding credit cards)</Text>
            <Text style={styles.rowValue}>{money(result.spendable)}</Text>
          </View>
          {result.reserved !== 0 && (
            <Text style={styles.rowLabel}>
              Savings of {money(result.reserved)} not counted (set aside for goals).
            </Text>
          )}
          {/* key pakai index: nama tagihan bisa kembar, dan daftar ini tidak diubah urutannya. */}
          {result.dueItems.map((item, index) => (
            <View key={index} style={styles.row}>
              <Text style={styles.rowLabel}>
                {item.kind === "credit_card" ? "Bill: " : ""}
                {item.name} ({formatDayMonth(item.dueDate)})
              </Text>
              <Text style={styles.rowValue}>-{money(item.amount)}</Text>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  card: {
    marginBottom: spacing.md,
  },
  title: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  amount: {
    ...numeric,
    marginTop: spacing.xs,
    fontSize: fontSize.display,
    fontWeight: "700",
    color: colors.success,
  },
  info: {
    marginTop: 2,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  negative: {
    color: colors.danger,
  },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.xs,
    marginTop: spacing.md,
    minHeight: 28,
  },
  toggleText: {
    fontSize: fontSize.xs,
    fontWeight: "600",
    color: colors.textMuted,
  },
  breakdown: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    gap: spacing.xs + 2,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowLabel: {
    flex: 1,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  rowValue: {
    ...numeric,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
}));
