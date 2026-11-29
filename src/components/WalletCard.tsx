import { Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { availableCredit, daysUntil, formatDaysLeft, nextDayOfMonth } from "@/lib/creditCard";
import { formatDayMonth } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles } from "@/theme";
import type { Wallet, WalletType } from "@/types/wallet";

// Label Indonesia untuk tiap jenis dompet.
// Record<WalletType, string> memaksa kita mengisi SEMUA jenis; kalau ada yang lupa, TypeScript error.
// Di-export supaya bisa dipakai juga di halaman "Reorder wallets".
export const typeLabels: Record<WalletType, string> = {
  bank: "Bank",
  ewallet: "E-Wallet",
  cash: "Cash",
  credit_card: "Credit Card",
};

// Baris info kartu kredit, mis. "Available Rp8.500.000 · Due 10 Dec (in 11 days)".
// Bagian yang datanya belum diisi (limit / jatuh tempo) dilewati saja.
function creditCardInfo(wallet: Wallet): string | null {
  const parts: string[] = [];
  if (wallet.creditLimit !== null) {
    parts.push(`Available ${formatRupiah(availableCredit(wallet.creditLimit, wallet.balance))}`);
  }
  if (wallet.dueDay !== null) {
    const today = new Date();
    const due = nextDayOfMonth(wallet.dueDay, today);
    parts.push(`Due ${formatDayMonth(due)} (${formatDaysLeft(daysUntil(due, today))})`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

type WalletCardProps = {
  wallet: Wallet;
  onPress?: () => void;
  // UI-3: lebar diatur pemakai (di Dashboard kartunya berjajar ke samping dengan lebar tetap).
  style?: StyleProp<ViewStyle>;
};

export function WalletCard({ wallet, onPress, style }: WalletCardProps) {
  const styles = useStyles();
  // Saldo saat ini, dihitung oleh SQL dari saldo awal + transaksi (lihat getAllWallets).
  const balance = wallet.balance;
  const info = wallet.type === "credit_card" ? creditCardInfo(wallet) : null;

  return (
    // Pressable = elemen yang bisa ditekan (seperti <button>/onClick di web).
    <Pressable
      style={({ pressed }) => [styles.card, style, pressed && styles.cardPressed]}
      onPress={onPress}
    >
      <View style={styles.row}>
        <View style={styles.nameColumn}>
          <Text style={styles.name} numberOfLines={1}>
            {wallet.name}
          </Text>
          <Text style={styles.type}>
            {typeLabels[wallet.type]}
            {/* Migrasi 13: saldonya tidak dijumlahkan ke total. */}
            {wallet.excludeFromTotal ? " · Excluded" : ""}
          </Text>
        </View>
        <Text style={[styles.balance, balance < 0 && styles.negative]}>
          {formatRupiah(balance)}
        </Text>
      </View>
      {info && (
        <Text style={styles.info} numberOfLines={2}>
          {info}
        </Text>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: "row", // default React Native adalah "column"
    justifyContent: "space-between",
    alignItems: "center",
  },
  nameColumn: {
    flex: 1, // nama panjang terpotong "..." dan tidak menabrak saldo
    marginRight: 8,
  },
  info: {
    marginTop: 8,
    fontSize: 13,
    color: colors.textMuted,
  },
  cardPressed: {
    opacity: 0.7,
  },
  name: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  type: {
    marginTop: 2,
    fontSize: 13,
    color: colors.textMuted,
  },
  balance: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  negative: {
    color: colors.danger,
  },
}));
