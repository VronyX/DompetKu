import { router } from "expo-router";
import { useState } from "react";
import { Alert, Text } from "react-native";

import { CategoryIcon } from "@/components/CategoryIcon";
import { useFormStyles } from "@/components/formStyles";
import { AmountField, Chip, ChipRow, Field, FormActions, Screen } from "@/components/ui";
import { useBudgets } from "@/context/BudgetsContext";
import { useCategories } from "@/context/CategoriesContext";
import type { BudgetInput } from "@/db/budgets";

type FormErrors = {
  categoryId?: string;
  amount?: string;
};

type BudgetFormProps = {
  // Kosong = mode "Tambah"; terisi = mode "Ubah".
  initialValue?: BudgetInput;
  onSubmit: (input: BudgetInput) => Promise<void>;
  // Konten tambahan di bawah tombol (tombol "Hapus" di halaman Ubah).
  footer?: React.ReactNode;
};

// Polanya sama dengan RecurringBillForm: satu useState per kolom, validate() mengembalikan error.
export function BudgetForm({ initialValue, onSubmit, footer }: BudgetFormProps) {
  const styles = useFormStyles();
  const { categories } = useCategories();
  const { budgets } = useBudgets();

  // Kategori yang SUDAH punya budget tidak ditawarkan lagi (satu kategori = satu budget),
  // kecuali kategori milik budget yang sedang diubah.
  // Database juga menolaknya lewat unique index, tapi lebih ramah kalau tidak bisa dipilih sejak awal.
  const usedCategoryIds = budgets
    .map((budget) => budget.categoryId)
    .filter((id) => id !== initialValue?.categoryId);
  const categoryOptions = categories.filter(
    (category) =>
      category.type === "expense" &&
      !usedCategoryIds.includes(category.id) &&
      (!category.isArchived || category.id === initialValue?.categoryId),
  );

  const [categoryId, setCategoryId] = useState<number | null>(initialValue?.categoryId ?? null);
  const [amount, setAmount] = useState<number | null>(initialValue?.amount ?? null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  function validate(): FormErrors {
    const result: FormErrors = {};
    if (categoryId === null) result.categoryId = "Pilih kategori.";
    if (amount === null || amount <= 0) result.amount = "Isi batas belanja.";
    return result;
  }

  async function handleSave() {
    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0 || categoryId === null || amount === null) return;

    setIsSaving(true);
    try {
      await onSubmit({ categoryId, amount });
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal menyimpan", "Budget tidak bisa disimpan. Coba lagi.");
      setIsSaving(false);
    }
  }

  // Hapus pesan error satu kolom saat user mulai memperbaikinya.
  function clearError(field: keyof FormErrors) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  return (
    <Screen>
      {/* --- Kategori --- */}
      <Field label="Kategori pengeluaran" error={errors.categoryId}>
        {categoryOptions.length === 0 ? (
          <Text style={styles.hint}>Semua kategori pengeluaran sudah punya budget.</Text>
        ) : (
          <ChipRow>
            {categoryOptions.map((category) => (
              <Chip
                key={category.id}
                label={category.name}
                icon={<CategoryIcon icon={category.icon} color={category.color} size="sm" />}
                selected={category.id === categoryId}
                onPress={() => {
                  setCategoryId(category.id);
                  clearError("categoryId");
                }}
              />
            ))}
          </ChipRow>
        )}
      </Field>

      {/* --- Nominal --- */}
      <AmountField
        label="Batas belanja per periode"
        error={errors.amount}
        hint="Periode = dari tanggal gajian sampai sehari sebelum gajian berikutnya (atur di halaman Gajian & Tagihan). Kalau tanggal gajian belum diatur, dipakai bulan kalender."
        value={amount}
        onChange={(value) => {
          setAmount(value);
          clearError("amount");
        }}
      />

      <FormActions onSave={handleSave} isSaving={isSaving} />

      {footer}
    </Screen>
  );
}
