import { ScrollView, StyleSheet, Text, View } from "react-native";

import { gradeColor } from "@/components/HealthCard";
import { ProgressBar } from "@/components/ProgressBar";
import { useHealthScore } from "@/hooks/useHealthScore";
import { formatRupiah } from "@/lib/formatRupiah";

// Warna bar komponen: hijau >= 80, kuning >= 50, merah di bawahnya.
function componentColor(score: number): string {
  if (score >= 80) return "#059669";
  if (score >= 50) return "#D97706";
  return "#DC2626";
}

// Halaman "Skor Kesehatan Keuangan": skor total, kekayaan bersih, dan rincian per komponen.
export default function Health() {
  const { health, incomeExpense, netWorth } = useHealthScore();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* --- Skor total --- */}
      <View style={styles.card}>
        {health.score === null || health.grade === null ? (
          <Text style={styles.detail}>
            Belum cukup data. Catat pemasukan & pengeluaran selama beberapa minggu, lalu cek lagi.
          </Text>
        ) : (
          <View style={styles.scoreRow}>
            <Text style={[styles.score, { color: gradeColor[health.grade] }]}>{health.score}</Text>
            <Text style={[styles.grade, { color: gradeColor[health.grade] }]}>{health.grade}</Text>
          </View>
        )}
        <Text style={styles.detail}>
          30 hari terakhir: pemasukan {formatRupiah(incomeExpense.income)}, pengeluaran{" "}
          {formatRupiah(incomeExpense.expense)}.
        </Text>
      </View>

      {/* --- Kekayaan bersih --- */}
      <View style={[styles.card, { marginTop: 12 }]}>
        <Text style={styles.detail}>Kekayaan bersih</Text>
        <Text style={[styles.netWorth, netWorth < 0 && { color: "#DC2626" }]}>
          {formatRupiah(netWorth)}
        </Text>
        <Text style={styles.detail}>
          Saldo semua dompet (termasuk RDN; tagihan kartu kredit sudah dikurangi) + piutang − hutang.
        </Text>
      </View>

      {/* --- Rincian --- */}
      <Text style={styles.sectionTitle}>Rincian</Text>
      <View style={styles.list}>
        {health.components.map((component) => (
          <View key={component.key} style={styles.card}>
            <View style={styles.componentHeader}>
              <Text style={styles.componentLabel}>
                {component.label} <Text style={styles.weight}>(bobot {component.weight}%)</Text>
              </Text>
              <Text style={styles.componentScore}>
                {component.score === null ? "–" : component.score}
              </Text>
            </View>
            {component.score !== null && (
              <ProgressBar percent={component.score} color={componentColor(component.score)} />
            )}
            <Text style={styles.detail}>{component.detail}</Text>
            {component.score === null && (
              <Text style={styles.detail}>Tidak ikut dihitung sampai datanya ada.</Text>
            )}
            {component.tip !== null && <Text style={styles.tip}>💡 {component.tip}</Text>}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  card: {
    gap: 6,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  score: {
    fontSize: 40,
    fontWeight: "700",
  },
  grade: {
    fontSize: 18,
    fontWeight: "600",
  },
  netWorth: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
  },
  sectionTitle: {
    marginTop: 24,
    marginBottom: 8,
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  list: {
    gap: 12,
  },
  componentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  componentLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: "#111827",
  },
  weight: {
    fontSize: 12,
    fontWeight: "400",
    color: "#6B7280",
  },
  componentScore: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },
  detail: {
    fontSize: 13,
    color: "#6B7280",
  },
  tip: {
    fontSize: 13,
    color: "#374151",
  },
});
