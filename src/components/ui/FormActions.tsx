import { router } from "expo-router";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { makeStyles } from "@/theme";

type FormActionsProps = {
  onSave: () => void;
  isSaving: boolean;
  saveLabel?: string;
  // Default: kembali ke halaman sebelumnya.
  onCancel?: () => void;
};

// Pasangan tombol "Save" + "Cancel" di bawah setiap form.
export function FormActions({ onSave, isSaving, saveLabel = "Save", onCancel }: FormActionsProps) {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <Button title={isSaving ? "Saving..." : saveLabel} onPress={onSave} disabled={isSaving} />
      <Button title="Cancel" variant="secondary" onPress={onCancel ?? (() => router.back())} />
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  container: {
    marginTop: spacing.xxl,
    gap: spacing.sm,
  },
}));
