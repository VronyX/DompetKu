import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

import { ProgressBar } from "@/components/ProgressBar";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";
import { useWallets } from "@/context/WalletsContext";
import { formatRupiah } from "@/lib/formatRupiah";
import { goalProgress } from "@/lib/savingsGoal";

// Kartu ringkas di beranda: total semua target tabungan. Ditekan -> halaman Target Tabungan.
export function GoalsCard() {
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
          <ProgressBar percent={Math.floor((totalSaved * 100) / totalTarget)} color="#208AEF" />
          <Text style={styles.info}>
            {goals.length} target · {reachedCount} tercapai
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  pressed: {
    opacity: 0.7,
  },
  title: {
    fontSize: 14,
    color: "#6B7280",
  },
  empty: {
    fontSize: 15,
    color: "#208AEF",
  },
  amount: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },
  of: {
    fontSize: 13,
    fontWeight: "400",
    color: "#6B7280",
  },
  info: {
    fontSize: 13,
    color: "#6B7280",
  },
});
