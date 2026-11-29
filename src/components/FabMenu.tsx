import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { useState, type ComponentProps } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";

import { makeStyles, useTheme } from "@/theme";

// Nama ikon Ionicons diambil dari tipe prop "name"-nya, jadi salah ketik langsung ketahuan TypeScript.
type IconName = ComponentProps<typeof Ionicons>["name"];

type MenuItem = {
  label: string;
  icon: IconName;
  href: Href;
};

// Isi menu, dari ATAS ke bawah (yang paling bawah paling dekat dengan jempol).
const items: MenuItem[] = [
  { label: "Backup", icon: "cloud-upload-outline", href: "/backup" },
  { label: "Average down", icon: "calculator-outline", href: "/average-down" },
  { label: "Health score", icon: "pulse-outline", href: "/health" },
  { label: "Savings goals", icon: "flag-outline", href: "/goals" },
  { label: "Debts", icon: "people-outline", href: "/debts" },
  { label: "Split bill", icon: "git-branch-outline", href: "/split-bill" },
  { label: "Bills & payday", icon: "calendar-outline", href: "/bills" },
  { label: "Budgets", icon: "pie-chart-outline", href: "/budgets" },
];

// Tombol bulat di kanan bawah yang membuka menu pintasan ("speed dial").
// Dipasang di kedua tab (Dashboard & Transactions). Tidak dipasang di halaman form/modal,
// supaya tidak menutupi tombol Save.
// Ditaruh PALING AKHIR di halaman dengan posisi absolute, supaya menimpa isi halaman.
export function FabMenu() {
  const { colors } = useTheme();
  const styles = useStyles();
  const [isOpen, setIsOpen] = useState(false);
  // Animated.Value = angka yang bisa dianimasikan tanpa re-render React (0 = tertutup, 1 = terbuka).
  // Disimpan di useState (dengan fungsi pembuat) supaya objeknya dibuat sekali saja.
  const [progress] = useState(() => new Animated.Value(0));

  function animateTo(value: 0 | 1, onDone?: () => void) {
    Animated.timing(progress, {
      toValue: value,
      duration: 150,
      // Animasi dijalankan di sisi native (bukan JavaScript), jadi tetap mulus.
      useNativeDriver: true,
    }).start(onDone);
  }

  function open() {
    setIsOpen(true); // tampilkan dulu, lalu fade in
    animateTo(1);
  }

  function close() {
    animateTo(0, () => setIsOpen(false)); // fade out dulu, baru dihilangkan
  }

  function openItem(href: Href) {
    // Langsung tutup tanpa animasi: halaman baru sudah menutupi layar.
    progress.setValue(0);
    setIsOpen(false);
    router.push(href);
  }

  // Menu sedikit naik dari bawah saat muncul: translateY 16 -> 0.
  const slideUp = progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] });

  return (
    <>
      {isOpen && (
        // StyleSheet.absoluteFill = menutupi seluruh layar. Ketuk di luar menu -> menu tertutup.
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]}>
          <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={close} />
          <Animated.View style={[styles.menu, { transform: [{ translateY: slideUp }] }]}>
            {items.map((item) => (
              <Pressable
                key={item.label}
                style={({ pressed }) => [styles.item, pressed && styles.pressed]}
                onPress={() => openItem(item.href)}
              >
                <Text style={styles.itemLabel}>{item.label}</Text>
                <View style={styles.itemIcon}>
                  <Ionicons name={item.icon} size={22} color={colors.primary} />
                </View>
              </Pressable>
            ))}
          </Animated.View>
        </Animated.View>
      )}

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
        onPress={isOpen ? close : open}
        accessibilityRole="button"
        accessibilityLabel={isOpen ? "Close menu" : "Open menu"}
      >
        <Ionicons name={isOpen ? "close" : "grid-outline"} size={26} color={colors.onPrimary} />
      </Pressable>
    </>
  );
}

const FAB_SIZE = 56;

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  backdrop: {
    backgroundColor: colors.overlay,
  },
  menu: {
    position: "absolute",
    right: spacing.lg,
    bottom: spacing.lg + FAB_SIZE + spacing.md, // tepat di atas tombol FAB
    alignItems: "flex-end",
    gap: spacing.md,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  itemLabel: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    overflow: "hidden",
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
    backgroundColor: colors.surface,
  },
  itemIcon: {
    width: 44,
    height: 44,
    marginRight: (FAB_SIZE - 44) / 2, // sejajar tengah dengan FAB
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    elevation: 2,
  },
  fab: {
    position: "absolute",
    right: spacing.lg,
    bottom: spacing.lg,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    elevation: 4,
  },
  pressed: {
    opacity: 0.7,
  },
}));
