import { router, useLocalSearchParams } from "expo-router";
import { Alert, Text, View } from "react-native";

import { CardBillsSection } from "@/components/CardBillsSection";
import { Button } from "@/components/ui";
import { WalletForm } from "@/components/WalletForm";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { cardBill } from "@/lib/creditCard";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles } from "@/theme";

// Halaman "Ubah Dompet". Nama file [id].tsx = route dinamis, mis. /wallet/3
// (mirip route "/wallet/:id" di React Router, atau [HttpGet("{id}")] di .NET).
export default function EditWallet() {
  const styles = useStyles();
  // Parameter dari URL selalu berupa string, jadi diubah ke angka dulu.
  const { id } = useLocalSearchParams<{ id: string }>();
  const walletId = Number(id);

  const { wallets, archiveWallet } = useWallets();
  const { updateWalletWithAdjustment, cardCharges } = useTransactions();
  const wallet = wallets.find((w) => w.id === walletId && !w.isArchived);

  if (!wallet) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>Wallet not found.</Text>
      </View>
    );
  }

  const isCreditCard = wallet.type === "credit_card";
  // Yang diisi ke tombol Pay Bill = tagihan jatuh tempo terdekat saja (migrasi 17), bukan
  // seluruh utang: cicilan & belanja "next month" dibayar di bulannya masing-masing.
  const bill = cardBill(wallet, cardCharges, new Date()).dueNow;

  // Bayar tagihan = TRANSFER dari bank ke kartu kredit (bukan pengeluaran; pengeluarannya
  // sudah tercatat saat belanja pakai kartu). Form transfer dibuka dengan isian awal.
  // router.replace (bukan push): halaman Ubah Dompet diganti form transfer, jadi setelah
  // disimpan langsung kembali ke beranda.
  function payBill() {
    router.replace({
      pathname: "/add-transaction",
      params: {
        type: "transfer",
        toWalletId: walletId.toString(),
        amount: bill > 0 ? bill.toString() : "",
        note: `Pay ${wallet?.name} bill`,
      },
    });
  }

  function confirmArchive() {
    // Alert dengan beberapa tombol = dialog konfirmasi bawaan Android.
    Alert.alert(
      "Delete wallet?",
      `"${wallet?.name}" will be hidden from the list. Its history is kept.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await archiveWallet(walletId);
            router.back();
          },
        },
      ],
    );
  }

  return (
    <WalletForm
      initialValue={{
        name: wallet.name,
        type: wallet.type,
        initialBalance: wallet.initialBalance,
        creditLimit: wallet.creditLimit,
        statementDay: wallet.statementDay,
        dueDay: wallet.dueDay,
        excludeFromTotal: wallet.excludeFromTotal,
      }}
      editingId={walletId}
      currentBalance={wallet.balance}
      onSubmit={(input, adjustment) => updateWalletWithAdjustment(walletId, input, adjustment)}
      // Rincian tagihan & cicilan di paling atas, supaya langsung terlihat saat kartu dibuka.
      top={isCreditCard && <CardBillsSection wallet={wallet} />}
      extra={
        isCreditCard && (
          <Button
            title={bill > 0 ? `Pay Bill (${formatRupiah(bill)})` : "Pay Bill"}
            variant="outline"
            onPress={payBill}
            style={styles.footerButton}
          />
        )
      }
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
  footerButton: {
    marginTop: 24,
  },
}));
