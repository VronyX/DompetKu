import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useHealthScore } from "@/hooks/useHealthScore";
import type { HealthGrade } from "@/lib/healthScore";

// Warna per predikat. Di-export untuk halaman Skor Kesehatan.
export const gradeColor: Record<HealthGrade, string> = {
  Sehat: "#059669",
  Cukup: "#208AEF",
  "Perlu perhatian": "#D97706",
  "Kurang sehat": "#DC2626",
};

// Kartu ringkas di beranda: skor kesehatan keuangan. Ditekan -> halaman rincian.
export function HealthCard() {
  const { health, isLoading } = useHealthScore();

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => router.push("/health")}
    >
      <Text style={styles.title}>Skor Kesehatan Keuangan</Text>
      {isLoading ? null : health.score === null || health.grade === null ? (
        <Text style={styles.info}>Catat pemasukan & pengeluaran dulu untuk melihat skor.</Text>
      ) : (
        <View style={styles.row}>
          <Text style={[styles.score, { color: gradeColor[health.grade] }]}>{health.score}</Text>
          <Text style={[styles.grade, { color: gradeColor[health.grade] }]}>{health.grade}</Text>
        </View>
      )}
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
  row: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  score: {
    fontSize: 28,
    fontWeight: "700",
  },
  grade: {
    fontSize: 16,
    fontWeight: "600",
  },
});
