import { router, useLocalSearchParams } from "expo-router";
import { Alert, Text, View } from "react-native";

import { TransactionForm } from "@/components/TransactionForm";
import { Button } from "@/components/ui";
import { useDebts } from "@/context/DebtsContext";
import { useTransactions } from "@/context/TransactionsContext";
import { findPaidByPartner } from "@/lib/debts";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles } from "@/theme";

// Halaman "Ubah Transaksi", mis. /transaction/7. Polanya sama dengan wallet/[id].tsx.
export default function EditTransaction() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const transactionId = Number(id);

  const { transactions, updateTransaction, archiveTransaction, archivePaidByPair } =
    useTransactions();
  const { debts } = useDebts();
  const transaction = transactions.find((t) => t.id === transactionId);
  // Fee milik transaksi ini (hanya ada kalau transaksinya transfer berbiaya, migrasi 15).
  const feeTransaction = transactions.find((t) => t.feeForId === transactionId);

  if (!transaction) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>Transaction not found.</Text>
      </View>
    );
  }

  // Baris fee tidak diubah sendiri, supaya selalu cocok dengan transfernya
  // (dompet, tanggal, nominal fee diatur dari form transfer).
  if (transaction.feeForId !== null) {
    const transferId = transaction.feeForId;
    return (
      <View style={styles.notFound}>
        <Text style={styles.feeText}>
          This is the fee of a transfer. Change or delete it from the transfer itself.
        </Text>
        <Button
          title="Open Transfer"
          onPress={() => router.replace(`/transaction/${transferId}`)}
          style={styles.footerButton}
        />
      </View>
    );
  }

  // "Paid by someone else" (expense + debt_in berpasangan): dikunci juga. Kalau hanya satu baris
  // yang diubah, keduanya tidak lagi sama besar dan saldo dompet ikut berubah.
  // Yang bisa: hapus pasangannya sekaligus, atau buka catatan hutangnya.
  const partner = findPaidByPartner(transaction, transactions);
  if (partner !== null && transaction.debtId !== null) {
    const debtId = transaction.debtId;
    const expense = transaction.type === "expense" ? transaction : partner;
    const debtIn = transaction.type === "debt_in" ? transaction : partner;
    const personName = debts.find((d) => d.id === debtId)?.personName ?? "someone else";

    const confirmDeletePair = () =>
      Alert.alert(
        "Delete this purchase?",
        `The ${formatRupiah(expense.amount)} expense and what you owe ${personName} for it are both removed.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              await archivePaidByPair(expense.id, debtIn.id, debtId);
              router.back();
            },
          },
        ],
      );

    return (
      <View style={styles.notFound}>
        <Text style={styles.feeText}>
          Paid by {personName}: {formatRupiah(expense.amount)}
          {expense.note ? ` (${expense.note})` : ""}.{" "}
          {"The expense and the debt are saved together, so they can't be edited separately. " +
            "If something is wrong, delete it and record it again."}
        </Text>
        <Button
          title="Open Debt"
          variant="outline"
          onPress={() => router.replace({ pathname: "/debt/[id]", params: { id: debtId } })}
          style={styles.footerButton}
        />
        <Button title="Delete" variant="danger" onPress={confirmDeletePair} style={styles.pairButton} />
      </View>
    );
  }

  function confirmArchive() {
    Alert.alert("Delete transaction?", "The wallet balance will be recalculated without it.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await archiveTransaction(transactionId);
          router.back();
        },
      },
    ]);
  }

  return (
    <TransactionForm
      initialValue={{
        walletId: transaction.walletId,
        toWalletId: transaction.toWalletId,
        type: transaction.type,
        amount: transaction.amount,
        note: transaction.note,
        categoryId: transaction.categoryId,
        occurredAt: transaction.occurredAt,
        excludeFromReport: transaction.excludeFromReport,
        billMonth: transaction.billMonth,
        installmentMonths: transaction.installmentMonths,
      }}
      initialFee={feeTransaction?.amount ?? null}
      onSubmit={(input, fee) => updateTransaction(transactionId, input, fee)}
      onDelete={confirmArchive}
    />
  );
}

const useStyles = makeStyles(({ colors }) => ({
  notFound: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  notFoundText: {
    fontSize: 16,
    color: colors.textMuted,
  },
  feeText: {
    fontSize: 16,
    color: colors.textMuted,
    textAlign: "center",
    paddingHorizontal: 32,
  },
  footerButton: {
    marginTop: 24,
  },
  pairButton: {
    marginTop: 12,
  },
}));
