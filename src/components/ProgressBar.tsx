import { View } from "react-native";

import type { BudgetStatus } from "@/lib/budget";
import { makeStyles } from "@/theme";
import type { ThemeColors } from "@/theme/colors";

// Warna per status budget. Di-export supaya teks persentase bisa memakai warna yang sama.
// Berupa fungsi (bukan objek tetap) karena warnanya diambil dari tema yang sedang aktif.
export function budgetStatusColor(status: BudgetStatus, colors: ThemeColors): string {
  if (status === "safe") return colors.success; // hijau
  if (status === "warning") return colors.warning; // kuning/oranye
  return colors.danger; // merah
}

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
  const styles = useStyles();
  const width = Math.min(Math.max(percent, 0), 100);
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${width}%`, backgroundColor: color }]} />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden", // ujung isi ikut membulat mengikuti jalurnya
  },
  fill: {
    height: "100%",
  },
}));
