import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { DateField } from "@/components/DateField";
import { formStyles as styles } from "@/components/formStyles";
import { WalletPicker } from "@/components/WalletPicker";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { toDbDateTime } from "@/lib/dates";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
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
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* --- Arah --- */}
      <View style={styles.segment}>
        {directionOptions.map((option) => {
          const selected = option.value === direction;
          return (
            <Pressable
              key={option.value}
              style={[styles.segmentItem, selected && styles.segmentItemSelected]}
              onPress={() => setDirection(option.value)}
            >
              <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>{selectedOption?.hint}</Text>

      {/* --- Nama orang --- */}
      <Text style={styles.label}>{direction === "receivable" ? "Dipinjamkan ke" : "Pinjam dari"}</Text>
      <TextInput
        style={[styles.input, errors.personName && styles.inputError]}
        value={personName}
        onChangeText={(text) => {
          setPersonName(text);
          if (errors.personName) setErrors((prev) => ({ ...prev, personName: undefined }));
        }}
        placeholder="Contoh: Andi"
        placeholderTextColor="#9CA3AF"
        maxLength={MAX_NAME_LENGTH}
        autoFocus
      />
      {errors.personName && <Text style={styles.errorText}>{errors.personName}</Text>}

      {/* --- Nominal --- */}
      <Text style={styles.label}>Nominal</Text>
      <View style={[styles.amountRow, errors.amount && styles.inputError]}>
        <Text style={styles.prefix}>Rp</Text>
        <TextInput
          style={styles.amountInput}
          value={formatRupiahInput(amount)}
          onChangeText={(text) => {
            setAmount(parseRupiahInput(text));
            if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
          }}
          placeholder="0"
          placeholderTextColor="#9CA3AF"
          keyboardType="number-pad"
        />
      </View>
      {errors.amount && <Text style={styles.errorText}>{errors.amount}</Text>}

      {/* --- Dompet --- */}
      <Text style={styles.label}>
        {direction === "receivable" ? "Uang keluar dari" : "Uang masuk ke"}
      </Text>
      <WalletPicker
        wallets={activeWallets}
        value={walletId}
        onChange={(id) => {
          setWalletId(id);
          if (errors.wallet) setErrors((prev) => ({ ...prev, wallet: undefined }));
        }}
      />
      {errors.wallet && <Text style={styles.errorText}>{errors.wallet}</Text>}

      {/* --- Tanggal --- */}
      <Text style={styles.label}>Tanggal</Text>
      <DateField value={occurredAt} onChange={setOccurredAt} />

      {/* --- Catatan --- */}
      <Text style={styles.label}>Catatan</Text>
      <TextInput
        style={styles.input}
        value={note}
        onChangeText={setNote}
        placeholder="Contoh: bensin, bayar kos"
        placeholderTextColor="#9CA3AF"
        maxLength={MAX_NOTE_LENGTH}
      />
      <Text style={styles.hint}>Boleh dikosongkan.</Text>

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
    </ScrollView>
  );
}
