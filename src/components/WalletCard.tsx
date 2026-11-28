import { StyleSheet, Text, View } from "react-native";

import { formatRupiah } from "@/lib/formatRupiah";
import type { Wallet, WalletType } from "@/types/wallet";

// Label Indonesia untuk tiap jenis dompet.
// Record<WalletType, string> memaksa kita mengisi SEMUA jenis; kalau ada yang lupa, TypeScript error.
const typeLabels: Record<WalletType, string> = {
  bank: "Bank",
  ewallet: "E-Wallet",
  cash: "Tunai",
  credit_card: "Kartu Kredit",
};

type WalletCardProps = {
  wallet: Wallet;
};

export function WalletCard({ wallet }: WalletCardProps) {
  // Tahap 1 belum ada transaksi, jadi saldo = saldo awal.
  const balance = wallet.initialBalance;

  return (
    <View style={styles.card}>
      <View>
        <Text style={styles.name}>{wallet.name}</Text>
        <Text style={styles.type}>{typeLabels[wallet.type]}</Text>
      </View>
      <Text style={[styles.balance, balance < 0 && styles.negative]}>
        {formatRupiah(balance)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row", // default React Native adalah "column"
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
  type: {
    marginTop: 2,
    fontSize: 13,
    color: "#6B7280",
  },
  balance: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  negative: {
    color: "#DC2626",
  },
});
