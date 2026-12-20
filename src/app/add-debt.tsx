import { router } from "expo-router";
import { useState } from "react";
import { Alert, Text } from "react-native";

import { DateField } from "@/components/DateField";
import { useFormStyles } from "@/components/formStyles";
import { AmountField, Field, FormActions, Screen, Segment, TextField } from "@/components/ui";
import { WalletPicker } from "@/components/WalletPicker";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { insufficientBalanceError } from "@/lib/balanceCheck";
import { toDbDateTime } from "@/lib/dates";
import type { DebtDirection } from "@/types/debt";

const directionOptions: { value: DebtDirection; label: string; hint: string }[] = [
  {
    value: "receivable",
    label: "I lend",
    hint:
      "Receivable: money leaves your wallet; they pay you back later. " +
      "Bought something for them? Use \"Paid for someone else\" in Add Transaction.",
  },
  {
    value: "payable",
    label: "I borrow",
    hint:
      "Debt: money comes into your wallet; you pay it back later. " +
      "Someone bought something for you instead? Use \"Paid by someone else\" in Add Transaction.",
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
    if (personName.trim() === "") result.personName = "Enter the person's name.";
    if (amount === null || amount <= 0) result.amount = "Enter an amount greater than 0.";
    if (walletId === null) result.wallet = "Choose a wallet.";
    // Meminjamkan (piutang) = uang keluar dari dompet -> bank / e-wallet / cash tidak boleh minus.
    const wallet = activeWallets.find((w) => w.id === walletId);
    if (direction === "receivable" && wallet && amount !== null && amount > 0) {
      const balanceError = insufficientBalanceError(wallet, amount);
      if (balanceError) result.amount = balanceError;
    }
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
      Alert.alert("Couldn't save", "The debt couldn't be saved. Please try again.");
      setIsSaving(false);
    }
  }

  return (
    <Screen footer={<FormActions onSave={handleSave} isSaving={isSaving} />}>
      {/* --- Arah --- */}
      <Segment options={directionOptions} value={direction} onChange={setDirection} />
      <Text style={styles.hint}>{selectedOption?.hint}</Text>

      {/* --- Nama orang --- */}
      <TextField
        label={direction === "receivable" ? "Lent to" : "Borrowed from"}
        error={errors.personName}
        value={personName}
        onChangeText={(text) => {
          setPersonName(text);
          if (errors.personName) setErrors((prev) => ({ ...prev, personName: undefined }));
        }}
        placeholder="e.g. Andi"
        maxLength={MAX_NAME_LENGTH}
        autoFocus
      />

      {/* --- Nominal --- */}
      <AmountField
        label="Amount"
        error={errors.amount}
        value={amount}
        onChange={(value) => {
          setAmount(value);
          if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
        }}
      />

      {/* --- Dompet --- */}
      <Field
        label={direction === "receivable" ? "Paid from" : "Received into"}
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
      <Field label="Date">
        <DateField value={occurredAt} onChange={setOccurredAt} />
      </Field>

      {/* --- Catatan --- */}
      <TextField
        label="Note"
        hint="Optional."
        value={note}
        onChangeText={setNote}
        placeholder="e.g. fuel, rent"
        maxLength={MAX_NOTE_LENGTH}
      />

    </Screen>
  );
}
