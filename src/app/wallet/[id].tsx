import { router, useLocalSearchParams } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { WalletForm } from "@/components/WalletForm";
import { useWallets } from "@/context/WalletsContext";
import { outstandingBill } from "@/lib/creditCard";
import { formatRupiah } from "@/lib/formatRupiah";

// Halaman "Ubah Dompet". Nama file [id].tsx = route dinamis, mis. /wallet/3
// (mirip route "/wallet/:id" di React Router, atau [HttpGet("{id}")] di .NET).
export default function EditWallet() {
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
            <Pressable style={styles.payButton} onPress={payBill}>
              <Text style={styles.payText}>
                {bill > 0 ? `Bayar Tagihan (${formatRupiah(bill)})` : "Bayar Tagihan"}
              </Text>
            </Pressable>
          )}
          <Pressable style={styles.archiveButton} onPress={confirmArchive}>
            <Text style={styles.archiveText}>Hapus Dompet</Text>
          </Pressable>
        </>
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
  payButton: {
    marginTop: 24,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#208AEF",
    alignItems: "center",
  },
  payText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#208AEF",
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
