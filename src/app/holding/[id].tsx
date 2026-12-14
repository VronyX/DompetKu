import { router, useLocalSearchParams } from "expo-router";
import { Alert, Text, View } from "react-native";

import { ForeignHoldingForm } from "@/components/ForeignHoldingForm";
import { useFormStyles } from "@/components/formStyles";
import { useForeignHoldings } from "@/context/ForeignHoldingsContext";
import { formatForeignAmount } from "@/lib/fxRates";

// Halaman "Edit Foreign Currency", mis. /holding/2. Polanya sama dengan goal/[id].tsx.
export default function EditHolding() {
  const formStyles = useFormStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const holdingId = Number(id);

  const { holdings, updateHolding, archiveHolding } = useForeignHoldings();
  const holding = holdings.find((h) => h.id === holdingId);

  if (!holding) {
    return (
      <View style={[formStyles.screen, { alignItems: "center", justifyContent: "center" }]}>
        <Text style={formStyles.emptyText}>Foreign currency not found.</Text>
      </View>
    );
  }

  function confirmArchive() {
    if (!holding) return;
    Alert.alert(
      "Delete foreign currency?",
      `${formatForeignAmount(holding.amount, holding.currency)} will be removed from the list.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await archiveHolding(holdingId);
            router.back();
          },
        },
      ],
    );
  }

  return (
    <ForeignHoldingForm
      initialValue={{ currency: holding.currency, amount: holding.amount, note: holding.note }}
      onSubmit={(input) => updateHolding(holdingId, input)}
      onDelete={confirmArchive}
    />
  );
}
