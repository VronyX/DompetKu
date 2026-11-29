import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ProgressBar } from "@/components/ProgressBar";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";
import { useWallets } from "@/context/WalletsContext";
import { formatDate } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { fromDateOnly, goalProgress } from "@/lib/savingsGoal";
import type { SavingsGoal } from "@/types/savingsGoal";
import type { Wallet } from "@/types/wallet";

// Warna bar target tabungan: biru selama berjalan, hijau kalau tercapai.
const GOAL_COLOR = "#208AEF";
const REACHED_COLOR = "#059669";

// Halaman "Target Tabungan".
export default function Goals() {
  const { goals } = useSavingsGoals();
  const { wallets } = useWallets();

  const today = new Date();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Target</Text>
        <Pressable onPress={() => router.push("/add-goal")} hitSlop={8}>
          <Text style={styles.link}>+ Target</Text>
        </Pressable>
      </View>

      {goals.length === 0 ? (
        <Text style={styles.emptyText}>
          Belum ada target tabungan. Buat dompet khusus tabungan, lalu tekan &quot;+ Target&quot;.
        </Text>
      ) : (
        <View style={styles.list}>
          {goals.map((goal) => (
            <GoalItem
              key={goal.id}
              goal={goal}
              wallet={wallets.find((wallet) => wallet.id === goal.walletId)}
              today={today}
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

type GoalItemProps = {
  goal: SavingsGoal;
  // undefined hanya kalau datanya rusak; dompet yang diarsipkan tetap ada di WalletsContext.
  wallet: Wallet | undefined;
  today: Date;
};

function GoalItem({ goal, wallet, today }: GoalItemProps) {
  const progress = goalProgress(goal.targetAmount, goal.targetDate, wallet?.balance ?? 0, today);
  const isWalletGone = wallet === undefined || wallet.isArchived;

  // Keterangan di bawah bar.
  let info: string;
  if (progress.isReached) info = "🎉 Target tercapai!";
  else if (progress.isOverdue) info = `Tenggat lewat, kurang ${formatRupiah(progress.remaining)}`;
  else if (progress.perMonth !== null)
    info = `Kurang ${formatRupiah(progress.remaining)} · nabung ${formatRupiah(progress.perMonth)}/bulan`;
  else info = `Kurang ${formatRupiah(progress.remaining)}`;

  // Menabung = transfer ke dompet tabungan. Form transaksi dibuka dengan isian awal
  // (pola yang sama dengan tombol "Bayar Tagihan" kartu kredit).
  function openDeposit() {
    router.push({
      pathname: "/add-transaction",
      params: { type: "transfer", toWalletId: goal.walletId, note: `Tabungan ${goal.name}` },
    });
  }

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => router.push({ pathname: "/goal/[id]", params: { id: goal.id } })}
    >
      <View style={styles.cardRow}>
        <Text style={styles.goalName}>
          {goal.name}
          {goal.isEmergencyFund && <Text style={styles.badge}>  🛟 Dana darurat</Text>}
        </Text>
        <Text style={styles.percent}>{progress.percent}%</Text>
      </View>
      <Text style={styles.amountText}>
        {formatRupiah(progress.saved)} dari {formatRupiah(goal.targetAmount)}
      </Text>
      <ProgressBar
        percent={progress.percent}
        color={progress.isReached ? REACHED_COLOR : GOAL_COLOR}
      />
      <Text style={[styles.info, progress.isOverdue && styles.overdue]}>{info}</Text>
      <Text style={styles.info}>
        {wallet?.name ?? "?"}
        {goal.targetDate !== null && ` · tenggat ${formatDate(fromDateOnly(goal.targetDate))}`}
      </Text>
      {isWalletGone ? (
        <Text style={styles.overdue}>Dompetnya sudah dihapus. Ubah target dan pilih dompet lain.</Text>
      ) : (
        !progress.isReached && (
          <Pressable
            style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
            onPress={openDeposit}
          >
            <Text style={styles.smallButtonText}>+ Isi tabungan</Text>
          </Pressable>
        )
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  headerRow: {
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  link: {
    fontSize: 16,
    fontWeight: "600",
    color: "#208AEF",
  },
  emptyText: {
    marginTop: 8,
    fontSize: 15,
    color: "#6B7280",
  },
  list: {
    gap: 12,
  },
  card: {
    gap: 6,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  pressed: {
    opacity: 0.7,
  },
  cardRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  goalName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
  badge: {
    fontSize: 12,
    fontWeight: "600",
    color: "#059669",
  },
  percent: {
    fontSize: 15,
    fontWeight: "700",
    color: "#208AEF",
  },
  amountText: {
    fontSize: 14,
    color: "#374151",
  },
  info: {
    fontSize: 13,
    color: "#6B7280",
  },
  overdue: {
    fontSize: 13,
    fontWeight: "600",
    color: "#DC2626",
  },
  smallButton: {
    marginTop: 6,
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: "#208AEF",
  },
  smallButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
