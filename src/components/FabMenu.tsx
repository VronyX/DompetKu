import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Href } from "expo-router";
import { useState, type ComponentProps } from "react";
import { Animated, Pressable, StyleSheet, Text } from "react-native";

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
  // Backup sekarang dibuka dari halaman Settings (supaya menu FAB tidak terlalu padat).
  { label: "Settings", icon: "settings-outline", href: "/settings" },
  { label: "Average down", icon: "calculator-outline", href: "/average-down" },
  { label: "Foreign currency", icon: "globe-outline", href: "/foreign-currency" },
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
              // UI2-3: label + ikon jadi SATU pil utuh, jadi bisa diketuk di bagian mana saja
              // (dulu hanya teks & lingkaran ikon yang terpisah).
              <Pressable
                key={item.label}
                android_ripple={{ color: colors.primaryTint }}
                style={({ pressed }) => [styles.item, pressed && styles.pressed]}
                onPress={() => openItem(item.href)}
                accessibilityRole="button"
              >
                <Text style={styles.itemLabel}>{item.label}</Text>
                <Ionicons name={item.icon} size={20} color={colors.primary} />
              </Pressable>
            ))}
          </Animated.View>
        </Animated.View>
      )}

      <Pressable
        style={({ pressed }) => [styles.fab, isOpen && styles.fabOpen, pressed && styles.pressed]}
        onPress={isOpen ? close : open}
        accessibilityRole="button"
        accessibilityLabel={isOpen ? "Close menu" : "Open menu"}
      >
        <Ionicons
          name={isOpen ? "close" : "grid-outline"}
          size={24}
          color={isOpen ? colors.text : colors.textSecondary}
        />
      </Pressable>
    </>
  );
}

const FAB_SIZE = 52;

const useStyles = makeStyles(({ colors, spacing, radius, fontSize, touch }) => ({
  backdrop: {
    backgroundColor: colors.overlay,
  },
  menu: {
    position: "absolute",
    right: spacing.lg,
    bottom: spacing.lg + FAB_SIZE + spacing.md, // tepat di atas tombol FAB
    alignItems: "flex-end",
    gap: spacing.sm,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: touch,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    overflow: "hidden", // ripple tetap di dalam pil
  },
  itemLabel: {
    fontSize: fontSize.md,
    fontWeight: "500",
    color: colors.text,
  },
  // UI2-3: FAB berwarna netral (bukan warna aksen), supaya tombol "+" di tengah tetap jadi
  // satu-satunya aksi utama yang menonjol. FAB = "menu lainnya", jadi cukup kalem.
  fab: {
    position: "absolute",
    right: spacing.lg,
    bottom: spacing.lg,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: radius.lg - 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  fabOpen: {
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.8,
  },
}));
