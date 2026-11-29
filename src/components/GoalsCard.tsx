import { router } from "expo-router";
import { Pressable, Text } from "react-native";

import { ProgressBar } from "@/components/ProgressBar";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";
import { useWallets } from "@/context/WalletsContext";
import { formatRupiah } from "@/lib/formatRupiah";
import { goalProgress } from "@/lib/savingsGoal";
import { makeStyles, useTheme } from "@/theme";

// Kartu ringkas di beranda: total semua target tabungan. Ditekan -> halaman Target Tabungan.
export function GoalsCard() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { goals } = useSavingsGoals();
  const { wallets } = useWallets();

  const today = new Date();
  const progresses = goals.map((goal) =>
    goalProgress(
      goal.targetAmount,
      goal.targetDate,
      wallets.find((wallet) => wallet.id === goal.walletId)?.balance ?? 0,
      today,
    ),
  );
  // Tabungan yang melebihi target tidak ikut menutup kekurangan target lain,
  // jadi untuk total dipakai min(terkumpul, target) per target.
  const totalTarget = goals.reduce((sum, goal) => sum + goal.targetAmount, 0);
  const totalSaved = progresses.reduce(
    (sum, progress, index) => sum + Math.min(progress.saved, goals[index].targetAmount),
    0,
  );
  const reachedCount = progresses.filter((progress) => progress.isReached).length;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => router.push("/goals")}
    >
      <Text style={styles.title}>Target Tabungan</Text>
      {goals.length === 0 ? (
        <Text style={styles.empty}>Belum ada target. Ketuk untuk membuat.</Text>
      ) : (
        <>
          <Text style={styles.amount}>
            {formatRupiah(totalSaved)}{" "}
            <Text style={styles.of}>dari {formatRupiah(totalTarget)}</Text>
          </Text>
          <ProgressBar percent={Math.floor((totalSaved * 100) / totalTarget)} color={colors.primary} />
          <Text style={styles.info}>
            {goals.length} target · {reachedCount} tercapai
          </Text>
        </>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    gap: 8,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
  title: {
    fontSize: 14,
    color: colors.textMuted,
  },
  empty: {
    fontSize: 15,
    color: colors.primary,
  },
  amount: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  of: {
    fontSize: 13,
    fontWeight: "400",
    color: colors.textMuted,
  },
  info: {
    fontSize: 13,
    color: colors.textMuted,
  },
}));
