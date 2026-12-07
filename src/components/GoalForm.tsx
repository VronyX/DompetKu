import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, Text } from "react-native";

import { useFormStyles } from "@/components/formStyles";
import {
  AmountField,
  Chip,
  ChipRow,
  DatePickerSheet,
  Field,
  FormActions,
  Screen,
  Segment,
  TextField,
} from "@/components/ui";
import { WalletPicker } from "@/components/WalletPicker";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useSavingsGoals } from "@/context/SavingsGoalsContext";
import { useWallets } from "@/context/WalletsContext";
import { getIncomeExpense } from "@/db/reports";
import type { SavingsGoalInput } from "@/db/savingsGoals";
import { formatDate } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { last30Days, TARGET_EMERGENCY_MONTHS } from "@/lib/healthScore";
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
  // Hanya di halaman Ubah: menampilkan tombol Delete di baris tombol bawah.
  onDelete?: () => void;
};

// Polanya sama dengan BudgetForm: satu useState per kolom, validate() mengembalikan error.
export function GoalForm({ initialValue, onSubmit, onDelete }: GoalFormProps) {
  const styles = useFormStyles();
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
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  // Saran nominal dana darurat, ditampilkan DUA-DUANYA supaya user memilih sendiri:
  // - 6 × pengeluaran 30 hari: patokan yang umum, tapi baru akurat kalau sebulan penuh tercatat.
  // - 6 × gaji: lebih aman (lebih besar) dan langsung tersedia dari pengaturan.
  const [monthlyExpense, setMonthlyExpense] = useState(0);
  useEffect(() => {
    const range = last30Days(new Date());
    getIncomeExpense(db, range.start, range.end).then((result) => setMonthlyExpense(result.expense));
  }, [db]);
  const suggestions = [
    { label: "30-day expenses", base: monthlyExpense },
    { label: "salary", base: salary ?? 0 },
  ]
    .filter((suggestion) => suggestion.base > 0)
    .map((suggestion) => ({
      label: suggestion.label,
      amount: suggestion.base * TARGET_EMERGENCY_MONTHS,
    }));

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  function validate(): FormErrors {
    const result: FormErrors = {};
    if (name.trim() === "") result.name = "Enter a goal name.";
    if (targetAmount === null || targetAmount <= 0) result.targetAmount = "Enter a target amount.";
    if (walletId === null) result.walletId = "Choose a savings wallet.";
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
      Alert.alert("Couldn't save", "The goal couldn't be saved. Please try again.");
      setIsSaving(false);
    }
  }

  function clearError(field: keyof FormErrors) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  return (
    <Screen footer={<FormActions onSave={handleSave} isSaving={isSaving} onDelete={onDelete} />}>
      {/* --- Nama --- */}
      <TextField
        label="Goal name"
        error={errors.name}
        value={name}
        onChangeText={(text) => {
          setName(text);
          clearError("name");
        }}
        placeholder="e.g. Emergency fund, Vacation"
        maxLength={MAX_NAME_LENGTH}
        autoCapitalize="sentences"
      />

      {/* --- Dana darurat? --- */}
      {canBeEmergencyFund && (
        <Field
          label="Type"
          hint={
            isEmergencyFund
              ? "This goal's wallet balance is used as your emergency fund in the Financial Health score."
              : undefined
          }
        >
          <Segment
            options={[
              { value: false, label: "Regular savings" },
              { value: true, label: "Emergency fund" },
            ]}
            value={isEmergencyFund}
            onChange={setIsEmergencyFund}
          />
        </Field>
      )}

      {/* --- Nominal target --- */}
      <AmountField
        label="Target"
        error={errors.targetAmount}
        value={targetAmount}
        onChange={(value) => {
          setTargetAmount(value);
          clearError("targetAmount");
        }}
      />
      {isEmergencyFund && suggestions.length > 0 && (
        <>
          <Text style={styles.hint}>Suggestions (tap to use):</Text>
          <ChipRow>
            {suggestions.map((suggestion) => (
              <Chip
                key={suggestion.label}
                label={`${TARGET_EMERGENCY_MONTHS} × ${suggestion.label} = ${formatRupiah(suggestion.amount)}`}
                selected={suggestion.amount === targetAmount}
                onPress={() => {
                  setTargetAmount(suggestion.amount);
                  clearError("targetAmount");
                }}
              />
            ))}
          </ChipRow>
          {monthlyExpense > 0 && salary !== null && monthlyExpense < salary / 2 && (
            <Text style={styles.hint}>
              Your 30-day expenses are far below your salary. Maybe not everything is recorded yet, so the
              salary-based suggestion is safer.
            </Text>
          )}
        </>
      )}

      {/* --- Dompet --- */}
      <Field
        label="Savings wallet"
        error={errors.walletId}
        hint={`Amount saved = this wallet's balance. Use a dedicated wallet (e.g. a savings pocket at your bank), not your everyday one. Its balance isn't counted in "Safe to spend".`}
      >
        {walletOptions.length === 0 ? (
          <Text style={styles.hint}>
            No wallets to choose from. Create a wallet just for savings on the dashboard first.
          </Text>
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

      {/* --- Tenggat (opsional) --- */}
      <Field label="Deadline">
        <ChipRow>
          <Chip
            label="No deadline"
            selected={targetDate === null}
            onPress={() => setTargetDate(null)}
          />
          <Chip
            label={targetDate !== null ? formatDate(fromDateOnly(targetDate)) : "Pick a date"}
            selected={targetDate !== null}
            onPress={() => setIsPickerOpen(true)}
          />
        </ChipRow>
      </Field>
      {isPickerOpen && (
        <DatePickerSheet
          value={targetDate !== null ? fromDateOnly(targetDate) : tomorrow}
          // Tenggat harus di masa depan. (Beda dengan DateField yang melarang tanggal masa depan.)
          minimumDate={tomorrow}
          onConfirm={(date) => {
            setTargetDate(toDateOnly(date));
            setIsPickerOpen(false);
          }}
          onCancel={() => setIsPickerOpen(false)}
        />
      )}
    </Screen>
  );
}
