import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { useFormStyles } from "@/components/formStyles";
import {
  AmountField,
  Button,
  Card,
  Screen,
  TextField,
  ToggleField,
  useInputStyles,
} from "@/components/ui";
import { useSplitScan } from "@/context/SplitScanContext";
import {
  computeCharges,
  formatPercentInput,
  itemTotal,
  parsePercentInput,
  type BillItem,
} from "@/lib/billSplit";
import { formatRupiah } from "@/lib/formatRupiah";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import { makeStyles, numeric, useTheme } from "@/theme";

const MAX_NAME_LENGTH = 40;

// Langkah 1 dari 4: daftar item + pajak/service/diskon.
// Tahap 13C nanti mengisi daftar ini dari foto struk; sekarang diisi manual.
export default function SplitItems() {
  const formStyles = useFormStyles();
  const inputStyles = useInputStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const { items, setItems, charges, setCharges } = useSplitScan();

  // Persen disimpan sebagai TEKS selama diketik, supaya "7," (belum selesai) tidak hilang.
  // Baru diubah jadi angka saat dihitung / saat lanjut ke langkah berikutnya.
  const [taxText, setTaxText] = useState(formatPercentInput(charges.taxPercent));
  const [serviceText, setServiceText] = useState(formatPercentInput(charges.servicePercent));
  const [error, setError] = useState<string | null>(null);

  const taxPercent = parsePercentInput(taxText);
  const servicePercent = parsePercentInput(serviceText);
  const subtotal = items.reduce((sum, item) => sum + itemTotal(item), 0);
  const bill = computeCharges(subtotal, subtotal, {
    ...charges,
    taxPercent: taxPercent ?? 0,
    servicePercent: servicePercent ?? 0,
  });

  function updateItem(id: number, changes: Partial<BillItem>) {
    setItems(items.map((item) => (item.id === id ? { ...item, ...changes } : item)));
    setError(null);
  }

  function addItem() {
    const nextId = items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    setItems([...items, { id: nextId, name: "", qty: 1, price: 0 }]);
  }

  function removeItem(id: number) {
    setItems(items.filter((item) => item.id !== id));
  }

  function validate(): string | null {
    if (items.length === 0) return "Add at least one item.";
    if (items.some((item) => item.name.trim() === "")) return "Enter a name for each item.";
    if (items.some((item) => item.qty < 1)) return "Quantity must be at least 1.";
    if (items.some((item) => item.price <= 0)) return "Enter a price for each item.";
    if (taxPercent === null || servicePercent === null) return "Tax and service must be a percentage (0–100).";
    if (charges.discount > subtotal) return "The discount is more than the subtotal.";
    return null;
  }

  function goNext() {
    const message = validate();
    setError(message);
    if (message !== null) return;
    setItems(items.map((item) => ({ ...item, name: item.name.trim() })));
    setCharges({ ...charges, taxPercent: taxPercent ?? 0, servicePercent: servicePercent ?? 0 });
    router.push("/split-scan/people");
  }

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <View style={styles.footerTotal}>
            <Text style={styles.footerLabel}>Bill total</Text>
            <Text style={styles.footerValue}>{formatRupiah(Math.round(bill.total))}</Text>
          </View>
          <Button title="Next" onPress={goNext} style={styles.footerButton} />
        </View>
      }
    >
      <Text style={formStyles.hint}>
        List what was on the bill. Next you&apos;ll pick who had what.
      </Text>

      {/* --- Item --- */}
      <View style={styles.headerRow}>
        <Text style={[formStyles.label, styles.flex]}>Item</Text>
        <Text style={[formStyles.label, styles.qtyHeader]}>Qty</Text>
        <Text style={[formStyles.label, styles.priceHeader]}>Price each</Text>
        <View style={styles.removeSpace} />
      </View>
      <View style={styles.list}>
        {items.map((item) => (
          <View key={item.id}>
            <View style={styles.itemRow}>
              <TextInput
                style={[inputStyles.input, styles.flex]}
                value={item.name}
                onChangeText={(text) => updateItem(item.id, { name: text })}
                placeholder="Item name"
                placeholderTextColor={colors.textSubtle}
                maxLength={MAX_NAME_LENGTH}
              />
              <TextInput
                style={[inputStyles.input, styles.qtyInput]}
                value={item.qty > 0 ? String(item.qty) : ""}
                onChangeText={(text) => updateItem(item.id, { qty: Number(text.replace(/\D/g, "")) || 0 })}
                placeholder="1"
                placeholderTextColor={colors.textSubtle}
                keyboardType="number-pad"
                maxLength={3}
              />
              <TextInput
                style={[inputStyles.input, styles.priceInput]}
                value={formatRupiahInput(item.price > 0 ? item.price : null)}
                onChangeText={(text) => updateItem(item.id, { price: parseRupiahInput(text) ?? 0 })}
                placeholder="Rp 0"
                placeholderTextColor={colors.textSubtle}
                keyboardType="number-pad"
              />
              <Pressable onPress={() => removeItem(item.id)} hitSlop={8} accessibilityLabel="Remove item">
                <Text style={styles.remove}>✕</Text>
              </Pressable>
            </View>
            {/* Total baris hanya ditampilkan kalau qty > 1 (kalau 1, sama dengan harga). */}
            {item.qty > 1 && item.price > 0 && (
              <Text style={styles.lineTotal}>= {formatRupiah(itemTotal(item))}</Text>
            )}
          </View>
        ))}
      </View>
      <Pressable onPress={addItem} style={styles.addItem} hitSlop={8}>
        <Text style={formStyles.link}>+ Add item</Text>
      </Pressable>

      {/* --- Biaya tambahan --- */}
      <Text style={formStyles.sectionTitle}>Discount, service & tax</Text>
      <AmountField
        label="Discount (whole bill)"
        value={charges.discount > 0 ? charges.discount : null}
        onChange={(value) => {
          setCharges({ ...charges, discount: value ?? 0 });
          setError(null);
        }}
      />
      <View style={styles.percentRow}>
        <TextField
          label="Service (%)"
          value={serviceText}
          onChangeText={(text) => {
            setServiceText(text);
            setError(null);
          }}
          placeholder="0"
          keyboardType="decimal-pad"
          maxLength={6}
          style={styles.flex}
        />
        <TextField
          label="Tax (%)"
          value={taxText}
          onChangeText={(text) => {
            setTaxText(text);
            setError(null);
          }}
          placeholder="0"
          keyboardType="decimal-pad"
          maxLength={6}
          style={styles.flex}
        />
      </View>
      {(taxPercent ?? 0) > 0 && (servicePercent ?? 0) > 0 && (
        <ToggleField
          label="Tax includes service"
          hint="Tax is counted on subtotal + service, as most restaurants do."
          value={charges.taxOnService}
          onChange={(value) => setCharges({ ...charges, taxOnService: value })}
        />
      )}

      {/* --- Ringkasan --- */}
      <Card style={styles.summary}>
        <SummaryRow label="Subtotal" amount={bill.subtotal} />
        {bill.discount > 0 && <SummaryRow label="Discount" amount={-bill.discount} />}
        {bill.service > 0 && <SummaryRow label="Service" amount={bill.service} />}
        {bill.tax > 0 && <SummaryRow label="Tax" amount={bill.tax} />}
      </Card>

      {error !== null && <Text style={formStyles.errorText}>{error}</Text>}
    </Screen>
  );
}

function SummaryRow({ label, amount }: { label: string; amount: number }) {
  const styles = useStyles();
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{formatRupiah(Math.round(amount))}</Text>
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  flex: {
    flex: 1,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
  },
  qtyHeader: {
    width: 52,
  },
  priceHeader: {
    width: 104,
  },
  removeSpace: {
    width: 22,
  },
  list: {
    gap: spacing.sm,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  qtyInput: {
    width: 52,
    textAlign: "center",
  },
  priceInput: {
    width: 104,
  },
  remove: {
    width: 22,
    textAlign: "center",
    fontSize: 18,
    color: colors.textSubtle,
  },
  lineTotal: {
    marginTop: 2,
    marginRight: 30,
    textAlign: "right",
    fontSize: fontSize.xs,
    color: colors.textMuted,
    ...numeric,
  },
  addItem: {
    marginTop: spacing.md,
    alignSelf: "flex-start",
  },
  percentRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  summary: {
    marginTop: spacing.xl,
    gap: 6,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summaryLabel: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  summaryValue: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    ...numeric,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  footerTotal: {
    flex: 1,
  },
  footerLabel: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  footerValue: {
    fontSize: fontSize.xl,
    fontWeight: "700",
    color: colors.text,
    ...numeric,
  },
  footerButton: {
    minWidth: 140,
  },
}));
