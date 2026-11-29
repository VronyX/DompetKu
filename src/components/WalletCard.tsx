import { Pressable, StyleSheet, Text, View } from "react-native";

import { availableCredit, daysUntil, formatDaysLeft, nextDayOfMonth } from "@/lib/creditCard";
import { formatDayMonth } from "@/lib/dates";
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

// Baris info kartu kredit, mis. "Sisa limit Rp8.500.000 · Jatuh tempo 10 Des (11 hari lagi)".
// Bagian yang datanya belum diisi (limit / jatuh tempo) dilewati saja.
function creditCardInfo(wallet: Wallet): string | null {
  const parts: string[] = [];
  if (wallet.creditLimit !== null) {
    parts.push(`Sisa limit ${formatRupiah(availableCredit(wallet.creditLimit, wallet.balance))}`);
  }
  if (wallet.dueDay !== null) {
    const today = new Date();
    const due = nextDayOfMonth(wallet.dueDay, today);
    parts.push(`Jatuh tempo ${formatDayMonth(due)} (${formatDaysLeft(daysUntil(due, today))})`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

type WalletCardProps = {
  wallet: Wallet;
  onPress?: () => void;
};

export function WalletCard({ wallet, onPress }: WalletCardProps) {
  // Saldo saat ini, dihitung oleh SQL dari saldo awal + transaksi (lihat getAllWallets).
  const balance = wallet.balance;
  const info = wallet.type === "credit_card" ? creditCardInfo(wallet) : null;

  return (
    // Pressable = elemen yang bisa ditekan (seperti <button>/onClick di web).
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} onPress={onPress}>
      <View style={styles.row}>
        <View>
          <Text style={styles.name}>{wallet.name}</Text>
          <Text style={styles.type}>{typeLabels[wallet.type]}</Text>
        </View>
        <Text style={[styles.balance, balance < 0 && styles.negative]}>
          {formatRupiah(balance)}
        </Text>
      </View>
      {info && <Text style={styles.info}>{info}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  row: {
    flexDirection: "row", // default React Native adalah "column"
    justifyContent: "space-between",
    alignItems: "center",
  },
  info: {
    marginTop: 8,
    fontSize: 13,
    color: "#6B7280",
  },
  cardPressed: {
    opacity: 0.7,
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
