import { useState } from "react";
import { Pressable, Text, View, type LayoutChangeEvent } from "react-native";
import Svg, { G, Line, Path } from "react-native-svg";

import type { MonthIncomeExpense } from "@/db/reports";
import { barHeight, formatCompact } from "@/lib/charts";
import { formatMonthYear, formatShortMonth } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, useTheme } from "@/theme";

type BarChartProps = {
  months: MonthIncomeExpense[]; // lama -> baru
};

const PLOT_HEIGHT = 120; // tinggi area batang (px)
const TOP_PAD = 14; // ruang di atas untuk label angka maksimum
const BAR_WIDTH = 12;
const BAR_GAP = 2; // celah antara batang pemasukan & pengeluaran
const CORNER = 4; // sudut membulat di ujung atas batang

// Path SVG batang yang hanya UJUNG ATAS-nya membulat (bawah tetap rata, menempel garis dasar).
// M = pindah ke titik, V/H = garis vertikal/horizontal, Q = lengkung, Z = tutup bentuk.
function barPath(x: number, bottom: number, width: number, height: number): string {
  const r = Math.min(CORNER, height, width / 2);
  const top = bottom - height;
  return [
    `M${x},${bottom}`,
    `V${top + r}`,
    `Q${x},${top} ${x + r},${top}`,
    `H${x + width - r}`,
    `Q${x + width},${top} ${x + width},${top + r}`,
    `V${bottom}`,
    "Z",
  ].join(" ");
}

// Grafik batang pemasukan vs pengeluaran per bulan. Satu sumbu Y untuk keduanya
// (sama-sama rupiah), jadi tingginya bisa dibandingkan langsung.
// Ketuk satu bulan -> angka lengkapnya tampil di bawah grafik (pengganti "hover" di web).
export function BarChart({ months }: BarChartProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  // Lebar grafik baru diketahui setelah tampil di layar (onLayout), mirip ResizeObserver di web.
  const [width, setWidth] = useState(0);
  // Bulan yang dipilih; awalnya bulan terakhir (bulan ini).
  const [selectedIndex, setSelectedIndex] = useState(months.length - 1);

  const incomeColor = colors.chart[0];
  const expenseColor = colors.chart[1];
  const max = Math.max(0, ...months.map((month) => Math.max(month.income, month.expense)));
  const columnWidth = months.length > 0 ? width / months.length : 0;
  const bottom = TOP_PAD + PLOT_HEIGHT;
  // Jaga-jaga kalau jumlah bulan berubah: indeks di luar jangkauan -> pakai bulan terakhir.
  const activeIndex =
    selectedIndex >= 0 && selectedIndex < months.length ? selectedIndex : months.length - 1;
  const selected = months[activeIndex];

  function handleLayout(event: LayoutChangeEvent) {
    setWidth(event.nativeEvent.layout.width);
  }

  return (
    <View>
      {/* Legenda: selalu ada untuk 2 seri, jadi arti warna tidak perlu ditebak. */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: incomeColor }]} />
          <Text style={styles.legendText}>Income</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: expenseColor }]} />
          <Text style={styles.legendText}>Expense</Text>
        </View>
      </View>

      <View onLayout={handleLayout}>
        {width > 0 && (
          <Svg width={width} height={bottom}>
            {/* Garis batas atas (nilai maksimum) dibuat samar; garis dasar sedikit lebih jelas. */}
            {max > 0 && (
              <Line
                x1={0}
                x2={width}
                y1={TOP_PAD}
                y2={TOP_PAD}
                stroke={colors.divider}
                strokeDasharray="4 4"
              />
            )}
            <Line x1={0} x2={width} y1={bottom} y2={bottom} stroke={colors.border} />
            {months.map((month, index) => {
              // Dua batang ditaruh di tengah kolom bulannya.
              const groupWidth = BAR_WIDTH * 2 + BAR_GAP;
              const x = index * columnWidth + (columnWidth - groupWidth) / 2;
              const incomeHeight = barHeight(month.income, max, PLOT_HEIGHT);
              const expenseHeight = barHeight(month.expense, max, PLOT_HEIGHT);
              // Bulan yang tidak dipilih dibuat sedikit transparan supaya yang dipilih menonjol.
              const opacity = index === activeIndex ? 1 : 0.55;
              return (
                // <G> = "group" di SVG: membungkus beberapa bentuk (di dalam <Svg> tidak boleh View).
                <G key={month.month}>
                  {incomeHeight > 0 && (
                    <Path
                      d={barPath(x, bottom, BAR_WIDTH, incomeHeight)}
                      fill={incomeColor}
                      opacity={opacity}
                    />
                  )}
                  {expenseHeight > 0 && (
                    <Path
                      d={barPath(x + BAR_WIDTH + BAR_GAP, bottom, BAR_WIDTH, expenseHeight)}
                      fill={expenseColor}
                      opacity={opacity}
                    />
                  )}
                </G>
              );
            })}
          </Svg>
        )}
        {max > 0 && <Text style={styles.maxLabel}>{formatCompact(max)}</Text>}

        {/* Area ketuk transparan di atas grafik: satu kolom per bulan, lebih besar dari batangnya
            supaya mudah ditekan jari. */}
        <View style={styles.hitRow}>
          {months.map((month, index) => (
            <Pressable
              key={month.month}
              style={styles.hitColumn}
              onPress={() => setSelectedIndex(index)}
              accessibilityRole="button"
              accessibilityLabel={`${formatMonthYear(month.month)}: income ${formatRupiah(month.income)}, expense ${formatRupiah(month.expense)}`}
            />
          ))}
        </View>
      </View>

      <View style={styles.labelRow}>
        {months.map((month, index) => (
          <Text
            key={month.month}
            style={[styles.monthLabel, index === activeIndex && styles.monthLabelSelected]}
          >
            {formatShortMonth(month.month)}
          </Text>
        ))}
      </View>

      {selected && (
        <View style={styles.detail}>
          <Text style={styles.detailTitle}>{formatMonthYear(selected.month)}</Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailText}>
              Income{" "}
              <Text style={[styles.detailAmount, styles.incomeAmount]}>
                {formatRupiah(selected.income)}
              </Text>
            </Text>
            <Text style={styles.detailText}>
              Expense{" "}
              <Text style={[styles.detailAmount, styles.expenseAmount]}>
                {formatRupiah(selected.expense)}
              </Text>
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  legend: {
    flexDirection: "row",
    gap: spacing.lg,
    marginBottom: spacing.sm,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  maxLabel: {
    position: "absolute",
    top: 0,
    left: 0,
    fontSize: 11,
    color: colors.textSubtle,
  },
  hitRow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
  },
  hitColumn: {
    flex: 1,
  },
  labelRow: {
    flexDirection: "row",
    marginTop: spacing.xs,
  },
  monthLabel: {
    flex: 1,
    textAlign: "center",
    fontSize: 12,
    color: colors.textMuted,
  },
  monthLabelSelected: {
    fontWeight: "700",
    color: colors.text,
  },
  detail: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    gap: 2,
  },
  detailTitle: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  detailText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  detailAmount: {
    fontWeight: "700",
    color: colors.text,
  },
  // Nominal diberi warna sama dengan daftar transaksi: pemasukan hijau, pengeluaran merah.
  incomeAmount: {
    color: colors.income,
  },
  expenseAmount: {
    color: colors.expense,
  },
}));
