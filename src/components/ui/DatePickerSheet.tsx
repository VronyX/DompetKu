import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import {
  addMonths,
  canGoToNextMonth,
  canGoToPreviousMonth,
  getMonthGrid,
  isDayAllowed,
  monthOf,
  withDay,
} from "@/lib/calendar";
import { formatDateLabel, formatMonthYear, isSameDay } from "@/lib/dates";
import { makeStyles, numeric, useTheme } from "@/theme";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type DatePickerSheetProps = {
  // Tanggal awal yang terpilih saat sheet dibuka.
  value: Date;
  minimumDate?: Date;
  maximumDate?: Date;
  // Dipanggil saat OK ditekan. Jam dari `value` tetap dipertahankan.
  onConfirm: (date: Date) => void;
  onCancel: () => void;
};

// Kalender pilih tanggal yang mengikuti tema aplikasi (pengganti dialog bawaan Android).
//
// Cara pakai: RENDER HANYA SAAT DIBUKA, mis. {isOpen && <DatePickerSheet ... />}.
// Dengan begitu state di dalamnya (tanggal sementara, bulan yang tampil) selalu mulai baru
// dari `value` setiap kali dibuka, tanpa perlu useEffect untuk me-reset.
export function DatePickerSheet({
  value,
  minimumDate,
  maximumDate,
  onConfirm,
  onCancel,
}: DatePickerSheetProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  // Pilihan SEMENTARA: baru diserahkan ke halaman saat OK ditekan (Cancel = dibuang).
  const [draft, setDraft] = useState(value);
  // Bulan yang sedang ditampilkan (bisa beda dengan bulan tanggal terpilih).
  const [shown, setShown] = useState(monthOf(value));

  const today = new Date();
  const canGoBack = canGoToPreviousMonth(shown, minimumDate);
  const canGoForward = canGoToNextMonth(shown, maximumDate);
  // formatMonthYear menerima kunci "2026-12" (bulan dihitung dari 1).
  const title = formatMonthYear(`${shown.year}-${String(shown.month + 1).padStart(2, "0")}`);

  return (
    // Modal = lapisan di atas seluruh layar (mirip portal/dialog di React web).
    // transparent: latar Modal tidak putih, jadi kita gambar sendiri latar gelapnya.
    // onRequestClose: tombol Back Android = Cancel.
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCancel}
    >
      {/* Latar gelap; ketuk di luar kalender = Cancel. */}
      <Pressable style={styles.backdrop} onPress={onCancel} accessibilityLabel="Close calendar" />

      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <Text style={styles.selectedLabel}>Selected</Text>
        <Text style={styles.selectedDate}>{formatDateLabel(draft)}</Text>

        {/* --- Header bulan: ‹ Desember 2026 › --- */}
        <View style={styles.header}>
          <Pressable
            onPress={() => setShown(addMonths(shown, -1))}
            disabled={!canGoBack}
            hitSlop={8}
            style={[styles.navButton, !canGoBack && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
          >
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={styles.monthTitle}>{title}</Text>
          <Pressable
            onPress={() => setShown(addMonths(shown, 1))}
            disabled={!canGoForward}
            hitSlop={8}
            style={[styles.navButton, !canGoForward && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel="Next month"
          >
            <Ionicons name="chevron-forward" size={22} color={colors.text} />
          </Pressable>
        </View>

        {/* --- Nama hari --- */}
        <View style={styles.week}>
          {WEEKDAYS.map((name) => (
            <Text key={name} style={[styles.cell, styles.weekdayName]}>
              {name}
            </Text>
          ))}
        </View>

        {/* --- Grid tanggal --- */}
        {getMonthGrid(shown).map((week, weekIndex) => (
          <View key={weekIndex} style={styles.week}>
            {week.map((day, dayIndex) => {
              if (day === null) return <View key={dayIndex} style={styles.cell} />;

              const date = withDay(draft, shown.year, shown.month, day);
              const allowed = isDayAllowed(date, minimumDate, maximumDate);
              const selected = isSameDay(date, draft);
              const isToday = isSameDay(date, today);

              return (
                <View key={dayIndex} style={styles.cell}>
                  <Pressable
                    onPress={() => setDraft(date)}
                    disabled={!allowed}
                    style={[
                      styles.day,
                      isToday && styles.dayToday,
                      selected && styles.daySelected,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: !allowed }}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isToday && styles.dayTextToday,
                        selected && styles.dayTextSelected,
                        !allowed && styles.dayTextDisabled,
                      ]}
                    >
                      {day}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ))}

        {/* --- Tombol --- */}
        <View style={styles.actions}>
          <Button title="Cancel" variant="secondary" onPress={onCancel} />
          <Button title="OK" onPress={() => onConfirm(draft)} style={styles.ok} />
        </View>
      </View>
    </Modal>
  );
}

const DAY_SIZE = 40;

const useStyles = makeStyles(({ colors, spacing, radius, fontSize, touch }) => ({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
  },
  // Kalender menempel di bawah layar (dekat jempol), sudut atas membulat.
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
  },
  selectedLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  selectedDate: {
    fontSize: fontSize.xxl,
    fontWeight: "600",
    color: colors.text,
    marginBottom: spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  navButton: {
    width: touch,
    height: touch,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: {
    opacity: 0.3,
  },
  monthTitle: {
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.text,
  },
  week: {
    flexDirection: "row",
  },
  // 7 kolom sama lebar: masing-masing flex: 1.
  cell: {
    flex: 1,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  weekdayName: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: "center",
    textAlignVertical: "center",
  },
  day: {
    width: DAY_SIZE,
    height: DAY_SIZE,
    borderRadius: DAY_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    // Border transparan supaya ukuran tidak berubah saat jadi "hari ini".
    borderWidth: 1,
    borderColor: "transparent",
  },
  // Hari ini = lingkaran tipis; tanggal terpilih = lingkaran penuh warna aksen.
  dayToday: {
    borderColor: colors.primary,
  },
  daySelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dayText: {
    ...numeric,
    fontSize: fontSize.md,
    color: colors.text,
  },
  dayTextToday: {
    color: colors.primary,
    fontWeight: "600",
  },
  dayTextSelected: {
    color: colors.onPrimary,
    fontWeight: "600",
  },
  dayTextDisabled: {
    color: colors.textSubtle,
    opacity: 0.5,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  ok: {
    flex: 1,
  },
}));
