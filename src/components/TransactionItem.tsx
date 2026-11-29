import { Pressable, Text, View } from "react-native";

import { formatDateLabel, fromDbDateTime } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles } from "@/theme";
import type { Transaction, TransactionType } from "@/types/transaction";

const typeLabels: Record<TransactionType, string> = {
  expense: "Pengeluaran",
  income: "Pemasukan",
  transfer: "Transfer",
  // Dipakai hanya kalau catatan kosong. Transaksi hutang dari Tahap 9 selalu punya catatan
  // otomatis ("Pinjamkan ke Andi", dll.), jadi label ini dibuat umum.
  debt_out: "Hutang/piutang (keluar)",
  debt_in: "Hutang/piutang (masuk)",
};

// Jenis yang menambah uang di dompet (ditampilkan hijau dengan tanda +).
const incomingTypes: TransactionType[] = ["income", "debt_in"];

type TransactionItemProps = {
  transaction: Transaction;
  // Nama dompet diberikan oleh halaman (diambil dari WalletsContext berdasarkan walletId).
  walletName: string;
  // Nama dompet tujuan, hanya untuk transfer (null untuk jenis lain).
  toWalletName: string | null;
  // null = tanpa kategori (tidak ditampilkan).
  categoryName: string | null;
  onPress?: () => void;
};

export function TransactionItem({
  transaction,
  walletName,
  toWalletName,
  categoryName,
  onPress,
}: TransactionItemProps) {
  const styles = useStyles();
  const isTransfer = transaction.type === "transfer";
  const isIncoming = incomingTypes.includes(transaction.type);
  // amount di database selalu positif; tanda +/- hanya untuk tampilan.
  // Transfer tanpa tanda: uangnya hanya pindah, total uangmu tetap.
  const signedAmount = isTransfer || isIncoming ? transaction.amount : -transaction.amount;
  // Transfer: "BCA → GoPay". Jenis lain: nama dompet saja.
  const walletLabel = isTransfer ? `${walletName} → ${toWalletName ?? "?"}` : walletName;
  const amountStyle = isTransfer ? styles.transfer : isIncoming ? styles.incoming : styles.outgoing;

  return (
    <Pressable style={({ pressed }) => [styles.row, pressed && styles.pressed]} onPress={onPress}>
      {/* flex: 1 supaya teks kiri mengambil sisa ruang dan catatan panjang terpotong rapi */}
      <View style={styles.left}>
        <Text style={styles.title} numberOfLines={1}>
          {transaction.note ?? typeLabels[transaction.type]}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {walletLabel}
          {categoryName ? ` · ${categoryName}` : ""} ·{" "}
          {formatDateLabel(fromDbDateTime(transaction.occurredAt))}
        </Text>
      </View>
      <Text style={[styles.amount, amountStyle]}>
        {isIncoming ? "+" : ""}
        {formatRupiah(signedAmount)}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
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
    color: colors.text,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    color: colors.textMuted,
  },
  amount: {
    fontSize: 15,
    fontWeight: "700",
  },
  incoming: {
    color: colors.income,
  },
  outgoing: {
    color: colors.danger,
  },
  transfer: {
    color: colors.textMuted,
  },
}));
