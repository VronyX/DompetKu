import { router, useLocalSearchParams } from "expo-router";
import { Alert, Text, View } from "react-native";

import { useFormStyles } from "@/components/formStyles";
import { GoalForm } from "@/components/GoalForm";
import { Button } from "@/components/ui";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";

// Halaman "Ubah Target", mis. /goal/2. Polanya sama dengan budget/[id].tsx.
export default function EditGoal() {
  const formStyles = useFormStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const goalId = Number(id);

  const { goals, updateGoal, archiveGoal } = useSavingsGoals();
  const goal = goals.find((g) => g.id === goalId);

  if (!goal) {
    return (
      <View style={[formStyles.screen, { alignItems: "center", justifyContent: "center" }]}>
        <Text style={formStyles.emptyText}>Goal not found.</Text>
      </View>
    );
  }

  function confirmArchive() {
    Alert.alert(
      "Delete goal?",
      `The "${goal?.name}" goal will be deleted. The wallet and its balance are kept.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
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
        <Button
          title="Delete Goal"
          variant="danger"
          onPress={confirmArchive}
          style={{ marginTop: 24 }}
        />
      }
    />
  );
}
