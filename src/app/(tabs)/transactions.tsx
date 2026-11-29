import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

import { FabMenu } from "@/components/FabMenu";
import { TransactionItem } from "@/components/TransactionItem";
import { useTransactions } from "@/context/TransactionsContext";
import { useTransactionLabels } from "@/hooks/useTransactionLabels";
import { formatMonthYear, formatWeekday } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import {
  groupByDay,
  groupByMonth,
  listMonths,
  monthKey,
  sumIncomeExpense,
  type DaySection,
} from "@/lib/transactionMonths";
import { makeStyles, useTheme } from "@/theme";
import type { Transaction } from "@/types/transaction";

// Tab Transactions (UI-2): semua transaksi, satu halaman per bulan.
// Geser kiri/kanan = ganti bulan. Caranya: FlatList HORIZONTAL dengan pagingEnabled
// (berhenti tepat per halaman selebar layar), mirip carousel di web. Di dalam tiap halaman
// ada FlatList VERTIKAL berisi satu kartu per tanggal (UI-4b).
export default function TransactionsTab() {
  const { colors } = useTheme();
  const styles = useStyles();
  // Lebar layar. Dipakai sebagai lebar satu halaman bulan (dan ikut berubah kalau HP diputar).
  const { width } = useWindowDimensions();
  const { transactions } = useTransactions();
  const listRef = useRef<FlatList<string>>(null);

  // useMemo: dihitung ulang hanya kalau daftar transaksi berubah, bukan setiap render
  // (mis. saat ganti bulan). Mirip computed/cached property.
  const months = useMemo(() => listMonths(transactions, new Date()), [transactions]);
  const byMonth = useMemo(() => groupByMonth(transactions), [transactions]);

  // Yang disimpan adalah KUNCI bulan ("2026-11"), bukan nomor urut. Kalau ditambah transaksi
  // di bulan yang lebih lama, daftar bulan bertambah di depan dan nomor urut bergeser,
  // tapi bulan yang sedang dilihat tetap sama.
  const [selected, setSelected] = useState(() => monthKey(new Date()));
  const foundIndex = months.indexOf(selected);
  const index = foundIndex === -1 ? months.length - 1 : foundIndex;

  // Dipanggil saat geseran berhenti: posisi scroll / lebar layar = halaman ke berapa.
  function handleSwipeEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const page = Math.round(event.nativeEvent.contentOffset.x / width);
    const key = months[page];
    if (key) setSelected(key);
  }

  // Tombol panah ‹ ›.
  function goTo(page: number) {
    if (page < 0 || page >= months.length) return;
    setSelected(months[page]);
    listRef.current?.scrollToIndex({ index: page, animated: true });
  }

  return (
    <View style={styles.screen}>
      <View style={styles.monthBar}>
        <Pressable onPress={() => goTo(index - 1)} disabled={index === 0} hitSlop={12}>
          <Ionicons
            name="chevron-back"
            size={24}
            color={index === 0 ? colors.textSubtle : colors.primary}
          />
        </Pressable>
        <Text style={styles.monthTitle}>{formatMonthYear(months[index])}</Text>
        <Pressable
          onPress={() => goTo(index + 1)}
          disabled={index === months.length - 1}
          hitSlop={12}
        >
          <Ionicons
            name="chevron-forward"
            size={24}
            color={index === months.length - 1 ? colors.textSubtle : colors.primary}
          />
        </Pressable>
      </View>

      <FlatList
        // key: kalau bulan PERTAMA berubah (ada transaksi di bulan yang lebih lama), list dibuat
        // ulang supaya initialScrollIndex dipakai lagi dan tetap menampilkan bulan yang dipilih.
        key={months[0]}
        ref={listRef}
        data={months}
        keyExtractor={(key) => key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={index}
        // getItemLayout: memberi tahu FlatList ukuran tiap halaman tanpa harus mengukurnya.
        // Wajib supaya initialScrollIndex & scrollToIndex bisa langsung lompat ke halaman jauh.
        getItemLayout={(_, page) => ({ length: width, offset: width * page, index: page })}
        // Hanya halaman di sekitar yang sedang dilihat yang dirender (hemat memori).
        windowSize={3}
        initialNumToRender={1}
        onMomentumScrollEnd={handleSwipeEnd}
        renderItem={({ item }) => (
          <MonthPage width={width} transactions={byMonth[item] ?? []} />
        )}
      />

      {/* FAB menu yang sama dengan Dashboard. Paling akhir supaya tampil di atas list. */}
      <FabMenu />
    </View>
  );
}

type MonthPageProps = {
  width: number;
  transactions: Transaction[];
};

// Satu halaman bulan: ringkasan pemasukan/pengeluaran + satu kartu per tanggal.
// Dulu SectionList (judul hari + baris-baris lepas). Sekarang FlatList biasa yang tiap itemnya
// = SATU HARI, supaya judul hari dan transaksinya bisa dibungkus dalam satu kartu.
// Isinya paling banyak ~31 kartu per bulan, jadi tetap ringan.
function MonthPage({ width, transactions }: MonthPageProps) {
  const styles = useStyles();
  const days = useMemo(() => groupByDay(transactions), [transactions]);
  const totals = sumIncomeExpense(transactions);

  return (
    <FlatList
      style={{ width }}
      contentContainerStyle={styles.pageContent}
      data={days}
      keyExtractor={(section) => section.day}
      ListHeaderComponent={
        <View style={styles.summary}>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>Income</Text>
            <Text style={[styles.summaryAmount, styles.income]}>
              {formatRupiah(totals.income)}
            </Text>
          </View>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>Expense</Text>
            <Text style={[styles.summaryAmount, styles.expense]}>
              {formatRupiah(totals.expense)}
            </Text>
          </View>
          <View style={styles.summaryCell}>
            <Text style={styles.summaryLabel}>Net</Text>
            <Text style={styles.summaryAmount}>
              {formatRupiah(totals.income - totals.expense)}
            </Text>
          </View>
        </View>
      }
      renderItem={({ item }) => <DayCard section={item} />}
      ListEmptyComponent={<Text style={styles.emptyText}>No transactions this month.</Text>}
    />
  );
}

// Kartu satu tanggal:
//   27  Friday             -45.000   <- total bersih hari itu (pemasukan − pengeluaran)
//       November 2026
//   ─────────────────────────────
//   (ikon) Food & Drink    -Rp25.000
//          kopi · BCA
function DayCard({ section }: { section: DaySection }) {
  const styles = useStyles();
  const { getWalletName, getCategory } = useTransactionLabels();
  // "2026-11-27" -> tanggal lokal. new Date(y, m - 1, d): bulan di JavaScript mulai dari 0.
  const [year, month, day] = section.day.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  // Aturan sama dengan ringkasan bulan: transfer & hutang tidak ikut dihitung.
  const { income, expense } = sumIncomeExpense(section.data);
  const net = income - expense;

  return (
    <View style={styles.dayCard}>
      <View style={styles.dayHeader}>
        <Text style={styles.dayNumber}>{day}</Text>
        <View style={styles.dayNames}>
          <Text style={styles.weekday}>{formatWeekday(date)}</Text>
          <Text style={styles.monthYear}>{formatMonthYear(section.day.slice(0, 7))}</Text>
        </View>
        <Text style={styles.dayNet}>
          {net > 0 ? "+" : ""}
          {formatRupiah(net)}
        </Text>
      </View>
      {section.data.map((item) => (
        <View key={item.id}>
          <View style={styles.rowSeparator} />
          <TransactionItem
            variant="day"
            transaction={item}
            walletName={getWalletName(item.walletId)}
            toWalletName={item.toWalletId !== null ? getWalletName(item.toWalletId) : null}
            category={getCategory(item.categoryId)}
            onPress={() => router.push({ pathname: "/transaction/[id]", params: { id: item.id } })}
          />
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  monthBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  monthTitle: {
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.text,
  },
  pageContent: {
    padding: spacing.lg,
    paddingBottom: 96, // ruang supaya transaksi terakhir tidak tertutup tombol FAB
  },
  summary: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryCell: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  summaryAmount: {
    marginTop: 2,
    fontSize: fontSize.sm,
    fontWeight: "700",
    color: colors.text,
  },
  income: {
    color: colors.income,
  },
  expense: {
    color: colors.expense,
  },
  dayCard: {
    marginTop: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    // overflow hidden: baris transaksi (berlatar putih) ikut terpotong mengikuti sudut kartu.
    overflow: "hidden",
  },
  dayHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  dayNumber: {
    // Lebar tetap supaya kolom nama hari sejajar antara tanggal 1 digit dan 2 digit.
    minWidth: 40,
    fontSize: 30,
    fontWeight: "600",
    color: colors.text,
  },
  dayNames: {
    flex: 1,
  },
  weekday: {
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.text,
  },
  monthYear: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  dayNet: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
  },
  rowSeparator: {
    height: 1,
    backgroundColor: colors.divider,
  },
  emptyText: {
    marginTop: spacing.xl,
    textAlign: "center",
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
}));
