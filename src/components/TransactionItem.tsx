import { Pressable, StyleSheet, Text, View } from "react-native";

import { formatDateLabel, fromDbDateTime } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import type { Transaction, TransactionType } from "@/types/transaction";

const typeLabels: Record<TransactionType, string> = {
  expense: "Pengeluaran",
  income: "Pemasukan",
  transfer: "Transfer",
  debt_out: "Pinjamkan",
  debt_in: "Terima pinjaman",
};

// Jenis yang menambah uang di dompet (ditampilkan hijau dengan tanda +).
const incomingTypes: TransactionType[] = ["income", "debt_in"];

type TransactionItemProps = {
  transaction: Transaction;
  // Nama dompet diberikan oleh halaman (diambil dari WalletsContext berdasarkan walletId).
  walletName: string;
  // null = tanpa kategori (tidak ditampilkan).
  categoryName: string | null;
  onPress?: () => void;
};

export function TransactionItem({
  transaction,
  walletName,
  categoryName,
  onPress,
}: TransactionItemProps) {
  const isIncoming = incomingTypes.includes(transaction.type);
  // amount di database selalu positif; tanda +/- hanya untuk tampilan.
  const signedAmount = isIncoming ? transaction.amount : -transaction.amount;

  return (
    <Pressable style={({ pressed }) => [styles.row, pressed && styles.pressed]} onPress={onPress}>
      {/* flex: 1 supaya teks kiri mengambil sisa ruang dan catatan panjang terpotong rapi */}
      <View style={styles.left}>
        <Text style={styles.title} numberOfLines={1}>
          {transaction.note ?? typeLabels[transaction.type]}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {walletName}
          {categoryName ? ` · ${categoryName}` : ""} ·{" "}
          {formatDateLabel(fromDbDateTime(transaction.occurredAt))}
        </Text>
      </View>
      <Text style={[styles.amount, isIncoming ? styles.incoming : styles.outgoing]}>
        {isIncoming ? "+" : ""}
        {formatRupiah(signedAmount)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
  },
  pressed: {
    opacity: 0.6,
  },
  left: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: "500",
    color: "#111827",
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    color: "#6B7280",
  },
  amount: {
    fontSize: 15,
    fontWeight: "700",
  },
  incoming: {
    color: "#16A34A",
  },
  outgoing: {
    color: "#DC2626",
  },
});
