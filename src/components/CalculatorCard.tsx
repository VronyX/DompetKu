import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

// Tautan di beranda ke kalkulator average down saham (alat hitung, tanpa data tersimpan).
export function CalculatorCard() {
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

const styles = StyleSheet.create({
  card: {
    gap: 4,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  pressed: {
    opacity: 0.7,
  },
  title: {
    fontSize: 14,
    color: "#6B7280",
  },
  info: {
    fontSize: 14,
    color: "#374151",
  },
});
