import { router } from "expo-router";
import { useState } from "react";
import { Alert, Text } from "react-native";

import { CategoryIcon } from "@/components/CategoryIcon";
import { AmountField, Chip, ChipRow, Field, FormActions, Screen, TextField } from "@/components/ui";
import { WalletPicker } from "@/components/WalletPicker";
import { useCategories } from "@/context/CategoriesContext";
import { useWallets } from "@/context/WalletsContext";
import type { RecurringBillInput } from "@/db/recurringBills";
import { makeStyles } from "@/theme";

const MAX_NAME_LENGTH = 30;
// Kategori yang dipilih otomatis untuk tagihan baru (nama dari seed migrasi 3).
const DEFAULT_CATEGORY_NAME = "Bills";

type FormErrors = {
  name?: string;
  amount?: string;
  dueDay?: string;
  walletId?: string;
};

type RecurringBillFormProps = {
  // Kosong = mode "Tambah"; terisi = mode "Ubah".
  initialValue?: RecurringBillInput;
  onSubmit: (input: RecurringBillInput) => Promise<void>;
  // Konten tambahan di bawah tombol (tombol "Hapus" di halaman Ubah).
  footer?: React.ReactNode;
};

// Polanya sama dengan WalletForm: satu useState per kolom, validate() mengembalikan daftar error.
export function RecurringBillForm({ initialValue, onSubmit, footer }: RecurringBillFormProps) {
  const styles = useStyles();
  const { wallets } = useWallets();
  const { categories } = useCategories();

  // Dompet aktif saja; tapi dompet yang sedang dipakai tagihan tetap ditampilkan
  // walau sudah diarsipkan, supaya pilihan lama tidak "hilang" diam-diam.
  const walletOptions = wallets.filter(
    (wallet) => !wallet.isArchived || wallet.id === initialValue?.walletId,
  );
  const categoryOptions = categories.filter(
    (category) =>
      category.type === "expense" &&
      (!category.isArchived || category.id === initialValue?.categoryId),
  );
  const defaultCategoryId =
    categoryOptions.find((category) => category.name === DEFAULT_CATEGORY_NAME)?.id ?? null;

  const [name, setName] = useState(initialValue?.name ?? "");
  const [amount, setAmount] = useState<number | null>(initialValue?.amount ?? null);
  const [dueDay, setDueDay] = useState(initialValue?.dueDay.toString() ?? "");
  const [walletId, setWalletId] = useState<number | null>(
    // Kalau dompetnya cuma satu, langsung dipilihkan.
    initialValue?.walletId ?? (walletOptions.length === 1 ? walletOptions[0].id : null),
  );
  const [categoryId, setCategoryId] = useState<number | null>(
    initialValue ? initialValue.categoryId : defaultCategoryId,
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  function validate(): FormErrors {
    const result: FormErrors = {};
    if (name.trim() === "") result.name = "Nama tagihan wajib diisi.";
    if (amount === null || amount <= 0) result.amount = "Isi nominal tagihan.";
    const day = Number(dueDay);
    if (dueDay.trim() === "" || !Number.isInteger(day) || day < 1 || day > 31) {
      result.dueDay = "Isi tanggal 1 sampai 31.";
    }
    if (walletId === null) result.walletId = "Pilih dompet untuk membayar.";
    return result;
  }

  async function handleSave() {
    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0 || amount === null || walletId === null) return;

    setIsSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        amount,
        dueDay: Number(dueDay),
        walletId,
        categoryId,
      });
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal menyimpan", "Tagihan tidak bisa disimpan. Coba lagi.");
      setIsSaving(false);
    }
  }

  // Hapus pesan error satu kolom saat user mulai memperbaikinya.
  function clearError(field: keyof FormErrors) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  return (
    <Screen>
      {/* --- Nama --- */}
      <TextField
        label="Nama tagihan"
        error={errors.name}
        value={name}
        onChangeText={(text) => {
          setName(text);
          clearError("name");
        }}
        placeholder="Contoh: Kos, Listrik, Netflix"
        maxLength={MAX_NAME_LENGTH}
        autoCapitalize="words"
      />

      {/* --- Nominal --- */}
      <AmountField
        label="Nominal per bulan"
        error={errors.amount}
        hint="Kalau nominalnya berubah-ubah (mis. listrik), isi perkiraan. Saat bayar, transaksinya bisa diubah."
        value={amount}
        onChange={(value) => {
          setAmount(value);
          clearError("amount");
        }}
      />

      {/* --- Tanggal jatuh tempo --- */}
      <TextField
        style={styles.dayField}
        label="Jatuh tempo tiap tanggal"
        error={errors.dueDay}
        value={dueDay}
        onChangeText={(text) => {
          setDueDay(text);
          clearError("dueDay");
        }}
        placeholder="Mis. 5"
        keyboardType="number-pad"
        maxLength={2}
      />

      {/* --- Dompet --- */}
      <Field label="Dibayar dari" error={errors.walletId}>
        {walletOptions.length === 0 ? (
          <Text style={styles.hint}>Belum ada dompet. Tambahkan dompet dulu di beranda.</Text>
        ) : (
          <WalletPicker
            wallets={walletOptions}
            value={walletId}
            onChange={(id) => {
              setWalletId(id);
              clearError("walletId");
            }}
          />
        )}
      </Field>

      {/* --- Kategori (boleh dikosongkan: tekan lagi untuk batal pilih) --- */}
      <Field label="Kategori">
        <ChipRow>
          {categoryOptions.map((category) => {
            const selected = category.id === categoryId;
            return (
              <Chip
                key={category.id}
                label={category.name}
                icon={<CategoryIcon icon={category.icon} color={category.color} size="sm" />}
                selected={selected}
                onPress={() => setCategoryId(selected ? null : category.id)}
              />
            );
          })}
        </ChipRow>
      </Field>

      <FormActions onSave={handleSave} isSaving={isSaving} />

      {footer}
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  dayField: {
    width: 160, // cukup untuk label; isinya hanya 2 digit
  },
  hint: {
    marginTop: spacing.xs,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
}));
