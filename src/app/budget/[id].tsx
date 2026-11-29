import { router, useLocalSearchParams } from "expo-router";
import { Alert, Text, View } from "react-native";

import { BudgetForm } from "@/components/BudgetForm";
import { Button } from "@/components/ui";
import { useFormStyles } from "@/components/formStyles";
import { useBudgets } from "@/context/BudgetsContext";
import { useCategories } from "@/context/CategoriesContext";

// Halaman "Ubah Budget", mis. /budget/2. Polanya sama dengan bill/[id].tsx.
export default function EditBudget() {
  const formStyles = useFormStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const budgetId = Number(id);

  const { budgets, updateBudget, archiveBudget } = useBudgets();
  const { categories } = useCategories();
  // `budgets` hanya berisi budget aktif, jadi tidak perlu cek isArchived.
  const budget = budgets.find((b) => b.id === budgetId);

  if (!budget) {
    return (
      <View style={[formStyles.screen, { alignItems: "center", justifyContent: "center" }]}>
        <Text style={formStyles.emptyText}>Budget not found.</Text>
      </View>
    );
  }

  const categoryName = categories.find((c) => c.id === budget.categoryId)?.name ?? "?";

  function confirmArchive() {
    Alert.alert(
      "Delete budget?",
      `The "${categoryName}" budget will be deleted. Its transactions are kept.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await archiveBudget(budgetId);
            router.back();
          },
        },
      ],
    );
  }

  return (
    <BudgetForm
      initialValue={{ categoryId: budget.categoryId, amount: budget.amount }}
      onSubmit={(input) => updateBudget(budgetId, input)}
      footer={
        <Button
          title="Delete Budget"
          variant="danger"
          onPress={confirmArchive}
          style={{ marginTop: 24 }}
        />
      }
    />
  );
}
