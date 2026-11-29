import { Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { CategoryIcon } from "@/components/CategoryIcon";
import { donutSegments, type DonutSlice } from "@/lib/charts";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, useTheme } from "@/theme";
import type { CategoryColor } from "@/types/category";

// Irisan + tampilannya. Warna & ikon diambil dari kategorinya (UI-4) oleh SpendingCard,
// jadi "Food & Drink" berwarna sama di donut, chip form, dan daftar transaksi.
export type DonutItem = DonutSlice & {
  color: CategoryColor;
  icon: string;
};

type DonutChartProps = {
  slices: DonutItem[];
  // Angka di tengah donut (mis. total pengeluaran).
  centerLabel: string;
  centerValue: string;
};

const SIZE = 140; // lebar & tinggi gambar (px)
const STROKE = 18; // tebal cincin
const GAP = 2; // celah antar irisan, supaya batas warna jelas
const RADIUS = (SIZE - STROKE) / 2; // jari-jari diukur ke TENGAH garis
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// Donut pengeluaran per kategori + legenda di sebelahnya.
// react-native-svg = elemen SVG (<Svg>, <Circle>, <Rect>) sebagai komponen React Native,
// mirip menulis <svg> langsung di JSX React web.
export function DonutChart({ slices, centerLabel, centerValue }: DonutChartProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const segments = donutSegments(
    slices.map((slice) => slice.total),
    CIRCUMFERENCE,
    GAP,
  );
  const colorOf = (index: number) => colors.category[slices[index].color];

  return (
    <View style={styles.row}>
      <View style={styles.chart}>
        {/* rotation -90: SVG mulai menggambar lingkaran dari arah jam 3; diputar supaya
            irisan pertama mulai dari atas (jam 12), seperti jarum jam. */}
        <Svg width={SIZE} height={SIZE}>
          {/* Cincin abu-abu di belakang (jalur kosong). */}
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            stroke={colors.surfaceMuted}
            strokeWidth={STROKE}
            fill="none"
          />
          {segments.map((segment, index) => (
            <Circle
              key={slices[index].key}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              stroke={colorOf(index)}
              strokeWidth={STROKE}
              fill="none"
              // "gambar sepanjang length, lalu kosong sepanjang sisa keliling"
              strokeDasharray={`${segment.length} ${CIRCUMFERENCE - segment.length}`}
              // Offset negatif = titik mulai digeser MAJU sepanjang lingkaran.
              strokeDashoffset={-segment.offset}
              rotation={-90}
              origin={`${SIZE / 2}, ${SIZE / 2}`}
            />
          ))}
        </Svg>
        {/* Teks di tengah donut: View biasa yang ditumpuk di atas SVG. */}
        <View style={styles.center} pointerEvents="none">
          <Text style={styles.centerLabel}>{centerLabel}</Text>
          <Text style={styles.centerValue} numberOfLines={1} adjustsFontSizeToFit>
            {centerValue}
          </Text>
        </View>
      </View>

      {/* Legenda: ikon berwarna + nama + persen + nominal. Jadi identitas tidak hanya dari
          warna (ada ikon & nama), dan angkanya tetap terbaca walau warna irisannya mirip. */}
      <View style={styles.legend}>
        {slices.map((slice, index) => (
          <View key={slice.key} style={styles.legendRow}>
            <CategoryIcon icon={slice.icon} color={slice.color} size="sm" />
            <View style={styles.legendText}>
              <Text style={styles.legendLabel} numberOfLines={1}>
                {slice.label} · {slice.percent}%
              </Text>
              <Text style={styles.legendAmount}>{formatRupiah(slice.total)}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  chart: {
    width: SIZE,
    height: SIZE,
  },
  center: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: STROKE + spacing.xs,
  },
  centerLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  centerValue: {
    fontSize: fontSize.sm,
    fontWeight: "700",
    color: colors.text,
  },
  legend: {
    flex: 1,
    gap: spacing.sm,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  legendText: {
    flex: 1,
  },
  legendLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  legendAmount: {
    fontSize: fontSize.xs,
    fontWeight: "600",
    color: colors.text,
  },
}));
