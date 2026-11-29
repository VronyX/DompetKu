import { router } from "expo-router";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { WalletCard } from "@/components/WalletCard";
import { useWallets } from "@/context/WalletsContext";
import { formatRupiah } from "@/lib/formatRupiah";

export default function Index() {
  // Data diambil dari Context. Saat form menambah dompet, halaman ini otomatis render ulang.
  const { wallets: allWallets } = useWallets();
  // Dompet yang diarsipkan (dihapus) tidak ditampilkan.
  const wallets = allWallets.filter((wallet) => !wallet.isArchived);
  const totalBalance = wallets.reduce((sum, wallet) => sum + wallet.initialBalance, 0);

  return (
    <View style={styles.screen}>
      <FlatList
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        data={wallets}
        keyExtractor={(wallet) => wallet.id.toString()}
        renderItem={({ item }) => <WalletCard wallet={item} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View style={styles.summary}>
            <Text style={styles.summaryLabel}>Total Saldo</Text>
            <Text style={styles.summaryAmount}>{formatRupiah(totalBalance)}</Text>
          </View>
        }
      />

      {/* router.push() = pindah halaman dari kode (seperti navigate("/...") di React Router).
          Halaman baru ditumpuk di atas, jadi tombol back akan kembali ke sini. */}
      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={() => router.push("/add-wallet")}
      >
        <Text style={styles.fabText}>+ Tambah Dompet</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    padding: 16,
    paddingBottom: 96, // ruang supaya kartu terakhir tidak tertutup tombol
  },
  separator: {
    height: 12,
  },
  summary: {
    marginBottom: 16,
    padding: 20,
    borderRadius: 16,
    backgroundColor: "#208AEF",
  },
  summaryLabel: {
    fontSize: 14,
    color: "#DBEAFE",
  },
  summaryAmount: {
    marginTop: 4,
    fontSize: 28,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  // Tombol melayang (floating action button) di pojok kanan bawah.
  fab: {
    position: "absolute",
    right: 16,
    bottom: 24,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 28,
    backgroundColor: "#208AEF",
    elevation: 4, // bayangan di Android
  },
  fabPressed: {
    opacity: 0.7,
  },
  fabText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
