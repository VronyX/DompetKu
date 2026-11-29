import { StyleSheet, View } from "react-native";

import type { BudgetStatus } from "@/lib/budget";

// Warna per status budget. Di-export supaya teks persentase bisa memakai warna yang sama.
export const budgetStatusColor: Record<BudgetStatus, string> = {
  safe: "#059669", // hijau
  warning: "#D97706", // kuning/oranye
  over: "#DC2626", // merah
};

type ProgressBarProps = {
  // 0–100. Lebih dari 100 tetap digambar penuh (mis. budget sudah lewat).
  percent: number;
  // Warna isi bar. Budget memakai budgetStatusColor; target tabungan memakai warnanya sendiri.
  color: string;
};

// Progress bar tanpa library: satu View abu-abu (jalur), di dalamnya View berwarna
// yang lebarnya persentase, mis. width: "65%". Persentase di React Native = relatif ke induknya,
// sama seperti CSS.
export function ProgressBar({ percent, color }: ProgressBarProps) {
  const width = Math.min(Math.max(percent, 0), 100);
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${width}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E5E7EB",
    overflow: "hidden", // ujung isi ikut membulat mengikuti jalurnya
  },
  fill: {
    height: "100%",
  },
});
