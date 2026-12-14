import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

import { CurrencyPicker } from "@/components/CurrencyPicker";
import { FormActions, Screen, TextField } from "@/components/ui";
import { useForeignHoldings } from "@/context/ForeignHoldingsContext";
import type { ForeignHoldingInput } from "@/db/foreignHoldings";
import { hasDecimals } from "@/lib/currencies";
import { formatRupiah } from "@/lib/formatRupiah";
import { amountToInput, formatRate, parseForeignAmount, toIdr } from "@/lib/fxRates";

const MAX_NOTE_LENGTH = 30;

type FormErrors = {
  currency?: string;
  amount?: string;
};

type ForeignHoldingFormProps = {
  // Kosong = mode "Tambah"; terisi = mode "Ubah".
  initialValue?: ForeignHoldingInput;
  onSubmit: (input: ForeignHoldingInput) => Promise<void>;
  // Hanya di halaman Ubah: menampilkan tombol Delete.
  onDelete?: () => void;
};

// Form valas (Tahap 14). Polanya sama dengan GoalForm: satu useState per kolom + validate().
// Jumlah diketik sebagai TEKS lalu diubah ke sen oleh parseForeignAmount, karena AmountField
// khusus rupiah (tanpa desimal).
export function ForeignHoldingForm({ initialValue, onSubmit, onDelete }: ForeignHoldingFormProps) {
  const { rates } = useForeignHoldings();

  const [currency, setCurrency] = useState<string | null>(initialValue?.currency ?? null);
  const [amountText, setAmountText] = useState(
    initialValue ? amountToInput(initialValue.amount, initialValue.currency) : "",
  );
  const [note, setNote] = useState(initialValue?.note ?? "");
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  // Pratinjau nilai rupiah selagi mengetik.
  const amount = currency !== null ? parseForeignAmount(amountText, currency) : null;
  const rate = currency !== null ? rates[currency] : undefined;

  function selectCurrency(code: string) {
    setCurrency(code);
    clearError("currency");
    // Ganti dari SGD ke JPY: "250,50" tidak valid untuk JPY, tapi biarkan validasi yang memberi tahu.
    clearError("amount");
  }

  function validate(): FormErrors {
    const result: FormErrors = {};
    if (currency === null) result.currency = "Choose a currency.";
    else if (amount === null) {
      result.amount = hasDecimals(currency)
        ? "Enter an amount, e.g. 250 or 250,50."
        : `${currency} has no decimals. Enter a whole number.`;
    }
    return result;
  }

  async function handleSave() {
    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0 || currency === null || amount === null) return;

    setIsSaving(true);
    try {
      const trimmedNote = note.trim();
      await onSubmit({ currency, amount, note: trimmedNote === "" ? null : trimmedNote });
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert("Couldn't save", "The foreign currency couldn't be saved. Please try again.");
      setIsSaving(false);
    }
  }

  function clearError(field: keyof FormErrors) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  return (
    <Screen footer={<FormActions onSave={handleSave} isSaving={isSaving} onDelete={onDelete} />}>
      {/* --- Mata uang: dropdown (sheet) dengan simbol --- */}
      <CurrencyPicker value={currency} onChange={selectCurrency} error={errors.currency} />

      {/* --- Jumlah --- */}
      <TextField
        label={currency !== null ? `Amount (${currency})` : "Amount"}
        error={errors.amount}
        value={amountText}
        onChangeText={(text) => {
          setAmountText(text);
          clearError("amount");
        }}
        placeholder={currency !== null && !hasDecimals(currency) ? "e.g. 10000" : "e.g. 250,50"}
        keyboardType="decimal-pad"
        hint={
          amount !== null && rate !== undefined && currency !== null
            ? `≈ ${formatRupiah(toIdr(amount, rate.idrPerUnit))} (1 ${currency} = ${formatRate(rate.idrPerUnit)})`
            : "Just the amount you hold now. Change it any time; no transactions are recorded."
        }
      />

      {/* --- Keterangan (opsional) --- */}
      <TextField
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="e.g. Cash, Wise, leftover from trip"
        maxLength={MAX_NOTE_LENGTH}
        autoCapitalize="sentences"
      />
    </Screen>
  );
}
