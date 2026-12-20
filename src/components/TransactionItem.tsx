import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";

import { IconCircle } from "@/components/CategoryIcon";
import { formatDateLabel, fromDbDateTime } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, numeric, useTheme, type Theme } from "@/theme";
import type { Category } from "@/types/category";
import type { Transaction, TransactionType } from "@/types/transaction";

// Judul untuk transaksi yang tidak punya nama kategori (transfer, hutang, atau tanpa kategori).
const typeLabels: Record<TransactionType, string> = {
  expense: "Uncategorized",
  income: "Uncategorized",
  transfer: "Transfer",
  debt_out: "Debt (out)",
  debt_in: "Debt (in)",
};

// Jenis yang menambah uang di dompet (ditampilkan hijau dengan tanda +).
const incomingTypes: TransactionType[] = ["income", "debt_in"];

// Ikon + warna lingkaran di kiri baris, supaya jenis transaksi terbaca sekilas tanpa membaca teks:
// - pengeluaran/pemasukan: ikon & warna kategorinya (tanpa kategori: label abu-abu)
// - transfer: panah bolak-balik, warna transfer (biru)
// - hutang/piutang: panah keluar/masuk, warna warning (oranye), beda dari kategori biasa
function rowIcon(
  type: TransactionType,
  category: Category | null,
  colors: Theme["colors"],
): { icon: string; color: string } {
  switch (type) {
    case "transfer":
      return { icon: "swap-horizontal", color: colors.transfer };
    case "debt_out":
      return { icon: "arrow-up", color: colors.warning };
    case "debt_in":
      return { icon: "arrow-down", color: colors.warning };
    default:
      return category
        ? { icon: category.icon, color: colors.category[category.color] }
        : { icon: "pricetag", color: colors.category.gray };
  }
}

type TransactionItemProps = {
  transaction: Transaction;
  // Nama dompet diberikan oleh halaman (diambil dari WalletsContext berdasarkan walletId).
  walletName: string;
  // Nama dompet tujuan, hanya untuk transfer (null untuk jenis lain).
  toWalletName: string | null;
  // null = tanpa kategori (atau jenis yang memang tidak berkategori: transfer/hutang).
  category: Category | null;
  // Isi baris (judul selalu = rowTitle di bawah):
  // - "recent": keterangan = dompet · tanggal. Dashboard & riwayat hutang (tanggal perlu terlihat).
  // - "day":    keterangan = catatan · dompet. Tab Transactions, di dalam kartu per tanggal,
  //             jadi tanggal tidak perlu diulang di setiap baris.
  variant?: "recent" | "day";
  onPress?: () => void;
};

// Judul baris: nama kategori kalau ada. Transaksi hutang tidak berkategori, tapi catatannya
// berisi nama orangnya ("Lend to Andi"), jadi catatan itulah yang jadi judul.
// Mengembalikan juga apakah catatan sudah dipakai sebagai judul (supaya tidak ditulis dua kali).
function rowTitle(
  transaction: Transaction,
  category: Category | null,
): { title: string; noteUsed: boolean } {
  if (category) return { title: category.name, noteUsed: false };
  const isDebt = transaction.type === "debt_out" || transaction.type === "debt_in";
  if (isDebt && transaction.note) return { title: transaction.note, noteUsed: true };
  return { title: typeLabels[transaction.type], noteUsed: false };
}

export function TransactionItem({
  transaction,
  walletName,
  toWalletName,
  category,
  variant = "recent",
  onPress,
}: TransactionItemProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const isTransfer = transaction.type === "transfer";
  const isIncoming = incomingTypes.includes(transaction.type);
  // amount di database selalu positif; tanda +/- hanya untuk tampilan.
  // Transfer tanpa tanda: uangnya hanya pindah, total uangmu tetap.
  const signedAmount = isTransfer || isIncoming ? transaction.amount : -transaction.amount;
  // Transfer: "BCA → GoPay". Jenis lain: nama dompet saja.
  const walletLabel = isTransfer ? `${walletName} → ${toWalletName ?? "?"}` : walletName;
  const amountStyle = isTransfer ? styles.transfer : isIncoming ? styles.incoming : styles.outgoing;
  const { icon, color } = rowIcon(transaction.type, category, colors);
  const { title, noteUsed } = rowTitle(transaction, category);

  // Bagian keterangan disusun sebagai array lalu digabung " · ", jadi bagian yang kosong
  // (mis. catatan null) otomatis hilang tanpa titik dobel.
  // Cicilan kartu kredit / paylater (migrasi 17): label kecil "3x installment".
  const installmentLabel =
    transaction.installmentMonths > 1 ? `${transaction.installmentMonths}x installment` : null;
  const subtitleParts =
    variant === "day"
      ? [noteUsed ? null : transaction.note, walletLabel, installmentLabel]
      : [walletLabel, installmentLabel, formatDateLabel(fromDbDateTime(transaction.occurredAt))];
  const subtitle = subtitleParts.filter((part) => part).join(" · ");

  return (
    <Pressable style={({ pressed }) => [styles.row, pressed && styles.pressed]} onPress={onPress}>
      <IconCircle icon={icon} color={color} size="lg" />
      {/* flex: 1 supaya teks kiri mengambil sisa ruang dan catatan panjang terpotong rapi */}
      <View style={styles.left}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {/* Di-exclude dari laporan (migrasi 13): ikon mata dicoret + nominal abu-abu, supaya
          terlihat sekilas bahwa transaksi ini tidak ikut total pemasukan/pengeluaran. */}
      <View style={styles.amountColumn}>
        <Text style={[styles.amount, transaction.excludeFromReport ? styles.excluded : amountStyle]}>
          {isIncoming ? "+" : ""}
          {formatRupiah(signedAmount)}
        </Text>
        {transaction.excludeFromReport && (
          <Ionicons name="eye-off-outline" size={14} color={colors.textMuted} />
        )}
      </View>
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
    backgroundColor: colors.surfaceMuted,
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
  amountColumn: {
    alignItems: "flex-end",
    gap: 2,
  },
  amount: {
    ...numeric, // digit sama lebar: nominal di tiap baris rata kanan dengan rapi
    fontSize: 15,
    fontWeight: "700",
  },
  excluded: {
    color: colors.textMuted,
  },
  incoming: {
    color: colors.income,
  },
  // UI2-4: pengeluaran memakai warna teks biasa (dengan tanda "-"), bukan merah.
  // Pengeluaran adalah transaksi paling sering; kalau semuanya merah, daftar terasa "ramai"
  // dan seolah-olah ada masalah. Pemasukan tetap hijau supaya menonjol.
  outgoing: {
    color: colors.text,
  },
  // Transfer tidak menambah/mengurangi total uang, jadi warnanya netral (bukan merah/hijau).
  transfer: {
    color: colors.textSecondary,
  },
}));
