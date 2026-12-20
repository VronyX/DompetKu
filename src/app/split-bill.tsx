import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";

import { DateField } from "@/components/DateField";
import { useFormStyles } from "@/components/formStyles";
import {
  AmountField,
  Card,
  Field,
  FormActions,
  Screen,
  TextField,
  useInputStyles,
} from "@/components/ui";
import { WalletPicker } from "@/components/WalletPicker";
import { useCategories } from "@/context/CategoriesContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { insufficientBalanceError } from "@/lib/balanceCheck";
import { toDbDateTime } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import { computeMyShare, splitEvenly } from "@/lib/splitBill";
import { makeStyles, useTheme } from "@/theme";

// Satu baris orang di form. `key` = id sementara untuk React (bukan id database):
// dibutuhkan supaya saat baris di tengah dihapus, React tahu baris MANA yang hilang.
// Index array tidak cocok sebagai key di sini, karena index bergeser saat ada yang dihapus.
type PersonRow = {
  key: number;
  name: string;
  amount: number | null;
};

const MAX_NAME_LENGTH = 30;
const MAX_NOTE_LENGTH = 60;

// Halaman "Split Bill": saya bayar seluruh tagihan, lalu bagian orang lain jadi piutang.
export default function SplitBill() {
  const formStyles = useFormStyles();
  const inputStyles = useInputStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const { wallets } = useWallets();
  const { suggestCategory } = useCategories();
  const { addSplitBill } = useTransactions();
  const activeWallets = wallets.filter((wallet) => !wallet.isArchived);

  // useRef = "kotak" yang nilainya bertahan antar render, TAPI mengubahnya tidak memicu render
  // ulang (beda dengan useState). Cocok untuk penghitung id sementara.
  const nextKey = useRef(2);

  const [total, setTotal] = useState<number | null>(null);
  const [walletId, setWalletId] = useState<number | null>(
    activeWallets.length === 1 ? activeWallets[0].id : null,
  );
  const [note, setNote] = useState("");
  const [occurredAt, setOccurredAt] = useState(new Date());
  const [people, setPeople] = useState<PersonRow[]>([{ key: 1, name: "", amount: null }]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Dihitung dari state setiap render (bukan state terpisah), jadi selalu cocok dengan isian.
  const othersTotal = people.reduce((sum, person) => sum + (person.amount ?? 0), 0);
  const myShare = computeMyShare(total ?? 0, people.map((person) => person.amount ?? 0));

  // Mengubah satu baris: buat array BARU dengan baris itu diganti (state React tidak boleh
  // diubah langsung, sama seperti di React web).
  function updatePerson(key: number, changes: Partial<PersonRow>) {
    setPeople((prev) =>
      prev.map((person) => (person.key === key ? { ...person, ...changes } : person)),
    );
    setError(null);
  }

  function addPerson() {
    // Ambil key di luar fungsi updater: updater bisa dipanggil React lebih dari sekali
    // (Strict Mode), dan penghitungnya tidak boleh naik dua kali.
    const key = nextKey.current++;
    setPeople((prev) => [...prev, { key, name: "", amount: null }]);
  }

  function removePerson(key: number) {
    setPeople((prev) => prev.filter((person) => person.key !== key));
  }

  // Bagi rata ke semua orang + saya. Sisa pembulatan masuk ke bagian saya.
  function divideEvenly() {
    if (total === null || total <= 0) {
      setError("Enter the bill total first.");
      return;
    }
    const shares = splitEvenly(total, people.length + 1); // +1 = saya
    // shares[0] = bagian saya (dihitung otomatis), shares[1..] = orang-orang.
    setPeople((prev) => prev.map((person, index) => ({ ...person, amount: shares[index + 1] })));
    setError(null);
  }

  function validate(): string | null {
    if (total === null || total <= 0) return "Enter the bill total.";
    if (walletId === null) return "Choose the wallet you paid with.";
    if (people.length === 0) return "Add at least one person.";
    if (people.some((person) => person.name.trim() === "")) return "Enter a name for each person.";
    if (people.some((person) => person.amount === null || person.amount <= 0)) {
      return "Enter each person's share (greater than 0).";
    }
    if (myShare < 0) return "Other people's shares are more than the bill total.";
    // Seluruh total dibayar dari dompet ini -> bank / e-wallet / cash tidak boleh minus.
    const wallet = activeWallets.find((w) => w.id === walletId);
    if (wallet) return insufficientBalanceError(wallet, total);
    return null;
  }

  async function handleSave() {
    const message = validate();
    setError(message);
    if (message !== null || total === null || walletId === null) return;

    setIsSaving(true);
    try {
      const trimmedNote = note.trim() === "" ? null : note.trim();
      await addSplitBill({
        walletId,
        note: trimmedNote,
        // Kategori bagian saya ditebak dari catatan (sama seperti form transaksi).
        // Kalau salah, bisa diubah lewat halaman Ubah Transaksi.
        categoryId: await suggestCategory(trimmedNote, "expense"),
        occurredAt: toDbDateTime(occurredAt),
        myShare,
        people: people.map((person) => ({ name: person.name.trim(), amount: person.amount ?? 0 })),
      });
      router.back();
    } catch (err) {
      console.error(err);
      Alert.alert("Couldn't save", "The split bill couldn't be saved. Please try again.");
      setIsSaving(false);
    }
  }

  return (
    <Screen footer={<FormActions onSave={handleSave} isSaving={isSaving} />}>
      {/* Tahap 13: pintu ke alur split per item (dari aplikasi SplitYuk). Form di bawahnya
      tetap sama untuk split cepat (isi total saja). */}
      <Card onPress={() => router.push("/split-scan/items")} style={styles.byItem}>
        <View style={styles.byItemIcon}>
          <Ionicons name="camera-outline" size={22} color={colors.primary} />
        </View>
        <View style={styles.byItemText}>
          <Text style={styles.byItemTitle}>Split by item</Text>
          <Text style={styles.byItemHint}>Scan a receipt or list the items, then pick who had what.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
      </Card>

      <Text style={formStyles.hint}>
        You paid the whole bill. Your share is recorded as an expense; everyone else&apos;s share is
        recorded as a receivable.
      </Text>

      {/* --- Total --- */}
      <AmountField
        label="Bill total"
        value={total}
        onChange={(value) => {
          setTotal(value);
          setError(null);
        }}
        autoFocus
      />

      {/* --- Catatan --- */}
      <TextField
        label="Note"
        value={note}
        onChangeText={setNote}
        placeholder="e.g. dinner at Solaria"
        maxLength={MAX_NOTE_LENGTH}
      />

      {/* --- Dompet --- */}
      <Field label="Paid with">
        <WalletPicker
          wallets={activeWallets}
          value={walletId}
          onChange={(id) => {
            setWalletId(id);
            setError(null);
          }}
        />
      </Field>

      {/* --- Tanggal --- */}
      <Field label="Date">
        <DateField value={occurredAt} onChange={setOccurredAt} />
      </Field>

      {/* --- Orang-orang --- */}
      <View style={styles.peopleHeader}>
        <Text style={formStyles.label}>Other people&apos;s shares</Text>
        <Pressable onPress={divideEvenly} hitSlop={8}>
          <Text style={[formStyles.link, styles.headerLink]}>Split evenly</Text>
        </Pressable>
      </View>
      <View style={styles.peopleList}>
        {people.map((person) => (
          <View key={person.key} style={styles.personRow}>
            {/* Dua input dalam satu baris: tidak pakai TextField (yang punya label sendiri),
                tapi tetap memakai style input yang sama lewat useInputStyles. */}
            <TextInput
              style={[inputStyles.input, styles.nameInput]}
              value={person.name}
              onChangeText={(text) => updatePerson(person.key, { name: text })}
              placeholder="Name"
              placeholderTextColor={colors.textSubtle}
              maxLength={MAX_NAME_LENGTH}
            />
            <TextInput
              style={[inputStyles.input, styles.amountInput]}
              value={formatRupiahInput(person.amount)}
              onChangeText={(text) => updatePerson(person.key, { amount: parseRupiahInput(text) })}
              placeholder="Rp 0"
              placeholderTextColor={colors.textSubtle}
              keyboardType="number-pad"
            />
            <Pressable onPress={() => removePerson(person.key)} hitSlop={8}>
              <Text style={styles.remove}>✕</Text>
            </Pressable>
          </View>
        ))}
      </View>
      <Pressable onPress={addPerson} style={styles.addPerson} hitSlop={8}>
        <Text style={formStyles.link}>+ Add person</Text>
      </Pressable>

      {/* --- Ringkasan --- */}
      <Card style={styles.summary}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Total</Text>
          <Text style={styles.summaryValue}>{formatRupiah(total ?? 0)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Others&apos; shares (receivable)</Text>
          <Text style={styles.summaryValue}>{formatRupiah(othersTotal)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.myShareLabel}>My share (expense)</Text>
          <Text style={[styles.myShareValue, myShare < 0 && styles.negative]}>
            {formatRupiah(myShare)}
          </Text>
        </View>
      </Card>

      {error !== null && <Text style={formStyles.errorText}>{error}</Text>}

    </Screen>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize, radius }) => ({
  byItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  byItemIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryTint,
  },
  byItemText: {
    flex: 1,
  },
  byItemTitle: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
  },
  byItemHint: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  peopleHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  headerLink: {
    marginBottom: 6,
  },
  peopleList: {
    gap: 8,
  },
  personRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  nameInput: {
    flex: 3,
  },
  amountInput: {
    flex: 2,
  },
  remove: {
    paddingHorizontal: 4,
    fontSize: 18,
    color: colors.textSubtle,
  },
  addPerson: {
    marginTop: 12,
    alignSelf: "flex-start",
  },
  summary: {
    marginTop: 20,
    gap: 6,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  summaryLabel: {
    flex: 1,
    fontSize: 14,
    color: colors.textMuted,
  },
  summaryValue: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  myShareLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  myShareValue: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  negative: {
    color: colors.danger,
  },
}));
