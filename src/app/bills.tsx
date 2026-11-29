import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { daysUntil, formatDaysLeft } from "@/lib/creditCard";
import { formatDayMonth, formatPeriod, toDbDateTime } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import { currentBillOccurrence, toPeriod } from "@/lib/safeToSpend";
import { makeStyles, useTheme } from "@/theme";
import type { RecurringBill } from "@/types/recurringBill";

// Halaman "Gajian & Tagihan Rutin": atur tanggal gajian, lihat & bayar tagihan bulanan.
export default function Bills() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { bills, payday, salary, setPayday, setSalary } = useRecurringBills();
  const { wallets } = useWallets();
  const { addTransaction } = useTransactions();

  const [paydayText, setPaydayText] = useState(payday?.toString() ?? "");
  const [paydayError, setPaydayError] = useState<string | null>(null);
  const [salaryInput, setSalaryInput] = useState<number | null>(salary);
  const [salaryError, setSalaryError] = useState<string | null>(null);

  const activeBills = bills.filter((bill) => !bill.isArchived);
  const today = new Date();

  async function savePayday() {
    const day = Number(paydayText);
    if (paydayText.trim() === "" || !Number.isInteger(day) || day < 1 || day > 31) {
      setPaydayError("Isi tanggal 1 sampai 31.");
      return;
    }
    setPaydayError(null);
    await setPayday(day);
    Alert.alert("Tersimpan", `Tanggal gajian: setiap tanggal ${day}.`);
  }

  async function saveSalary() {
    if (salaryInput === null || salaryInput <= 0) {
      setSalaryError("Isi gaji bersih per bulan.");
      return;
    }
    setSalaryError(null);
    await setSalary(salaryInput);
    Alert.alert("Tersimpan", `Gaji per bulan: ${formatRupiah(salaryInput)}.`);
  }

  // Bayar = buat satu transaksi PENGELUARAN yang terhubung ke tagihan & bulannya.
  // Status "sudah dibayar" lalu otomatis terhitung dari transaksi itu (tidak ada kolom "is_paid").
  function confirmPay(bill: RecurringBill) {
    const wallet = wallets.find((w) => w.id === bill.walletId);
    if (!wallet || wallet.isArchived) {
      Alert.alert(
        "Dompet sudah dihapus",
        "Ubah tagihan ini dan pilih dompet lain untuk membayar.",
      );
      return;
    }

    const occurrence = currentBillOccurrence(bill, new Date());
    Alert.alert(
      `Bayar ${bill.name}?`,
      `Catat pengeluaran ${formatRupiah(bill.amount)} dari ${wallet.name} ` +
        `untuk tagihan ${formatPeriod(occurrence.period)}.`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Bayar",
          onPress: async () => {
            try {
              await addTransaction(
                {
                  walletId: wallet.id,
                  toWalletId: null,
                  type: "expense",
                  amount: bill.amount,
                  note: bill.name,
                  categoryId: bill.categoryId,
                  occurredAt: toDbDateTime(new Date()),
                },
                { recurringBillId: bill.id, billPeriod: occurrence.period },
              );
            } catch (error) {
              console.error(error);
              Alert.alert("Gagal", "Pembayaran tidak bisa dicatat. Coba lagi.");
            }
          },
        },
      ],
    );
  }

  // Keterangan di bawah nama tagihan, mis. "Jatuh tempo 5 Des (6 hari lagi) · BCA".
  function billInfo(bill: RecurringBill): { text: string; isOverdue: boolean } {
    const occurrence = currentBillOccurrence(bill, today);
    const walletName = wallets.find((w) => w.id === bill.walletId)?.name ?? "?";
    const days = daysUntil(occurrence.dueDate, today);
    const dueText = occurrence.isOverdue
      ? `Terlambat ${-days} hari (${formatDayMonth(occurrence.dueDate)})`
      : `Jatuh tempo ${formatDayMonth(occurrence.dueDate)} (${formatDaysLeft(days)})`;
    return { text: `${dueText} · ${walletName}`, isOverdue: occurrence.isOverdue };
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* --- Tanggal gajian --- */}
      <Text style={styles.sectionTitle}>Tanggal gajian</Text>
      <View style={styles.paydayRow}>
        <TextInput
          style={[styles.input, paydayError !== null && styles.inputError]}
          value={paydayText}
          onChangeText={(text) => {
            setPaydayText(text);
            setPaydayError(null);
          }}
          placeholder="Mis. 25"
          placeholderTextColor={colors.textSubtle}
          keyboardType="number-pad"
          maxLength={2}
        />
        <Pressable
          style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
          onPress={savePayday}
        >
          <Text style={styles.smallButtonText}>Simpan</Text>
        </Pressable>
      </View>
      {paydayError !== null && <Text style={styles.errorText}>{paydayError}</Text>}
      <Text style={styles.hint}>
        Gajian setiap bulan di tanggal ini. Kalau bulannya lebih pendek, dipakai hari terakhir.
      </Text>

      {/* --- Jumlah gaji --- */}
      <Text style={styles.sectionTitle}>Gaji per bulan</Text>
      <View style={styles.paydayRow}>
        <View style={[styles.amountRow, salaryError !== null && styles.inputError]}>
          <Text style={styles.prefix}>Rp</Text>
          <TextInput
            style={styles.amountInput}
            value={formatRupiahInput(salaryInput)}
            onChangeText={(text) => {
              setSalaryInput(parseRupiahInput(text));
              setSalaryError(null);
            }}
            placeholder="0"
            placeholderTextColor={colors.textSubtle}
            keyboardType="number-pad"
          />
        </View>
        <Pressable
          style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
          onPress={saveSalary}
        >
          <Text style={styles.smallButtonText}>Simpan</Text>
        </Pressable>
      </View>
      {salaryError !== null && <Text style={styles.errorText}>{salaryError}</Text>}
      <Text style={styles.hint}>
        Gaji bersih (yang masuk rekening). Dipakai untuk skor kesehatan dan tombol &quot;Gaji
        masuk&quot; di beranda. Gajinya tetap perlu dicatat sebagai pemasukan supaya saldo bertambah.
      </Text>

      {/* --- Daftar tagihan --- */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Tagihan rutin</Text>
        <Pressable onPress={() => router.push("/add-bill")} hitSlop={8}>
          <Text style={styles.link}>+ Tagihan</Text>
        </Pressable>
      </View>

      {activeBills.length === 0 ? (
        <Text style={styles.emptyText}>
          Belum ada tagihan rutin. Tambahkan kos, listrik, langganan, dll.
        </Text>
      ) : (
        <View style={styles.list}>
          {activeBills.map((bill) => {
            const info = billInfo(bill);
            const isPaidThisMonth = bill.paidPeriods.includes(toPeriod(today));
            return (
              <Pressable
                key={bill.id}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                onPress={() =>
                  router.push({ pathname: "/bill/[id]", params: { id: bill.id } })
                }
              >
                <View style={styles.cardRow}>
                  <View style={styles.cardText}>
                    <Text style={styles.billName}>{bill.name}</Text>
                    <Text style={styles.billAmount}>{formatRupiah(bill.amount)}</Text>
                  </View>
                  <Pressable
                    style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
                    onPress={() => confirmPay(bill)}
                  >
                    <Text style={styles.smallButtonText}>Bayar</Text>
                  </Pressable>
                </View>
                <Text style={[styles.info, info.isOverdue && styles.overdue]}>{info.text}</Text>
                {isPaidThisMonth && (
                  <Text style={styles.paid}>✓ {formatPeriod(toPeriod(today))} sudah dibayar</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  sectionTitle: {
    marginTop: 8,
    marginBottom: 8,
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  headerRow: {
    marginTop: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  link: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.primary,
  },
  paydayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  input: {
    width: 100,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    fontSize: 16,
    color: colors.text,
  },
  inputError: {
    borderColor: colors.danger,
  },
  amountRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  prefix: {
    marginRight: 6,
    fontSize: 16,
    fontWeight: "600",
    color: colors.textMuted,
  },
  amountInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  errorText: {
    marginTop: 4,
    fontSize: 13,
    color: colors.danger,
  },
  hint: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textMuted,
  },
  smallButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  smallButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.onPrimary,
  },
  pressed: {
    opacity: 0.7,
  },
  emptyText: {
    marginTop: 8,
    fontSize: 15,
    color: colors.textMuted,
  },
  list: {
    gap: 12,
  },
  card: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardText: {
    flex: 1,
    marginRight: 12,
  },
  billName: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  billAmount: {
    marginTop: 2,
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  info: {
    marginTop: 8,
    fontSize: 13,
    color: colors.textMuted,
  },
  overdue: {
    color: colors.danger,
    fontWeight: "600",
  },
  paid: {
    marginTop: 4,
    fontSize: 13,
    color: colors.success,
  },
}));
