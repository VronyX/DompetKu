import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { CurrencyBadge } from "@/components/CurrencyPicker";
import { useForeignHoldings } from "@/context/ForeignHoldingsContext";
import { HIDDEN_AMOUNT } from "@/hooks/useHideBalances";
import { currencyName } from "@/lib/currencies";
import { formatRupiah } from "@/lib/formatRupiah";
import { formatForeignAmount } from "@/lib/fxRates";
import { makeStyles, numeric, useTheme } from "@/theme";

// Bagian valas di Dashboard (Tahap 14). Hanya tampil kalau ada valas.
// Susunannya sama dengan bagian Wallets: judul + kartu kecil per valas yang bisa digeser.
// Sengaja TERPISAH dari Total balance: nilainya ikut naik-turun dengan kurs.
// - Judul (kanan: total ≈ Rp) -> halaman Foreign Currency (kurs, refresh).
// - Kartu -> halaman ubah valas itu.
export function ForeignCurrencyCard({ hideAmounts }: { hideAmounts: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { holdings, totalIdr, valueInIdr } = useForeignHoldings();

  if (holdings.length === 0) return null;

  return (
    <>
      <View style={styles.header}>
        <Text style={styles.title}>Foreign currency</Text>
        <Pressable
          onPress={() => router.push("/foreign-currency")}
          hitSlop={8}
          style={styles.totalLink}
          accessibilityRole="button"
          accessibilityLabel="Open foreign currency"
        >
          <Text style={styles.total} numberOfLines={1}>
            {hideAmounts ? HIDDEN_AMOUNT : `≈ ${formatRupiah(totalIdr)}`}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.primary} />
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.row}
      >
        {holdings.map((holding) => {
          const value = valueInIdr(holding);
          return (
            <Pressable
              key={holding.id}
              android_ripple={{ color: colors.primaryTint }}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              onPress={() => router.push({ pathname: "/holding/[id]", params: { id: holding.id } })}
              accessibilityRole="button"
            >
              <View style={styles.cardHeader}>
                <CurrencyBadge code={holding.currency} />
                <View style={styles.nameColumn}>
                  <Text style={styles.code} numberOfLines={1}>
                    {holding.currency}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {holding.note ?? currencyName(holding.currency)}
                  </Text>
                </View>
              </View>
              <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
                {hideAmounts
                  ? HIDDEN_AMOUNT
                  : formatForeignAmount(holding.amount, holding.currency, { useSymbol: true })}
              </Text>
              <Text style={styles.idr} numberOfLines={1}>
                {hideAmounts
                  ? HIDDEN_AMOUNT
                  : value !== null
                    ? `≈ ${formatRupiah(value)}`
                    : "No rate yet"}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </>
  );
}

// Ukuran & jarak sengaja sama dengan bagian Wallets di Dashboard (WalletCard, lebar 200).
const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
  },
  totalLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    flexShrink: 1,
  },
  total: {
    ...numeric,
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.primary,
  },
  // Margin negatif + padding: kartu bisa digeser sampai tepi layar (sama seperti Wallets).
  scroll: {
    marginHorizontal: -spacing.lg,
    marginBottom: spacing.xl,
  },
  row: {
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
  },
  card: {
    width: 200,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  cardPressed: {
    opacity: 0.9,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
  },
  nameColumn: {
    flex: 1,
  },
  code: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
  },
  sub: {
    marginTop: 1,
    fontSize: 12,
    color: colors.textMuted,
  },
  amount: {
    ...numeric,
    marginTop: spacing.md + 2,
    fontSize: fontSize.xl + 2,
    fontWeight: "700",
    color: colors.text,
  },
  idr: {
    ...numeric,
    marginTop: spacing.xs,
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
}));
