import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";

import { DateField } from "@/components/DateField";
import { useFormStyles } from "@/components/formStyles";
import { TransactionItem } from "@/components/TransactionItem";
import { AmountField, Button, Card, Chip, ChipRow, Field, Screen } from "@/components/ui";
import { WalletPicker } from "@/components/WalletPicker";
import { useDebts } from "@/context/DebtsContext";
import { useTransactions, type OverpayChoice } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { getTransactionsByDebt } from "@/db/transactions";
import { insufficientBalanceError } from "@/lib/balanceCheck";
import { toDbDateTime } from "@/lib/dates";
import { isSettled, splitPayment } from "@/lib/debts";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles } from "@/theme";
import type { Transaction } from "@/types/transaction";

// Halaman "Detail Hutang", mis. /debt/3: ringkasan, riwayat, form pelunasan, tombol hapus.
export default function DebtDetail() {
  const formStyles = useFormStyles();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const debtId = Number(id);

  const db = useSQLiteContext();
  const { debts, forgiveRemaining, cancelForgiven } = useDebts();
  const { wallets } = useWallets();
  const { addDebtPayment, archiveDebt } = useTransactions();
  const debt = debts.find((d) => d.id === debtId);
  const activeWallets = wallets.filter((wallet) => !wallet.isArchived);

  // Riwayat dibaca langsung dari database (bukan dari TransactionsContext), karena context
  // hanya memuat 50 transaksi terbaru; pinjaman lama bisa saja tidak ada di sana.
  const [history, setHistory] = useState<Transaction[]>([]);

  // Kenapa `debts` ada di dependency? Setiap kali ada transaksi yang berubah (bayar, ubah, hapus),
  // TransactionsContext memuat ulang daftar hutang -> `debts` jadi array BARU -> efek ini jalan
  // lagi -> riwayat ikut segar. Jadi tidak perlu tombol "refresh".
  useEffect(() => {
    getTransactionsByDebt(db, debtId).then(setHistory);
  }, [db, debtId, debts]);

  const [amount, setAmount] = useState<number | null>(null);
  const [walletId, setWalletId] = useState<number | null>(null);
  const [occurredAt, setOccurredAt] = useState(new Date());
  // Hanya dipakai kalau nominal > sisa: kelebihannya dicatat sebagai apa.
  const [overpay, setOverpay] = useState<OverpayChoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!debt || debt.isArchived) {
    return (
      <View style={[formStyles.screen, styles.center]}>
        <Text style={formStyles.emptyText}>Debt not found.</Text>
      </View>
    );
  }

  const settled = isSettled(debt);
  const isReceivable = debt.direction === "receivable";
  // Dompet default untuk pelunasan = dompet transaksi pertama (kalau masih aktif).
  const defaultWalletId = activeWallets.some((w) => w.id === history[0]?.walletId)
    ? history[0].walletId
    : null;
  // Nilai yang ditampilkan: isian user, atau default kalau belum diisi.
  // (Default tidak dimasukkan ke useState karena riwayat baru datang SETELAH render pertama.)
  const shownAmount = amount ?? debt.remaining;
  const shownWalletId = walletId ?? defaultWalletId;
  const { extra } = splitPayment(debt.remaining, shownAmount);

  // Teks pilihan kelebihan bayar, tergantung arah hutang.
  const overpayOptions: { value: OverpayChoice; label: string }[] = isReceivable
    ? [
        { value: "keep", label: "Income (keep it)" },
        { value: "new_debt", label: `I'll pay ${debt.personName} back later` },
      ]
    : [
        { value: "keep", label: "Expense (no need to pay back)" },
        { value: "new_debt", label: `${debt.personName} pays it back later` },
      ];

  function getWalletName(id: number): string {
    return wallets.find((wallet) => wallet.id === id)?.name ?? "?";
  }

  async function savePayment() {
    if (!debt) return;
    if (shownAmount <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }
    if (extra > 0 && overpay === null) {
      setError(`Choose how to record the extra ${formatRupiah(extra)}.`);
      return;
    }
    if (shownWalletId === null) {
      setError("Choose a wallet.");
      return;
    }
    // Membayar hutang saya = uang keluar -> bank / e-wallet / cash tidak boleh minus.
    const payWallet = activeWallets.find((w) => w.id === shownWalletId);
    if (!isReceivable && payWallet) {
      const balanceError = insufficientBalanceError(payWallet, shownAmount);
      if (balanceError) {
        setError(balanceError);
        return;
      }
    }
    setError(null);
    setIsSaving(true);
    try {
      await addDebtPayment(
        debt,
        { walletId: shownWalletId, amount: shownAmount, occurredAt: toDbDateTime(occurredAt) },
        extra > 0 && overpay !== null ? overpay : undefined,
      );
      // Kosongkan form; nominal kembali ke default (= sisa terbaru).
      setAmount(null);
      setOverpay(null);
    } catch (err) {
      console.error(err);
      Alert.alert("Couldn't save", "The payment couldn't be recorded. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  function confirmForgive() {
    if (!debt) return;
    const title = isReceivable ? "Forgive the remaining amount?" : "Remaining debt forgiven?";
    const message = isReceivable
      ? `${debt.personName} no longer owes the remaining ${formatRupiah(debt.remaining)}; it counts as settled.`
      : `You don't need to pay ${debt.personName} the remaining ${formatRupiah(debt.remaining)}; it counts as settled.`;
    Alert.alert(title, `${message} Wallet balances don't change.`, [
      { text: "Cancel", style: "cancel" },
      { text: isReceivable ? "Forgive" : "Yes, settled", onPress: () => forgiveRemaining(debt) },
    ]);
  }

  function confirmArchive() {
    Alert.alert(
      "Delete this debt?",
      "All lending and repayment transactions in it are deleted too, and wallet balances are recalculated. " +
        "If it's already settled, there's no need to delete it.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await archiveDebt(debtId);
            router.back();
          },
        },
      ],
    );
  }

  return (
    <Screen>
      {/* --- Ringkasan --- */}
      <Card>
        <Text style={styles.kind}>{isReceivable ? "Receivable" : "Debt"}</Text>
        <Text style={styles.person}>{debt.personName}</Text>
        {debt.note && <Text style={styles.note}>{debt.note}</Text>}
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>{isReceivable ? "Lent" : "Borrowed"}</Text>
          <Text style={styles.summaryValue}>{formatRupiah(debt.principal)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Paid</Text>
          <Text style={styles.summaryValue}>{formatRupiah(debt.paid)}</Text>
        </View>
        {debt.forgiven > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              {isReceivable ? "Forgiven" : "Waived"}{" "}
              <Text style={styles.link} onPress={() => cancelForgiven(debt.id)}>
                (undo)
              </Text>
            </Text>
            <Text style={styles.summaryValue}>{formatRupiah(debt.forgiven)}</Text>
          </View>
        )}
        <View style={styles.summaryRow}>
          <Text style={styles.remainingLabel}>Remaining</Text>
          <Text style={[styles.remainingValue, settled && styles.settled]}>
            {settled ? "Settled ✓" : formatRupiah(debt.remaining)}
          </Text>
        </View>
      </Card>

      {/* --- Form pelunasan: hanya kalau belum lunas --- */}
      {!settled && (
        <>
          <Text style={formStyles.sectionTitle}>
            {isReceivable ? `Receive payment from ${debt.personName}` : "Pay debt"}
          </Text>
          <AmountField
            label="Amount"
            hint="You can pay in installments (part of it), or more than what's left if the amount isn't exact."
            value={shownAmount}
            onChange={(value) => {
              // Dikosongkan -> 0 (bukan null), supaya tidak langsung kembali ke default.
              setAmount(value ?? 0);
              setError(null);
            }}
          />

          {/* --- Kelebihan bayar: hanya muncul kalau nominal > sisa --- */}
          {extra > 0 && (
            <>
              <Field label={`Record the extra ${formatRupiah(extra)} as`}>
                <ChipRow>
                  {overpayOptions.map((option) => (
                    <Chip
                      key={option.value}
                      label={option.label}
                      selected={option.value === overpay}
                      onPress={() => {
                        setOverpay(option.value);
                        setError(null);
                      }}
                    />
                  ))}
                </ChipRow>
              </Field>
            </>
          )}

          <Field label={isReceivable ? "Received into" : "Paid from"}>
            <WalletPicker
              wallets={activeWallets}
              value={shownWalletId}
              onChange={(id) => {
                setWalletId(id);
                setError(null);
              }}
            />
          </Field>

          <Field label="Date">
            <DateField value={occurredAt} onChange={setOccurredAt} />
          </Field>

          {error !== null && <Text style={formStyles.errorText}>{error}</Text>}

          <Button
            title={isSaving ? "Saving..." : "Record Payment"}
            onPress={savePayment}
            disabled={isSaving}
            style={styles.payButton}
          />

          {/* Kurang bayar tapi dianggap lunas: tanpa transaksi, saldo tidak berubah. */}
          <Pressable style={styles.forgiveButton} onPress={confirmForgive}>
            <Text style={styles.link}>
              {isReceivable ? "Forgive remaining" : "Waive remaining"} {formatRupiah(debt.remaining)}
            </Text>
          </Pressable>
        </>
      )}

      {/* --- Riwayat --- */}
      <Text style={formStyles.sectionTitle}>History</Text>
      <View style={styles.history}>
        {/* Hanya baris hutang (debt_in / debt_out). Expense dari "Paid by someone else" disembunyikan:
            baris debt_in pasangannya ("Paid by Andi (...)") sudah menjelaskan isinya. */}
        {history
          .filter((transaction) => transaction.type === "debt_in" || transaction.type === "debt_out")
          .map((transaction) => (
            <TransactionItem
              key={transaction.id}
              transaction={transaction}
              walletName={getWalletName(transaction.walletId)}
              toWalletName={null}
              category={null}
              onPress={() =>
                router.push({ pathname: "/transaction/[id]", params: { id: transaction.id } })
              }
            />
          ))}
      </View>

      <Button
        title="Delete Debt"
        variant="danger"
        onPress={confirmArchive}
        style={styles.deleteButton}
      />
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  kind: {
    fontSize: 13,
    color: colors.textMuted,
  },
  person: {
    marginTop: 2,
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
  },
  note: {
    marginTop: 2,
    fontSize: 14,
    color: colors.textSecondary,
  },
  summaryRow: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summaryLabel: {
    fontSize: 14,
    color: colors.textMuted,
  },
  summaryValue: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  remainingLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  remainingValue: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  settled: {
    color: colors.success,
  },
  link: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.primary,
  },
  payButton: {
    marginTop: 20,
  },
  forgiveButton: {
    marginTop: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  deleteButton: {
    marginTop: 24,
  },
  history: {
    gap: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
}));
