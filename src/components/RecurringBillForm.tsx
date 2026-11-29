import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { useCategories } from "@/context/CategoriesContext";
import { useWallets } from "@/context/WalletsContext";
import type { RecurringBillInput } from "@/db/recurringBills";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";

const MAX_NAME_LENGTH = 30;
// Kategori yang dipilih otomatis untuk tagihan baru (nama dari seed migrasi 3).
const DEFAULT_CATEGORY_NAME = "Tagihan";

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
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* --- Nama --- */}
      <Text style={styles.label}>Nama tagihan</Text>
      <TextInput
        style={[styles.input, errors.name && styles.inputError]}
        value={name}
        onChangeText={(text) => {
          setName(text);
          clearError("name");
        }}
        placeholder="Contoh: Kos, Listrik, Netflix"
        placeholderTextColor="#9CA3AF"
        maxLength={MAX_NAME_LENGTH}
        autoCapitalize="words"
      />
      {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}

      {/* --- Nominal --- */}
      <Text style={styles.label}>Nominal per bulan</Text>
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
        Kalau nominalnya berubah-ubah (mis. listrik), isi perkiraan. Saat bayar, transaksinya bisa
        diubah.
      </Text>

      {/* --- Tanggal jatuh tempo --- */}
      <Text style={styles.label}>Jatuh tempo tiap tanggal</Text>
      <TextInput
        style={[styles.input, styles.dayInput, errors.dueDay && styles.inputError]}
        value={dueDay}
        onChangeText={(text) => {
          setDueDay(text);
          clearError("dueDay");
        }}
        placeholder="Mis. 5"
        placeholderTextColor="#9CA3AF"
        keyboardType="number-pad"
        maxLength={2}
      />
      {errors.dueDay && <Text style={styles.errorText}>{errors.dueDay}</Text>}

      {/* --- Dompet --- */}
      <Text style={styles.label}>Dibayar dari</Text>
      {walletOptions.length === 0 ? (
        <Text style={styles.hint}>Belum ada dompet. Tambahkan dompet dulu di beranda.</Text>
      ) : (
        <View style={styles.chipRow}>
          {walletOptions.map((wallet) => {
            const selected = wallet.id === walletId;
            return (
              <Pressable
                key={wallet.id}
                style={[styles.chip, selected && styles.chipSelected]}
                onPress={() => {
                  setWalletId(wallet.id);
                  clearError("walletId");
                }}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {wallet.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {errors.walletId && <Text style={styles.errorText}>{errors.walletId}</Text>}

      {/* --- Kategori (boleh dikosongkan: tekan lagi untuk batal pilih) --- */}
      <Text style={styles.label}>Kategori</Text>
      <View style={styles.chipRow}>
        {categoryOptions.map((category) => {
          const selected = category.id === categoryId;
          return (
            <Pressable
              key={category.id}
              style={[styles.chip, selected && styles.chipSelected]}
              onPress={() => setCategoryId(selected ? null : category.id)}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {category.name}
              </Text>
            </Pressable>
          );
        })}
      </View>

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

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    padding: 16,
  },
  label: {
    marginTop: 16,
    marginBottom: 6,
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  input: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
    fontSize: 16,
    color: "#111827",
  },
  dayInput: {
    width: 100,
  },
  inputError: {
    borderColor: "#DC2626",
  },
  errorText: {
    marginTop: 4,
    fontSize: 13,
    color: "#DC2626",
  },
  hint: {
    marginTop: 4,
    fontSize: 13,
    color: "#6B7280",
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
  },
  prefix: {
    marginRight: 6,
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
  },
  amountInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: "#111827",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
  },
  chipSelected: {
    borderColor: "#208AEF",
    backgroundColor: "#208AEF",
  },
  chipText: {
    fontSize: 14,
    color: "#374151",
  },
  chipTextSelected: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  button: {
    marginTop: 32,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#208AEF",
  },
  buttonPressed: {
    opacity: 0.7,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  cancelButton: {
    marginTop: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelText: {
    fontSize: 16,
    color: "#6B7280",
  },
});
