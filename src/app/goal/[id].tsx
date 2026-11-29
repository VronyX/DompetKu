import { router, useLocalSearchParams } from "expo-router";
import { Alert, Pressable, Text, View } from "react-native";

import { formStyles } from "@/components/formStyles";
import { GoalForm } from "@/components/GoalForm";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";

// Halaman "Ubah Target", mis. /goal/2. Polanya sama dengan budget/[id].tsx.
export default function EditGoal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goalId = Number(id);

  const { goals, updateGoal, archiveGoal } = useSavingsGoals();
  const goal = goals.find((g) => g.id === goalId);

  if (!goal) {
    return (
      <View style={[formStyles.screen, { alignItems: "center", justifyContent: "center" }]}>
        <Text style={formStyles.emptyText}>Target tidak ditemukan.</Text>
      </View>
    );
  }

  function confirmArchive() {
    Alert.alert(
      "Hapus target?",
      `Target "${goal?.name}" dihapus. Dompet dan saldonya tetap ada.`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: async () => {
            await archiveGoal(goalId);
            router.back();
          },
        },
      ],
    );
  }

  return (
    <GoalForm
      initialValue={{
        name: goal.name,
        targetAmount: goal.targetAmount,
        targetDate: goal.targetDate,
        isEmergencyFund: goal.isEmergencyFund,
        walletId: goal.walletId,
      }}
      onSubmit={(input) => updateGoal(goalId, input)}
      footer={
        <Pressable style={formStyles.dangerButton} onPress={confirmArchive}>
          <Text style={formStyles.dangerText}>Hapus Target</Text>
        </Pressable>
      }
    />
  );
}
