import { router, useLocalSearchParams } from "expo-router";
import { Alert, Text, View } from "react-native";

import { Button } from "@/components/ui";
import { WalletForm } from "@/components/WalletForm";
import { useWallets } from "@/context/WalletsContext";
import { outstandingBill } from "@/lib/creditCard";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles } from "@/theme";

// Halaman "Ubah Dompet". Nama file [id].tsx = route dinamis, mis. /wallet/3
// (mirip route "/wallet/:id" di React Router, atau [HttpGet("{id}")] di .NET).
export default function EditWallet() {
  const styles = useStyles();
  // Parameter dari URL selalu berupa string, jadi diubah ke angka dulu.
  const { id } = useLocalSearchParams<{ id: string }>();
  const walletId = Number(id);

  const { wallets, updateWallet, archiveWallet } = useWallets();
  const wallet = wallets.find((w) => w.id === walletId && !w.isArchived);

  if (!wallet) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>Dompet tidak ditemukan.</Text>
      </View>
    );
  }

  const isCreditCard = wallet.type === "credit_card";
  const bill = outstandingBill(wallet.balance);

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
        note: `Bayar tagihan ${wallet?.name}`,
      },
    });
  }

  function confirmArchive() {
    // Alert dengan beberapa tombol = dialog konfirmasi bawaan Android.
    Alert.alert(
      "Hapus dompet?",
      `"${wallet?.name}" akan disembunyikan dari daftar. Data lamanya tetap disimpan.`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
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
      }}
      editingId={walletId}
      currentBalance={wallet.balance}
      onSubmit={(input) => updateWallet(walletId, input)}
      footer={
        <>
          {isCreditCard && (
            <Button
              title={bill > 0 ? `Bayar Tagihan (${formatRupiah(bill)})` : "Bayar Tagihan"}
              variant="outline"
              onPress={payBill}
              style={styles.footerButton}
            />
          )}
          <Button
            title="Hapus Dompet"
            variant="danger"
            onPress={confirmArchive}
            style={styles.footerButton}
          />
        </>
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
