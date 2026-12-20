import { router } from "expo-router";
import { useState } from "react";
import { Alert, Share, Text, View } from "react-native";

import { DateField } from "@/components/DateField";
import { useFormStyles } from "@/components/formStyles";
import { Button, Card, Field, Screen, TextField } from "@/components/ui";
import { WalletPicker } from "@/components/WalletPicker";
import { useCategories } from "@/context/CategoriesContext";
import { ME, useSplitScan } from "@/context/SplitScanContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { insufficientBalanceError } from "@/lib/balanceCheck";
import { computeSplit, lineNote, summaryText, toSplitBillShares } from "@/lib/billSplit";
import { toDbDateTime } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, numeric } from "@/theme";

const MAX_NOTE_LENGTH = 60;

// Langkah 4 dari 4: hasil per orang, lalu simpan.
// Simpan memakai addSplitBill yang sama dengan form Split Bill biasa (Tahap 9):
// bagian saya = expense, bagian orang lain = debt_out + piutang baru.
export default function SplitSummaryScreen() {
  const formStyles = useFormStyles();
  const styles = useStyles();
  const { items, people, portions, charges } = useSplitScan();
  const { wallets } = useWallets();
  const { suggestCategory } = useCategories();
  const { addSplitBill } = useTransactions();
  const activeWallets = wallets.filter((wallet) => !wallet.isArchived);

  const [note, setNote] = useState("");
  const [walletId, setWalletId] = useState<number | null>(
    activeWallets.length === 1 ? activeWallets[0].id : null,
  );
  const [occurredAt, setOccurredAt] = useState(new Date());
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Dihitung ulang setiap render dari data context (bukan state terpisah), jadi selalu cocok.
  const summary = computeSplit(items, people, portions, charges);
  const shares = toSplitBillShares(summary);
  // Yang keluar dari dompet = jumlah bagian semua orang (sudah dibulatkan per orang).
  const paidTotal = summary.people.reduce((sum, person) => sum + person.total, 0);

  async function handleShare() {
    // Share bawaan React Native: membuka menu "Bagikan" Android (WhatsApp, dll.). Tanpa package.
    await Share.share({ message: summaryText(summary, note) });
  }

  function validate(): string | null {
    if (walletId === null) return "Choose the wallet you paid with.";
    if (paidTotal <= 0) return "The bill total is 0.";
    const wallet = activeWallets.find((w) => w.id === walletId);
    if (wallet) return insufficientBalanceError(wallet, paidTotal);
    return null;
  }

  async function handleSave() {
    const message = validate();
    setError(message);
    if (message !== null || walletId === null) return;

    setIsSaving(true);
    try {
      const trimmedNote = note.trim() === "" ? null : note.trim();
      await addSplitBill({
        walletId,
        note: trimmedNote,
        categoryId: await suggestCategory(trimmedNote, "expense"),
        occurredAt: toDbDateTime(occurredAt),
        myShare: shares.myShare,
        people: shares.people,
      });
      // Tutup seluruh alur (4 halaman) + form Split Bill di bawahnya, kembali ke Dashboard.
      router.dismissTo("/");
    } catch (err) {
      console.error(err);
      Alert.alert("Couldn't save", "The split bill couldn't be saved. Please try again.");
      setIsSaving(false);
    }
  }

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <Button title="Share" variant="secondary" onPress={handleShare} />
          <Button
            title={isSaving ? "Saving..." : "Save"}
            onPress={handleSave}
            disabled={isSaving}
            style={styles.save}
          />
        </View>
      }
    >
      <View style={styles.list}>
        {summary.people.map((person) => (
          <Card key={person.name} style={styles.card}>
            <View style={styles.personHeader}>
              <Text style={styles.personName}>{person.name === ME ? "Me" : person.name}</Text>
              <Text style={styles.personTotal}>{formatRupiah(person.total)}</Text>
            </View>
            {person.lines.map((line, index) => {
              const lineDetail = lineNote(line);
              return (
                <View key={index} style={styles.line}>
                  <Text style={styles.lineName}>
                    {line.itemName}
                    {lineDetail !== "" && <Text style={styles.lineNote}> · {lineDetail}</Text>}
                  </Text>
                  <Text style={styles.lineAmount}>{formatRupiah(Math.round(line.amount))}</Text>
                </View>
              );
            })}
            {person.breakdown.discount > 0 && (
              <ExtraLine label="Discount" amount={-person.breakdown.discount} />
            )}
            {person.breakdown.service > 0 && <ExtraLine label="Service" amount={person.breakdown.service} />}
            {person.breakdown.tax > 0 && <ExtraLine label="Tax" amount={person.breakdown.tax} />}
            {person.lines.length === 0 && <Text style={styles.lineNote}>Nothing assigned</Text>}
          </Card>
        ))}
      </View>

      <Card style={styles.totals}>
        <View style={styles.line}>
          <Text style={styles.totalLabel}>Total paid</Text>
          <Text style={styles.totalValue}>{formatRupiah(paidTotal)}</Text>
        </View>
        <View style={styles.line}>
          <Text style={styles.lineName}>My share (expense)</Text>
          <Text style={styles.lineAmount}>{formatRupiah(shares.myShare)}</Text>
        </View>
        <View style={styles.line}>
          <Text style={styles.lineName}>Others&apos; shares (receivable)</Text>
          <Text style={styles.lineAmount}>{formatRupiah(paidTotal - shares.myShare)}</Text>
        </View>
      </Card>

      <Text style={formStyles.sectionTitle}>Save to Dompetku</Text>
      <TextField
        label="Note"
        value={note}
        onChangeText={setNote}
        placeholder="e.g. lunch at Marugame"
        maxLength={MAX_NOTE_LENGTH}
      />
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
      <Field label="Date">
        <DateField value={occurredAt} onChange={setOccurredAt} />
      </Field>

      {error !== null && <Text style={formStyles.errorText}>{error}</Text>}
    </Screen>
  );
}

function ExtraLine({ label, amount }: { label: string; amount: number }) {
  const styles = useStyles();
  return (
    <View style={styles.line}>
      <Text style={styles.lineNote}>{label}</Text>
      <Text style={styles.lineNote}>{formatRupiah(Math.round(amount))}</Text>
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  list: {
    gap: spacing.md,
  },
  card: {
    gap: 6,
  },
  personHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
  },
  personName: {
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.text,
  },
  personTotal: {
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.text,
    ...numeric,
  },
  line: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  lineName: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  lineNote: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    ...numeric,
  },
  lineAmount: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    ...numeric,
  },
  totals: {
    marginTop: spacing.lg,
    gap: 6,
  },
  totalLabel: {
    flex: 1,
    fontSize: fontSize.md,
    fontWeight: "700",
    color: colors.text,
  },
  totalValue: {
    fontSize: fontSize.md,
    fontWeight: "700",
    color: colors.text,
    ...numeric,
  },
  footer: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  save: {
    flex: 1,
  },
}));
