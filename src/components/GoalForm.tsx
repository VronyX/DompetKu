import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { formStyles as styles } from "@/components/formStyles";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";
import { useWallets } from "@/context/WalletsContext";
import { getIncomeExpense } from "@/db/reports";
import type { SavingsGoalInput } from "@/db/savingsGoals";
import { formatDate } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { last30Days, TARGET_EMERGENCY_MONTHS } from "@/lib/healthScore";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import { fromDateOnly, toDateOnly } from "@/lib/savingsGoal";

const MAX_NAME_LENGTH = 30;

type FormErrors = {
  name?: string;
  targetAmount?: string;
  walletId?: string;
};

type GoalFormProps = {
  // Kosong = mode "Tambah"; terisi = mode "Ubah".
  initialValue?: SavingsGoalInput;
  onSubmit: (input: SavingsGoalInput) => Promise<void>;
  footer?: React.ReactNode;
};

// Polanya sama dengan BudgetForm: satu useState per kolom, validate() mengembalikan error.
export function GoalForm({ initialValue, onSubmit, footer }: GoalFormProps) {
  const db = useSQLiteContext();
  const { wallets } = useWallets();
  const { goals } = useSavingsGoals();
  const { salary } = useRecurringBills();

  // Pilihan "dana darurat" hanya muncul kalau belum ada target LAIN yang ditandai
  // (maksimal satu, dijaga juga oleh unique index di database).
  const canBeEmergencyFund =
    initialValue?.isEmergencyFund === true || !goals.some((goal) => goal.isEmergencyFund);

  // Dompet yang bisa dipilih: aktif, bukan kartu kredit, dan belum dipakai target lain
  // (satu dompet = satu target, supaya saldonya tidak terhitung dua kali).
  const usedWalletIds = goals
    .map((goal) => goal.walletId)
    .filter((id) => id !== initialValue?.walletId);
  const walletOptions = wallets.filter(
    (wallet) =>
      wallet.type !== "credit_card" &&
      !usedWalletIds.includes(wallet.id) &&
      (!wallet.isArchived || wallet.id === initialValue?.walletId),
  );

  const [name, setName] = useState(initialValue?.name ?? "");
  const [targetAmount, setTargetAmount] = useState<number | null>(
    initialValue?.targetAmount ?? null,
  );
  const [walletId, setWalletId] = useState<number | null>(initialValue?.walletId ?? null);
  // Disimpan sebagai teks "YYYY-MM-DD" (sama seperti di database), null = tanpa tenggat.
  const [targetDate, setTargetDate] = useState<string | null>(initialValue?.targetDate ?? null);
  const [isEmergencyFund, setIsEmergencyFund] = useState(initialValue?.isEmergencyFund ?? false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  // Saran nominal dana darurat, ditampilkan DUA-DUANYA supaya user memilih sendiri:
  // - 6 × pengeluaran 30 hari: patokan yang umum, tapi baru akurat kalau sebulan penuh tercatat.
  // - 6 × gaji: lebih aman (lebih besar) dan langsung tersedia dari pengaturan.
  const [monthlyExpense, setMonthlyExpense] = useState(0);
  useEffect(() => {
    const range = last30Days(new Date());
    getIncomeExpense(db, range.start, range.end).then((result) => setMonthlyExpense(result.expense));
  }, [db]);
  const suggestions = [
    { label: "pengeluaran 30 hari", base: monthlyExpense },
    { label: "gaji", base: salary ?? 0 },
  ]
    .filter((suggestion) => suggestion.base > 0)
    .map((suggestion) => ({
      label: suggestion.label,
      amount: suggestion.base * TARGET_EMERGENCY_MONTHS,
    }));

  function openDatePicker() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    DateTimePickerAndroid.open({
      value: targetDate !== null ? fromDateOnly(targetDate) : tomorrow,
      mode: "date",
      // Tenggat harus di masa depan. (Beda dengan DateField yang melarang tanggal masa depan.)
      minimumDate: tomorrow,
      onValueChange: (_event, date) => setTargetDate(toDateOnly(date)),
    });
  }

  function validate(): FormErrors {
    const result: FormErrors = {};
    if (name.trim() === "") result.name = "Nama target wajib diisi.";
    if (targetAmount === null || targetAmount <= 0) result.targetAmount = "Isi nominal target.";
    if (walletId === null) result.walletId = "Pilih dompet tabungan.";
    return result;
  }

  async function handleSave() {
    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0 || targetAmount === null || walletId === null) return;

    setIsSaving(true);
    try {
      await onSubmit({ name: name.trim(), targetAmount, targetDate, walletId, isEmergencyFund });
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal menyimpan", "Target tidak bisa disimpan. Coba lagi.");
      setIsSaving(false);
    }
  }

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
      <Text style={styles.label}>Nama target</Text>
      <TextInput
        style={[styles.input, errors.name && styles.inputError]}
        value={name}
        onChangeText={(text) => {
          setName(text);
          clearError("name");
        }}
        placeholder="Contoh: Dana darurat, Liburan"
        placeholderTextColor="#9CA3AF"
        maxLength={MAX_NAME_LENGTH}
        autoCapitalize="sentences"
      />
      {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}

      {/* --- Dana darurat? --- */}
      {canBeEmergencyFund && (
        <>
          <Text style={styles.label}>Jenis</Text>
          <View style={styles.segment}>
            {[
              { value: false, label: "Tabungan biasa" },
              { value: true, label: "Dana darurat" },
            ].map((option) => {
              const selected = option.value === isEmergencyFund;
              return (
                <Pressable
                  key={option.label}
                  style={[styles.segmentItem, selected && styles.segmentItemSelected]}
                  onPress={() => setIsEmergencyFund(option.value)}
                >
                  <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {isEmergencyFund && (
            <Text style={styles.hint}>
              Saldo dompet target ini dipakai sebagai dana darurat di Skor Kesehatan Keuangan.
            </Text>
          )}
        </>
      )}

      {/* --- Nominal target --- */}
      <Text style={styles.label}>Target</Text>
      <View style={[styles.amountRow, errors.targetAmount && styles.inputError]}>
        <Text style={styles.prefix}>Rp</Text>
        <TextInput
          style={styles.amountInput}
          value={formatRupiahInput(targetAmount)}
          onChangeText={(text) => {
            setTargetAmount(parseRupiahInput(text));
            clearError("targetAmount");
          }}
          placeholder="0"
          placeholderTextColor="#9CA3AF"
          keyboardType="number-pad"
        />
      </View>
      {errors.targetAmount && <Text style={styles.errorText}>{errors.targetAmount}</Text>}
      {isEmergencyFund && suggestions.length > 0 && (
        <>
          <Text style={styles.hint}>Saran (ketuk untuk memakai):</Text>
          <View style={styles.chipRow}>
            {suggestions.map((suggestion) => {
              const selected = suggestion.amount === targetAmount;
              return (
                <Pressable
                  key={suggestion.label}
                  style={[styles.chip, selected && styles.chipSelected]}
                  onPress={() => {
                    setTargetAmount(suggestion.amount);
                    clearError("targetAmount");
                  }}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {TARGET_EMERGENCY_MONTHS} × {suggestion.label} = {formatRupiah(suggestion.amount)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {monthlyExpense > 0 && salary !== null && monthlyExpense < salary / 2 && (
            <Text style={styles.hint}>
              Pengeluaran 30 hari masih jauh di bawah gaji. Mungkin belum semua tercatat, jadi saran
              dari gaji lebih aman.
            </Text>
          )}
        </>
      )}

      {/* --- Dompet --- */}
      <Text style={styles.label}>Dompet tabungan</Text>
      {walletOptions.length === 0 ? (
        <Text style={styles.hint}>
          Tidak ada dompet yang bisa dipilih. Buat dompet khusus tabungan dulu di beranda.
        </Text>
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
      <Text style={styles.hint}>
        Uang terkumpul = saldo dompet ini. Pakai dompet khusus (mis. kantong tabungan di bank),
        jangan dompet harian. Saldonya tidak dihitung di &quot;aman dibelanjakan&quot;.
      </Text>

      {/* --- Tenggat (opsional) --- */}
      <Text style={styles.label}>Tenggat</Text>
      <View style={styles.chipRow}>
        <Pressable
          style={[styles.chip, targetDate === null && styles.chipSelected]}
          onPress={() => setTargetDate(null)}
        >
          <Text style={[styles.chipText, targetDate === null && styles.chipTextSelected]}>
            Tanpa tenggat
          </Text>
        </Pressable>
        <Pressable
          style={[styles.chip, targetDate !== null && styles.chipSelected]}
          onPress={openDatePicker}
        >
          <Text style={[styles.chipText, targetDate !== null && styles.chipTextSelected]}>
            {targetDate !== null ? formatDate(fromDateOnly(targetDate)) : "Pilih tanggal"}
          </Text>
        </Pressable>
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
