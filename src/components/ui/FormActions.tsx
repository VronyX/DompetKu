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
  // Hanya di halaman ubah (edit): tombol Delete ikut muncul di baris yang sama.
  onDelete?: () => void;
};

// Baris tombol form: [Delete] [Cancel] [Save]. Dipasang lewat prop `footer` milik <Screen>,
// jadi selalu terlihat di bawah layar (tidak ikut di-scroll).
// Save paling kanan + paling lebar (flex: 1) = aksi utama, paling dekat jempol kanan.
// Delete paling kiri, jauh dari Save, supaya tidak tertekan tanpa sengaja.
export function FormActions({ onSave, isSaving, saveLabel = "Save", onCancel, onDelete }: FormActionsProps) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {onDelete && <Button title="Delete" variant="danger" onPress={onDelete} />}
      <Button title="Cancel" variant="secondary" onPress={onCancel ?? (() => router.back())} />
      <Button
        title={isSaving ? "Saving..." : saveLabel}
        onPress={onSave}
        disabled={isSaving}
        style={styles.save}
      />
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  save: {
    flex: 1,
  },
}));
