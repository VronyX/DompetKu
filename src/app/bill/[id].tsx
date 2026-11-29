import { router, useLocalSearchParams } from "expo-router";
import { Alert, Text, View } from "react-native";

import { RecurringBillForm } from "@/components/RecurringBillForm";
import { Button } from "@/components/ui";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { makeStyles } from "@/theme";

// Halaman "Ubah Tagihan", mis. /bill/2. Polanya sama dengan wallet/[id].tsx.
export default function EditBill() {
  const styles = useStyles();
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
        <Button
          title="Hapus Tagihan"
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
