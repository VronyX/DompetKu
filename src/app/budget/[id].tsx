import { router, useLocalSearchParams } from "expo-router";
import { Alert, Pressable, Text, View } from "react-native";

import { BudgetForm } from "@/components/BudgetForm";
import { formStyles } from "@/components/formStyles";
import { useBudgets } from "@/context/BudgetsContext";
import { useCategories } from "@/context/CategoriesContext";

// Halaman "Ubah Budget", mis. /budget/2. Polanya sama dengan bill/[id].tsx.
export default function EditBudget() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const budgetId = Number(id);

  const { budgets, updateBudget, archiveBudget } = useBudgets();
  const { categories } = useCategories();
  // `budgets` hanya berisi budget aktif, jadi tidak perlu cek isArchived.
  const budget = budgets.find((b) => b.id === budgetId);

  if (!budget) {
    return (
      <View style={[formStyles.screen, { alignItems: "center", justifyContent: "center" }]}>
        <Text style={formStyles.emptyText}>Budget tidak ditemukan.</Text>
      </View>
    );
  }

  const categoryName = categories.find((c) => c.id === budget.categoryId)?.name ?? "?";

  function confirmArchive() {
    Alert.alert(
      "Hapus budget?",
      `Budget "${categoryName}" dihapus. Transaksinya tidak ikut terhapus.`,
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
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
        <Pressable style={formStyles.dangerButton} onPress={confirmArchive}>
          <Text style={formStyles.dangerText}>Hapus Budget</Text>
        </Pressable>
      }
    />
  );
}
