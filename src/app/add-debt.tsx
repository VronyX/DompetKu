import { router } from "expo-router";
import { useState } from "react";
import { Alert, Text } from "react-native";

import { DateField } from "@/components/DateField";
import { useFormStyles } from "@/components/formStyles";
import { AmountField, Field, FormActions, Screen, Segment, TextField } from "@/components/ui";
import { WalletPicker } from "@/components/WalletPicker";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { toDbDateTime } from "@/lib/dates";
import type { DebtDirection } from "@/types/debt";

const directionOptions: { value: DebtDirection; label: string; hint: string }[] = [
  {
    value: "receivable",
    label: "Saya meminjamkan",
    hint: "Piutang: uang keluar dari dompetmu, nanti dia yang mengembalikan.",
  },
  {
    value: "payable",
    label: "Saya meminjam",
    hint: "Hutang: uang masuk ke dompetmu, nanti kamu yang mengembalikan.",
  },
];

const MAX_NAME_LENGTH = 30;
const MAX_NOTE_LENGTH = 60;

type FormErrors = {
  personName?: string;
  amount?: string;
  wallet?: string;
};

// Halaman "Catat Hutang / Piutang": membuat 1 baris debts + 1 transaksi pertama.
export default function AddDebt() {
  const styles = useFormStyles();
  const { wallets } = useWallets();
  const { addDebt } = useTransactions();
  const activeWallets = wallets.filter((wallet) => !wallet.isArchived);

  const [direction, setDirection] = useState<DebtDirection>("receivable");
  const [personName, setPersonName] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [walletId, setWalletId] = useState<number | null>(
    activeWallets.length === 1 ? activeWallets[0].id : null,
  );
  const [occurredAt, setOccurredAt] = useState(new Date());
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const selectedOption = directionOptions.find((option) => option.value === direction);

  function validate(): FormErrors {
    const result: FormErrors = {};
    if (personName.trim() === "") result.personName = "Nama orang wajib diisi.";
    if (amount === null || amount <= 0) result.amount = "Nominal wajib diisi dan lebih dari 0.";
    if (walletId === null) result.wallet = "Pilih dompet.";
    return result;
  }

  async function handleSave() {
    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0 || amount === null || walletId === null) return;

    setIsSaving(true);
    try {
      const trimmedNote = note.trim();
      await addDebt(
        { personName: personName.trim(), direction, note: trimmedNote === "" ? null : trimmedNote },
        { walletId, amount, occurredAt: toDbDateTime(occurredAt) },
      );
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal menyimpan", "Hutang tidak bisa disimpan. Coba lagi.");
      setIsSaving(false);
    }
  }

  return (
    <Screen>
      {/* --- Arah --- */}
      <Segment options={directionOptions} value={direction} onChange={setDirection} />
      <Text style={styles.hint}>{selectedOption?.hint}</Text>

      {/* --- Nama orang --- */}
      <TextField
        label={direction === "receivable" ? "Dipinjamkan ke" : "Pinjam dari"}
        error={errors.personName}
        value={personName}
        onChangeText={(text) => {
          setPersonName(text);
          if (errors.personName) setErrors((prev) => ({ ...prev, personName: undefined }));
        }}
        placeholder="Contoh: Andi"
        maxLength={MAX_NAME_LENGTH}
        autoFocus
      />

      {/* --- Nominal --- */}
      <AmountField
        label="Nominal"
        error={errors.amount}
        value={amount}
        onChange={(value) => {
          setAmount(value);
          if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
        }}
      />

      {/* --- Dompet --- */}
      <Field
        label={direction === "receivable" ? "Uang keluar dari" : "Uang masuk ke"}
        error={errors.wallet}
      >
        <WalletPicker
          wallets={activeWallets}
          value={walletId}
          onChange={(id) => {
            setWalletId(id);
            if (errors.wallet) setErrors((prev) => ({ ...prev, wallet: undefined }));
          }}
        />
      </Field>

      {/* --- Tanggal --- */}
      <Field label="Tanggal">
        <DateField value={occurredAt} onChange={setOccurredAt} />
      </Field>

      {/* --- Catatan --- */}
      <TextField
        label="Catatan"
        hint="Boleh dikosongkan."
        value={note}
        onChangeText={setNote}
        placeholder="Contoh: bensin, bayar kos"
        maxLength={MAX_NOTE_LENGTH}
      />

      <FormActions onSave={handleSave} isSaving={isSaving} />
    </Screen>
  );
}
