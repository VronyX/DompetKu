import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View, type StyleProp, type ViewStyle } from "react-native";

import type { IconName } from "@/components/CategoryIcon";
import { HIDDEN_AMOUNT } from "@/hooks/useHideBalances";
import { availableCredit, daysUntil, formatDaysLeft, nextDayOfMonth } from "@/lib/creditCard";
import { formatDayMonth } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, numeric, useTheme } from "@/theme";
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

// UI2-4: ikon per jenis dompet, supaya jenisnya bisa dikenali sekilas tanpa membaca.
const typeIcons: Record<WalletType, IconName> = {
  bank: "business-outline",
  ewallet: "phone-portrait-outline",
  cash: "cash-outline",
  credit_card: "card-outline",
};

// Baris info kartu kredit, mis. "Available Rp8.500.000 · Due 10 Dec (in 11 days)".
// Bagian yang datanya belum diisi (limit / jatuh tempo) dilewati saja.
// hidden = saldo disembunyikan -> sisa limit juga disembunyikan (itu juga angka uang).
function creditCardInfo(wallet: Wallet, hidden: boolean): string | null {
  const parts: string[] = [];
  if (wallet.creditLimit !== null) {
    const available = availableCredit(wallet.creditLimit, wallet.balance);
    parts.push(`Available ${hidden ? HIDDEN_AMOUNT : formatRupiah(available)}`);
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
  // UI2-4: true = saldo diganti "Rp ••••••" (tombol mata di Dashboard).
  hideBalance?: boolean;
};

// UI2-4: susunan baru. Atas = ikon jenis + nama, bawah = saldo besar.
// Saldo jadi hal yang paling menonjol, karena itulah yang paling sering dicari.
export function WalletCard({ wallet, onPress, style, hideBalance = false }: WalletCardProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  // Saldo saat ini, dihitung oleh SQL dari saldo awal + transaksi (lihat getAllWallets).
  const balance = wallet.balance;
  const info = wallet.type === "credit_card" ? creditCardInfo(wallet, hideBalance) : null;

  return (
    // Pressable = elemen yang bisa ditekan (seperti <button>/onClick di web).
    <Pressable
      android_ripple={{ color: colors.primaryTint }}
      style={({ pressed }) => [styles.card, style, pressed && styles.cardPressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View style={styles.header}>
        <View style={styles.icon}>
          <Ionicons name={typeIcons[wallet.type]} size={16} color={colors.textSecondary} />
        </View>
        <View style={styles.nameColumn}>
          <Text style={styles.name} numberOfLines={1}>
            {wallet.name}
          </Text>
          <Text style={styles.type} numberOfLines={1}>
            {typeLabels[wallet.type]}
            {/* Migrasi 13: saldonya tidak dijumlahkan ke total. */}
            {wallet.excludeFromTotal ? " · Excluded" : ""}
          </Text>
        </View>
      </View>
      <Text
        style={[styles.balance, !hideBalance && balance < 0 && styles.negative]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {hideBalance ? HIDDEN_AMOUNT : formatRupiah(balance)}
      </Text>
      {info && (
        <Text style={styles.info} numberOfLines={2}>
          {info}
        </Text>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  card: {
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: "hidden", // ripple tidak keluar dari sudut bulat
  },
  cardPressed: {
    opacity: 0.9,
  },
  header: {
    flexDirection: "row", // default React Native adalah "column"
    alignItems: "center",
    gap: spacing.sm + 2,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm - 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
  },
  nameColumn: {
    flex: 1, // nama panjang terpotong "..." dan tidak keluar kartu
  },
  name: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
  },
  type: {
    marginTop: 1,
    fontSize: 12,
    color: colors.textMuted,
  },
  balance: {
    ...numeric,
    marginTop: spacing.md + 2,
    fontSize: fontSize.xl + 2,
    fontWeight: "700",
    color: colors.text,
  },
  negative: {
    color: colors.danger,
  },
  info: {
    marginTop: spacing.xs,
    fontSize: fontSize.xs - 1,
    color: colors.textMuted,
  },
}));
