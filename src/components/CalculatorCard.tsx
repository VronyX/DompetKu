import { router } from "expo-router";
import { Pressable, Text } from "react-native";
import { makeStyles } from "@/theme";

// Tautan di beranda ke kalkulator average down saham (alat hitung, tanpa data tersimpan).
export function CalculatorCard() {
  const styles = useStyles();
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => router.push("/average-down")}
    >
      <Text style={styles.title}>Kalkulator Average Down</Text>
      <Text style={styles.info}>Hitung rata-rata baru, lot yang perlu dibeli, dan BEP saham.</Text>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    gap: 4,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
  title: {
    fontSize: 14,
    color: colors.textMuted,
  },
  info: {
    fontSize: 14,
    color: colors.textSecondary,
  },
}));
