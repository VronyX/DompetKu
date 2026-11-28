import { FlatList, StyleSheet, Text, View } from "react-native";

import { WalletCard } from "@/components/WalletCard";
import { dummyWallets } from "@/data/dummyWallets";
import { formatRupiah } from "@/lib/formatRupiah";

export default function Index() {
  // Dompet yang diarsipkan (dihapus) tidak ditampilkan.
  const wallets = dummyWallets.filter((wallet) => !wallet.isArchived);
  const totalBalance = wallets.reduce((sum, wallet) => sum + wallet.initialBalance, 0);

  return (
    <FlatList
      style={styles.screen}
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
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    padding: 16,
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
});
