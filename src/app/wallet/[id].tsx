import { router, useLocalSearchParams } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { WalletForm } from "@/components/WalletForm";
import { useWallets } from "@/context/WalletsContext";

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
      }}
      editingId={walletId}
      onSubmit={(input) => updateWallet(walletId, input)}
      footer={
        <Pressable style={styles.archiveButton} onPress={confirmArchive}>
          <Text style={styles.archiveText}>Hapus Dompet</Text>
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
