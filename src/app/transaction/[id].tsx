import { router, useLocalSearchParams } from "expo-router";
import { Alert, Text, View } from "react-native";

import { TransactionForm } from "@/components/TransactionForm";
import { Button } from "@/components/ui";
import { useTransactions } from "@/context/TransactionsContext";
import { makeStyles } from "@/theme";

// Halaman "Ubah Transaksi", mis. /transaction/7. Polanya sama dengan wallet/[id].tsx.
export default function EditTransaction() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const transactionId = Number(id);

  const { transactions, updateTransaction, archiveTransaction } = useTransactions();
  const transaction = transactions.find((t) => t.id === transactionId);

  if (!transaction) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>Transaksi tidak ditemukan.</Text>
      </View>
    );
  }

  function confirmArchive() {
    Alert.alert("Hapus transaksi?", "Saldo dompet akan dihitung ulang tanpa transaksi ini.", [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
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
      }}
      onSubmit={(input) => updateTransaction(transactionId, input)}
      footer={
        <Button
          title="Hapus Transaksi"
          variant="danger"
          onPress={confirmArchive}
          style={styles.footerButton}
        />
      }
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
  footerButton: {
    marginTop: 24,
  },
}));
