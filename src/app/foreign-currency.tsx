import { router } from "expo-router";
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { useForeignHoldings } from "@/context/ForeignHoldingsContext";
import { currencyName } from "@/lib/currencies";
import { formatDate } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { formatForeignAmount, formatRate } from "@/lib/fxRates";
import { fromDateOnly } from "@/lib/savingsGoal";
import { makeStyles, numeric, useTheme } from "@/theme";

// Halaman "Foreign Currency" (Tahap 14): daftar valas + nilainya dalam rupiah.
// Tarik layar ke bawah (pull-to-refresh) = ambil kurs terbaru.
export default function ForeignCurrency() {
  const { colors } = useTheme();
  const styles = useStyles();
  const {
    holdings,
    rates,
    isRefreshing,
    totalIdr,
    missingRateCount,
    valueInIdr,
    refreshRates,
  } = useForeignHoldings();

  // Tanggal kurs yang dipakai: yang paling baru di antara mata uang yang dipegang.
  // "YYYY-MM-DD" bisa dibandingkan sebagai teks.
  const rateDate = holdings
    .map((holding) => rates[holding.currency]?.rateDate)
    .filter((date): date is string => date !== undefined)
    .reduce<string | null>((latest, date) => (latest === null || date > latest ? date : latest), null);

  async function handleRefresh() {
    const ok = await refreshRates();
    if (!ok) {
      Alert.alert(
        "Couldn't update rates",
        "Check your internet connection. The last saved rates are still used.",
      );
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      // RefreshControl = spinner bawaan "tarik untuk refresh" (seperti di aplikasi Android lain).
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          colors={[colors.primary]}
          progressBackgroundColor={colors.surface}
        />
      }
    >
      {holdings.length > 0 && (
        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>Total in rupiah</Text>
          <Text style={styles.summaryAmount} numberOfLines={1} adjustsFontSizeToFit>
            ≈ {formatRupiah(totalIdr)}
          </Text>
          <Text style={styles.info}>
            {rateDate !== null
              ? `Rates as of ${formatDate(fromDateOnly(rateDate))} · pull down to refresh`
              : "No rates yet · pull down to refresh"}
          </Text>
          {missingRateCount > 0 && (
            <Text style={styles.warning}>
              {missingRateCount} item{missingRateCount > 1 ? "s" : ""} without a rate yet, not counted.
            </Text>
          )}
          <Text style={styles.info}>
            Counted in net worth only, not in Total balance or Safe to spend.
          </Text>
        </View>
      )}

      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Holdings</Text>
        <Pressable onPress={() => router.push("/add-holding")} hitSlop={8}>
          <Text style={styles.link}>+ Currency</Text>
        </Pressable>
      </View>

      {holdings.length === 0 ? (
        <Text style={styles.emptyText}>
          No foreign currency yet. Tap &quot;+ Currency&quot; to track cash like SGD or MYR. Its value
          in rupiah follows the latest daily exchange rate.
        </Text>
      ) : (
        <View style={styles.list}>
          {holdings.map((holding) => {
            const value = valueInIdr(holding);
            const rate = rates[holding.currency];
            return (
              <Pressable
                key={holding.id}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                onPress={() => router.push({ pathname: "/holding/[id]", params: { id: holding.id } })}
              >
                <View style={styles.cardRow}>
                  <Text style={styles.amount}>
                    {formatForeignAmount(holding.amount, holding.currency)}
                  </Text>
                  <Text style={styles.idr}>
                    {value !== null ? `≈ ${formatRupiah(value)}` : "No rate yet"}
                  </Text>
                </View>
                <Text style={styles.info}>
                  {currencyName(holding.currency)}
                  {holding.note !== null && ` · ${holding.note}`}
                </Text>
                {rate !== undefined && (
                  <Text style={styles.info}>
                    1 {holding.currency} = {formatRate(rate.idrPerUnit)}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: 48,
  },
  summary: {
    gap: spacing.xs,
    marginBottom: spacing.xl,
  },
  summaryLabel: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  summaryAmount: {
    ...numeric,
    fontSize: fontSize.display,
    fontWeight: "700",
    color: colors.text,
  },
  headerRow: {
    marginBottom: spacing.sm,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.text,
  },
  link: {
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.primary,
  },
  emptyText: {
    marginTop: spacing.sm,
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
  list: {
    gap: spacing.md,
  },
  card: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.7,
  },
  cardRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  amount: {
    ...numeric,
    flexShrink: 1,
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.text,
  },
  idr: {
    ...numeric,
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  info: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  warning: {
    fontSize: fontSize.xs,
    fontWeight: "600",
    color: colors.warning,
  },
}));
