import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { useDebts } from "@/context/DebtsContext";
import { totalRemaining } from "@/lib/debts";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles } from "@/theme";

// Kartu ringkas di beranda: total piutang & hutang yang belum lunas. Ditekan -> halaman Hutang.
export function DebtsCard() {
  const styles = useStyles();
  const { debts } = useDebts();
  const receivable = totalRemaining(debts, "receivable");
  const payable = totalRemaining(debts, "payable");

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => router.push("/debts")}
    >
      <Text style={styles.title}>Hutang & Piutang · Split Bill</Text>
      <View style={styles.row}>
        <View style={styles.cell}>
          <Text style={styles.label}>Piutang (orang ke saya)</Text>
          <Text style={[styles.amount, styles.receivable]}>{formatRupiah(receivable)}</Text>
        </View>
        <View style={styles.cell}>
          <Text style={styles.label}>Hutang (saya)</Text>
          <Text style={[styles.amount, payable > 0 && styles.payable]}>
            {formatRupiah(payable)}
          </Text>
        </View>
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
  row: {
    marginTop: 8,
    flexDirection: "row",
    gap: 12,
  },
  cell: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    color: colors.textMuted,
  },
  amount: {
    marginTop: 2,
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  receivable: {
    color: colors.success,
  },
  payable: {
    color: colors.danger,
  },
}));
