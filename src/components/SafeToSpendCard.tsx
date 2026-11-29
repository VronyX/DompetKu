import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";
import { useWallets } from "@/context/WalletsContext";
import { formatDaysLeft } from "@/lib/creditCard";
import { formatDayMonth } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { computeSafeToSpend } from "@/lib/safeToSpend";
import { makeStyles } from "@/theme";

// Kartu "Aman dibelanjakan sampai gajian" di beranda. Ditekan -> halaman Gajian & Tagihan.
// Komponen ini hanya MENAMPILKAN; semua hitungannya ada di computeSafeToSpend (fungsi murni + test).
export function SafeToSpendCard() {
  const styles = useStyles();
  const { wallets } = useWallets();
  const { bills, payday } = useRecurringBills();
  const { goals } = useSavingsGoals();

  const openBills = () => router.push("/bills");

  // Belum atur tanggal gajian -> ajak user mengaturnya dulu.
  if (payday === null) {
    return (
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        onPress={openBills}
      >
        <Text style={styles.title}>Aman dibelanjakan</Text>
        <Text style={styles.info}>
          Atur tanggal gajian & tagihan rutin untuk melihat berapa yang aman dipakai sampai gajian.
        </Text>
      </Pressable>
    );
  }

  // Dihitung ulang setiap render. Murah (datanya sedikit), dan otomatis ikut berubah saat
  // saldo/tagihan berubah, karena wallets & bills berasal dari context.
  // Dompet target tabungan tidak ikut dihitung (Tahap 10b).
  const goalWalletIds = goals.map((goal) => goal.walletId);
  const result = computeSafeToSpend(wallets, bills, payday, new Date(), goalWalletIds);
  const isShort = result.safeAmount < 0;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={openBills}
    >
      <Text style={styles.title}>
        Aman dibelanjakan sampai gajian ({formatDayMonth(result.payday)},{" "}
        {formatDaysLeft(result.daysLeft)})
      </Text>
      <Text style={[styles.amount, isShort && styles.negative]}>
        {formatRupiah(result.safeAmount)}
      </Text>
      <Text style={[styles.info, isShort && styles.negative]}>
        {isShort
          ? "Uang tidak cukup untuk tagihan sebelum gajian."
          : `± ${formatRupiah(result.perDay)} / hari`}
      </Text>

      {/* Rincian: dari mana angka di atas berasal. */}
      <View style={styles.breakdown}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Uang siap pakai (tanpa kartu kredit)</Text>
          <Text style={styles.rowValue}>{formatRupiah(result.spendable)}</Text>
        </View>
        {result.reserved !== 0 && (
          <Text style={styles.rowLabel}>
            Tabungan {formatRupiah(result.reserved)} tidak dihitung (untuk target tabungan).
          </Text>
        )}
        {/* key pakai index: nama tagihan bisa kembar, dan daftar ini tidak diubah urutannya. */}
        {result.dueItems.map((item, index) => (
          <View key={index} style={styles.row}>
            <Text style={styles.rowLabel}>
              {item.kind === "credit_card" ? "Tagihan " : ""}
              {item.name} ({formatDayMonth(item.dueDate)})
            </Text>
            <Text style={styles.rowValue}>-{formatRupiah(item.amount)}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
  title: {
    fontSize: 14,
    color: colors.textMuted,
  },
  amount: {
    marginTop: 4,
    fontSize: 24,
    fontWeight: "700",
    color: colors.success,
  },
  info: {
    marginTop: 2,
    fontSize: 14,
    color: colors.textSecondary,
  },
  negative: {
    color: colors.danger,
  },
  breakdown: {
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 4,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  rowLabel: {
    flex: 1,
    fontSize: 13,
    color: colors.textMuted,
  },
  rowValue: {
    fontSize: 13,
    color: colors.textSecondary,
  },
}));
