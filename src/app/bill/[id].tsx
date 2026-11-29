import { router, useLocalSearchParams } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { RecurringBillForm } from "@/components/RecurringBillForm";
import { useRecurringBills } from "@/context/RecurringBillsContext";

// Halaman "Ubah Tagihan", mis. /bill/2. Polanya sama dengan wallet/[id].tsx.
export default function EditBill() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const billId = Number(id);

  const { bills, updateBill, archiveBill } = useRecurringBills();
  const bill = bills.find((b) => b.id === billId && !b.isArchived);

  if (!bill) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>Tagihan tidak ditemukan.</Text>
      </View>
    );
  }

  function confirmArchive() {
    Alert.alert(
      "Hapus tagihan?",
      `"${bill?.name}" tidak akan ditagih lagi. Transaksi pembayaran lama tetap tersimpan.`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: async () => {
            await archiveBill(billId);
            router.back();
          },
        },
      ],
    );
  }

  return (
    <RecurringBillForm
      initialValue={{
        name: bill.name,
        amount: bill.amount,
        dueDay: bill.dueDay,
        walletId: bill.walletId,
        categoryId: bill.categoryId,
      }}
      onSubmit={(input) => updateBill(billId, input)}
      footer={
        <Pressable style={styles.archiveButton} onPress={confirmArchive}>
          <Text style={styles.archiveText}>Hapus Tagihan</Text>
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
