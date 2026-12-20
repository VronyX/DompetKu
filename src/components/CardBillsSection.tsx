import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { Card } from "@/components/ui";
import { useCategories } from "@/context/CategoriesContext";
import { useTransactions } from "@/context/TransactionsContext";
import { activeInstallments, nearestBillMonth, upcomingBills } from "@/lib/creditCard";
import { formatDate, formatPeriod } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, numeric, withAlpha } from "@/theme";
import type { Wallet } from "@/types/wallet";

type CardBillsSectionProps = {
  wallet: Wallet;
};

// Rincian kartu kredit / paylater di halaman wallet (migrasi 17):
// 1. "Upcoming bills": perkiraan tagihan per bulan (bulan terdekat = Due now).
// 2. "Installments": cicilan yang masih berjalan, diketuk -> buka transaksinya.
// Semua angkanya dihitung oleh fungsi murni di src/lib/creditCard.ts (ada test-nya);
// komponen ini hanya menampilkan.
export function CardBillsSection({ wallet }: CardBillsSectionProps) {
  const styles = useStyles();
  const { transactions, cardCharges } = useTransactions();
  const { categories } = useCategories();

  const today = new Date();
  const currentMonth = nearestBillMonth(today, wallet.dueDay);
  const bills = upcomingBills(wallet, cardCharges, today);
  const installments = activeInstallments(transactions, wallet.id, wallet.dueDay, today);

  // Judul cicilan: catatan kalau ada, kalau tidak nama kategorinya.
  function installmentTitle(note: string | null, categoryId: number | null): string {
    if (note) return note;
    return categories.find((category) => category.id === categoryId)?.name ?? "Installment";
  }

  return (
    <Card style={styles.card}>
      <Text style={styles.heading}>Upcoming bills</Text>
      {bills.length === 0 ? (
        <Text style={styles.muted}>Nothing to pay right now.</Text>
      ) : (
        bills.map((bill) => (
          <View key={bill.month} style={styles.row}>
            <View style={styles.left}>
              <Text style={styles.title}>
                {bill.dueDate ? formatDate(bill.dueDate) : formatPeriod(bill.month)}
              </Text>
              {bill.month === currentMonth && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Due now</Text>
                </View>
              )}
            </View>
            <Text style={styles.amount}>{formatRupiah(bill.amount)}</Text>
          </View>
        ))
      )}

      {installments.length > 0 && (
        <>
          <Text style={[styles.heading, styles.secondHeading]}>Installments</Text>
          {installments.map((item) => (
            <Pressable
              key={item.transactionId}
              style={({ pressed }) => [styles.installment, pressed && styles.pressed]}
              onPress={() => router.push(`/transaction/${item.transactionId}`)}
            >
              <View style={styles.row}>
                <Text style={[styles.title, styles.left]} numberOfLines={1}>
                  {installmentTitle(item.note, item.categoryId)}
                </Text>
                <Text style={styles.amount}>
                  {formatRupiah(item.amount)} · {item.months}x
                </Text>
              </View>
              <Text style={styles.muted}>
                {formatRupiah(item.perMonth)}/mo ·{" "}
                {item.current === 0
                  ? `starts ${formatPeriod(item.firstMonth)}`
                  : `${item.current} of ${item.months} · ends ${formatPeriod(item.lastMonth)}`}
              </Text>
            </Pressable>
          ))}
        </>
      )}
    </Card>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  card: {
    marginBottom: spacing.lg,
  },
  heading: {
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  secondHeading: {
    marginTop: spacing.lg,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  left: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  title: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  amount: {
    ...numeric,
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
  },
  muted: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: withAlpha(colors.primary, 0.16),
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.primary,
  },
  installment: {
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  pressed: {
    opacity: 0.6,
  },
}));
