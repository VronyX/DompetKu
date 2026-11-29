import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useDebts } from "@/context/DebtsContext";
import { totalRemaining } from "@/lib/debts";
import { formatRupiah } from "@/lib/formatRupiah";

// Kartu ringkas di beranda: total piutang & hutang yang belum lunas. Ditekan -> halaman Hutang.
export function DebtsCard() {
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

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  pressed: {
    opacity: 0.7,
  },
  title: {
    fontSize: 14,
    color: "#6B7280",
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
    color: "#6B7280",
  },
  amount: {
    marginTop: 2,
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },
  receivable: {
    color: "#059669",
  },
  payable: {
    color: "#DC2626",
  },
});
