import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { formStyles as styles } from "@/components/formStyles";
import { useBudgets } from "@/context/BudgetsContext";
import { useCategories } from "@/context/CategoriesContext";
import type { BudgetInput } from "@/db/budgets";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";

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
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* --- Kategori --- */}
      <Text style={styles.label}>Kategori pengeluaran</Text>
      {categoryOptions.length === 0 ? (
        <Text style={styles.hint}>Semua kategori pengeluaran sudah punya budget.</Text>
      ) : (
        <View style={styles.chipRow}>
          {categoryOptions.map((category) => {
            const selected = category.id === categoryId;
            return (
              <Pressable
                key={category.id}
                style={[styles.chip, selected && styles.chipSelected]}
                onPress={() => {
                  setCategoryId(category.id);
                  clearError("categoryId");
                }}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {category.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {errors.categoryId && <Text style={styles.errorText}>{errors.categoryId}</Text>}

      {/* --- Nominal --- */}
      <Text style={styles.label}>Batas belanja per periode</Text>
      <View style={[styles.amountRow, errors.amount && styles.inputError]}>
        <Text style={styles.prefix}>Rp</Text>
        <TextInput
          style={styles.amountInput}
          value={formatRupiahInput(amount)}
          onChangeText={(text) => {
            setAmount(parseRupiahInput(text));
            clearError("amount");
          }}
          placeholder="0"
          placeholderTextColor="#9CA3AF"
          keyboardType="number-pad"
        />
      </View>
      {errors.amount && <Text style={styles.errorText}>{errors.amount}</Text>}
      <Text style={styles.hint}>
        Periode = dari tanggal gajian sampai sehari sebelum gajian berikutnya (atur di halaman
        Gajian & Tagihan). Kalau tanggal gajian belum diatur, dipakai bulan kalender.
      </Text>

      {/* --- Tombol --- */}
      <Pressable
        style={({ pressed }) => [styles.button, (pressed || isSaving) && styles.buttonPressed]}
        onPress={handleSave}
        disabled={isSaving}
      >
        <Text style={styles.buttonText}>{isSaving ? "Menyimpan..." : "Simpan"}</Text>
      </Pressable>
      <Pressable style={styles.cancelButton} onPress={() => router.back()}>
        <Text style={styles.cancelText}>Batal</Text>
      </Pressable>

      {footer}
    </ScrollView>
  );
}
