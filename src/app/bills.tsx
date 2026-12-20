import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";

import { DatePickerSheet, Screen } from "@/components/ui";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { insufficientBalanceError } from "@/lib/balanceCheck";
import { daysUntil, formatDaysLeft } from "@/lib/creditCard";
import { formatDate, formatDayMonth, formatPeriod, toDbDateTime } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import {
  currentBillOccurrence,
  isPaydayOverrideActive,
  nextPayday,
  toPeriod,
} from "@/lib/safeToSpend";
import { makeStyles, useTheme } from "@/theme";
import type { RecurringBill } from "@/types/recurringBill";

// Halaman "Gajian & Tagihan Rutin": atur tanggal gajian, lihat & bayar tagihan bulanan.
export default function Bills() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { bills, payday, salary, paydayOverride, setPayday, setSalary, setPaydayOverride } =
    useRecurringBills();
  const { wallets } = useWallets();
  const { addTransaction } = useTransactions();

  const [paydayText, setPaydayText] = useState(payday?.toString() ?? "");
  const [paydayError, setPaydayError] = useState<string | null>(null);
  const [salaryInput, setSalaryInput] = useState<number | null>(salary);
  const [salaryError, setSalaryError] = useState<string | null>(null);
  const [isPaydayPickerOpen, setIsPaydayPickerOpen] = useState(false);

  const activeBills = bills.filter((bill) => !bill.isArchived);
  const today = new Date();
  // Override yang tanggalnya sudah lewat dianggap tidak ada (ditampilkan sebagai belum diatur).
  const isOverrideActive = isPaydayOverrideActive(paydayOverride, today);

  async function savePayday() {
    const day = Number(paydayText);
    if (paydayText.trim() === "" || !Number.isInteger(day) || day < 1 || day > 31) {
      setPaydayError("Enter a day from 1 to 31.");
      return;
    }
    setPaydayError(null);
    await setPayday(day);
    Alert.alert("Saved", `Payday: day ${day} of every month.`);
  }

  // Kalender untuk memilih gajian yang diundur. Minimal besok: tanggal hari ini atau
  // sebelumnya tidak ada artinya (override langsung dianggap lewat).
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  // Mulai dari override yang ada, atau dari gajian biasa berikutnya (biasanya tinggal +1 bulan).
  const paydayPickerStart = isOverrideActive ? paydayOverride : nextPayday(payday ?? 1, today);

  function pickPaydayOverride() {
    setIsPaydayPickerOpen(true);
  }

  async function savePaydayOverride(date: Date) {
    setIsPaydayPickerOpen(false);
    await setPaydayOverride(date);
    Alert.alert("Saved", `Next payday moved to ${formatDate(date)}.`);
  }

  async function clearPaydayOverride() {
    await setPaydayOverride(null);
  }

  async function saveSalary() {
    if (salaryInput === null || salaryInput <= 0) {
      setSalaryError("Enter your monthly take-home salary.");
      return;
    }
    setSalaryError(null);
    await setSalary(salaryInput);
    Alert.alert("Saved", `Monthly salary: ${formatRupiah(salaryInput)}.`);
  }

  // Bayar = buat satu transaksi PENGELUARAN yang terhubung ke tagihan & bulannya.
  // Status "sudah dibayar" lalu otomatis terhitung dari transaksi itu (tidak ada kolom "is_paid").
  function confirmPay(bill: RecurringBill) {
    const wallet = wallets.find((w) => w.id === bill.walletId);
    if (!wallet || wallet.isArchived) {
      Alert.alert(
        "Wallet deleted",
        "Edit this bill and choose another wallet to pay from.",
      );
      return;
    }
    // Bank / e-wallet / cash tidak boleh minus.
    const balanceError = insufficientBalanceError(wallet, bill.amount);
    if (balanceError) {
      Alert.alert("Not enough balance", balanceError);
      return;
    }

    const occurrence = currentBillOccurrence(bill, new Date());
    Alert.alert(
      `Pay ${bill.name}?`,
      `Record a ${formatRupiah(bill.amount)} expense from ${wallet.name} ` +
        `for the ${formatPeriod(occurrence.period)} bill.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Pay",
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
                  // Dompet yang di-exclude -> pembayaran juga tidak masuk laporan (migrasi 13).
                  excludeFromReport: wallet.excludeFromTotal,
                },
                { billLink: { recurringBillId: bill.id, billPeriod: occurrence.period } },
              );
            } catch (error) {
              console.error(error);
              Alert.alert("Failed", "The payment couldn't be recorded. Please try again.");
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
      ? `${-days} days overdue (${formatDayMonth(occurrence.dueDate)})`
      : `Due ${formatDayMonth(occurrence.dueDate)} (${formatDaysLeft(days)})`;
    return { text: `${dueText} · ${walletName}`, isOverdue: occurrence.isOverdue };
  }

  return (
    // Pakai Screen (bukan ScrollView sendiri) supaya ikut scroll otomatis saat keyboard muncul.
    <Screen>
      {/* --- Tanggal gajian --- */}
      <Text style={styles.sectionTitle}>Payday</Text>
      <View style={styles.paydayRow}>
        <TextInput
          style={[styles.input, paydayError !== null && styles.inputError]}
          value={paydayText}
          onChangeText={(text) => {
            setPaydayText(text);
            setPaydayError(null);
          }}
          placeholder="e.g. 25"
          placeholderTextColor={colors.textSubtle}
          keyboardType="number-pad"
          maxLength={2}
        />
        <Pressable
          style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
          onPress={savePayday}
        >
          <Text style={styles.smallButtonText}>Save</Text>
        </Pressable>
      </View>
      {paydayError !== null && <Text style={styles.errorText}>{paydayError}</Text>}
      <Text style={styles.hint}>
        You get paid on this day every month. In shorter months, the last day is used.
      </Text>

      {/* --- Gaji diundur sekali (mis. dirapel ke bulan depan) --- */}
      {payday !== null && (
        <>
          <Text style={styles.sectionTitle}>Delayed salary</Text>
          {isOverrideActive ? (
            <View style={styles.paydayRow}>
              <Text style={styles.overrideText}>
                Next payday moved to {formatDate(paydayOverride)}
              </Text>
              <Pressable
                style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
                onPress={pickPaydayOverride}
              >
                <Text style={styles.smallButtonText}>Change</Text>
              </Pressable>
              <Pressable onPress={clearPaydayOverride} hitSlop={8}>
                <Text style={styles.link}>Clear</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
              onPress={pickPaydayOverride}
            >
              <Text style={styles.outlineButtonText}>Set a delayed payday</Text>
            </Pressable>
          )}
          <Text style={styles.hint}>
            For a one-time delay (e.g. this month&apos;s salary is paid together with next
            month&apos;s). Safe to spend counts until that date, and the &quot;Payday?&quot; card
            waits. After that date, your normal payday is used again.
          </Text>
        </>
      )}

      {/* --- Jumlah gaji --- */}
      <Text style={styles.sectionTitle}>Monthly salary</Text>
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
          <Text style={styles.smallButtonText}>Save</Text>
        </Pressable>
      </View>
      {salaryError !== null && <Text style={styles.errorText}>{salaryError}</Text>}
      <Text style={styles.hint}>
        Take-home pay (what reaches your account). Used for the health score and the &quot;Payday?&quot;
        card on the dashboard. You still need to record it as income for your balance to go up.
      </Text>

      {/* --- Daftar tagihan --- */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Recurring bills</Text>
        <Pressable onPress={() => router.push("/add-bill")} hitSlop={8}>
          <Text style={styles.link}>+ Bill</Text>
        </Pressable>
      </View>

      {activeBills.length === 0 ? (
        <Text style={styles.emptyText}>
          No recurring bills yet. Add rent, electricity, subscriptions, etc.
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
                    <Text style={styles.smallButtonText}>Pay</Text>
                  </Pressable>
                </View>
                <Text style={[styles.info, info.isOverdue && styles.overdue]}>{info.text}</Text>
                {isPaidThisMonth && (
                  <Text style={styles.paid}>✓ {formatPeriod(toPeriod(today))} paid</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      )}

      {isPaydayPickerOpen && (
        <DatePickerSheet
          value={paydayPickerStart}
          minimumDate={tomorrow}
          onConfirm={savePaydayOverride}
          onCancel={() => setIsPaydayPickerOpen(false)}
        />
      )}
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, radius }) => ({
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
    borderRadius: radius.sm,
    // UI2-5: gaya "filled" seperti TextField (garis transparan, merah saat error).
    borderWidth: 1.5,
    borderColor: "transparent",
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
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: "transparent",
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
    // UI2-5: tombol kecil jadi "tonal" (aksen transparan). Di halaman ini ada banyak tombol
    // (Save, Change, Pay per tagihan); kalau semuanya berwarna penuh, halaman terasa ramai.
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryTint,
  },
  smallButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.primary,
  },
  pressed: {
    opacity: 0.7,
  },
  outlineButton: {
    alignSelf: "flex-start",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryTint,
  },
  outlineButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.primary,
  },
  overrideText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: colors.warning,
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
    borderRadius: radius.md,
    backgroundColor: colors.surface,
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
