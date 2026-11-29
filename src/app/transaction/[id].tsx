import { router, useLocalSearchParams } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { TransactionForm } from "@/components/TransactionForm";
import { useTransactions } from "@/context/TransactionsContext";

// Halaman "Ubah Transaksi", mis. /transaction/7. Polanya sama dengan wallet/[id].tsx.
export default function EditTransaction() {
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
        <Pressable style={styles.archiveButton} onPress={confirmArchive}>
          <Text style={styles.archiveText}>Hapus Transaksi</Text>
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  notFound: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F4F6",
  },
  notFoundText: {
    fontSize: 16,
    color: "#6B7280",
  },
  archiveButton: {
    marginTop: 24,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DC2626",
    alignItems: "center",
  },
  archiveText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#DC2626",
  },
});
