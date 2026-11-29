import { router } from "expo-router";
import { Pressable, Text } from "react-native";

import { useCategories } from "@/context/CategoriesContext";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { formatRupiah } from "@/lib/formatRupiah";
import { shouldPromptSalary } from "@/lib/salary";
import { makeStyles } from "@/theme";

// Kartu "Gaji masuk?" di beranda. Muncul di awal siklus gajian selama gaji belum dicatat
// (aturannya di shouldPromptSalary). Ditekan -> form pemasukan yang sudah terisi.
export function SalaryCard() {
  const styles = useStyles();
  const { payday, salary, lastSalaryAt } = useRecurringBills();
  const { categories } = useCategories();

  if (!shouldPromptSalary(payday, new Date(), lastSalaryAt)) return null;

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
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={openIncomeForm}
    >
      <Text style={styles.title}>💰 Sudah gajian?</Text>
      <Text style={styles.info}>
        {salary !== null
          ? `Tekan untuk mencatat gaji ${formatRupiah(salary)}.`
          : "Tekan untuk mencatat gaji. Isi jumlah gaji di halaman Gajian & Tagihan supaya nominalnya terisi otomatis."}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  card: {
    gap: 4,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: colors.successBorder,
  },
  pressed: {
    opacity: 0.7,
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.successStrong,
  },
  info: {
    fontSize: 14,
    color: colors.successStrong,
  },
}));
