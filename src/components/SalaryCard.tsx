import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { useCategories } from "@/context/CategoriesContext";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { formatRupiah } from "@/lib/formatRupiah";
import { shouldPromptSalary } from "@/lib/salary";
import { makeStyles, useTheme, withAlpha } from "@/theme";

// Kartu "Gaji masuk?" di beranda. Muncul di awal siklus gajian selama gaji belum dicatat
// (aturannya di shouldPromptSalary). Ditekan -> form pemasukan yang sudah terisi.
export function SalaryCard() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { payday, salary, lastSalaryAt, paydayOverride } = useRecurringBills();
  const { categories } = useCategories();

  if (!shouldPromptSalary(payday, new Date(), lastSalaryAt, paydayOverride)) return null;

  // Kategori bawaan "Salary". Dicatat dengan kategori ini supaya kartunya hilang setelah disimpan.
  const salaryCategory = categories.find(
    (category) => category.type === "income" && category.name === "Salary",
  );

  function openIncomeForm() {
    router.push({
      pathname: "/add-transaction",
      params: {
        type: "income",
        amount: salary !== null ? salary.toString() : "",
        categoryId: salaryCategory !== undefined ? salaryCategory.id.toString() : "",
        note: "Salary",
      },
    });
  }

  return (
    // UI2-4: ikon (bukan emoji) di kiri, teks di kanan; latar hijau lembut tanpa garis.
    <Pressable
      android_ripple={{ color: colors.primaryTint }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={openIncomeForm}
      accessibilityRole="button"
    >
      <View style={styles.icon}>
        <Ionicons name="cash-outline" size={20} color={colors.success} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>Payday?</Text>
        <Text style={styles.info}>
          {salary !== null
            ? `Tap to record your ${formatRupiah(salary)} salary.`
            : "Tap to record your salary. Set your salary on the Payday & Bills page to fill in the amount automatically."}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.successStrong} />
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.successSoft,
    overflow: "hidden",
  },
  pressed: {
    opacity: 0.9,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: withAlpha(colors.success, 0.16),
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: fontSize.md,
    fontWeight: "700",
    color: colors.successStrong,
  },
  info: {
    fontSize: fontSize.xs,
    color: colors.successStrong,
  },
}));
