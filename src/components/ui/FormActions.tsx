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

// Pasangan tombol "Simpan" + "Batal" di bawah setiap form.
export function FormActions({ onSave, isSaving, saveLabel = "Simpan", onCancel }: FormActionsProps) {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <Button title={isSaving ? "Menyimpan..." : saveLabel} onPress={onSave} disabled={isSaving} />
      <Button title="Batal" variant="secondary" onPress={onCancel ?? (() => router.back())} />
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  container: {
    marginTop: spacing.xxl,
    gap: spacing.sm,
  },
}));
