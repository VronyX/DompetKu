import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, TextInput, View } from "react-native";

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
import { getAiConfig, type AiConfig } from "@/lib/aiSettings";
import { formatRupiah } from "@/lib/formatRupiah";
import { receiptMismatch, type ReceiptParseResult } from "@/lib/receiptParser";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import { scanReceipt, type ScanReader, type ScanSource } from "@/lib/scanReceipt";
import { makeStyles, numeric, useTheme, withAlpha } from "@/theme";

const MAX_NAME_LENGTH = 60;

// Langkah 1 dari 4: daftar item + pajak/service/diskon. Diisi dari foto struk (Tahap 13C)
// atau diketik manual.
export default function SplitItems() {
  const formStyles = useFormStyles();
  const inputStyles = useInputStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const { items, setItems, charges, setCharges, setPortions } = useSplitScan();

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

  // Tahap 13C: hasil scan terakhir (angka di struk) untuk dicocokkan dengan item di layar.
  const [receipt, setReceipt] = useState<ReceiptParseResult | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  // Tahap 13D: siapa yang membaca struk terakhir + pesan kalau AI gagal dan pindah ke HP.
  const [reader, setReader] = useState<ScanReader | null>(null);
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  // Pengaturan AI (API key Groq) dibaca ulang setiap halaman ini terlihat, jadi setelah key diisi
  // di Settings lalu kembali ke sini, scan langsung memakai AI. undefined = belum dimuat.
  const db = useSQLiteContext();
  const [ai, setAi] = useState<AiConfig | null | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      getAiConfig(db).then(setAi);
    }, [db]),
  );

  const mismatch =
    receipt === null
      ? null
      : receiptMismatch(
          { subtotal: receipt.receiptSubtotal, total: receipt.receiptTotal },
          subtotal,
          charges.discount,
          bill.total,
        );

  async function scan(source: ScanSource) {
    setIsScanning(true);
    setScanError(null);
    const outcome = await scanReceipt(source, ai ?? null);
    setIsScanning(false);
    if (outcome.kind === "canceled") return;
    if (outcome.kind === "error") {
      setScanError(outcome.message);
      return;
    }
    const result = outcome.result;
    setReader(outcome.reader);
    setScanNotice(outcome.notice);
    if (result.items.length === 0) {
      setScanError("Couldn't find any items on this receipt. Try another photo, or add them below.");
      return;
    }
    // Item hasil scan menggantikan daftar sekarang. Kalau sudah ada isinya, tanya dulu.
    const hasContent = items.some((item) => item.name.trim() !== "" || item.price > 0);
    if (!hasContent) {
      applyScan(result);
      return;
    }
    Alert.alert("Replace the items?", "The items you entered will be replaced by the scanned ones.", [
      { text: "Cancel", style: "cancel" },
      { text: "Replace", onPress: () => applyScan(result) },
    ]);
  }

  function applyScan(result: ReceiptParseResult) {
    setItems(result.items);
    setPortions({}); // pembagian lama tidak berlaku untuk item baru
    setCharges({
      taxPercent: result.suggestedTaxPercent,
      servicePercent: result.suggestedServicePercent,
      // Kalau struk tidak jelas, pakai kebiasaan umum restoran: pajak setelah service.
      taxOnService: result.taxOnService || result.serviceAmount === null,
      discount: result.discount,
    });
    setTaxText(formatPercentInput(result.suggestedTaxPercent));
    setServiceText(formatPercentInput(result.suggestedServicePercent));
    setReceipt(result);
  }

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
      {/* --- Scan struk (Tahap 13C) --- */}
      <Card style={styles.scanCard}>
        <Text style={styles.scanTitle}>Scan a receipt</Text>
        <Text style={styles.scanHint}>
          {!ai
            ? "Read on this phone. Add a free Groq API key in Settings to read receipts with AI (better for messy or handwritten ones)."
            : "Read with AI (Groq). Crop the photo to the items and totals for the best result."}
        </Text>
        {isScanning ? (
          <View style={styles.scanning}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.scanHint}>Reading receipt…</Text>
          </View>
        ) : (
          <View style={styles.scanButtons}>
            <Button title="Take photo" onPress={() => scan("camera")} style={styles.flex} />
            <Button title="Gallery" variant="secondary" onPress={() => scan("gallery")} style={styles.flex} />
          </View>
        )}
        {scanError !== null && <Text style={formStyles.errorText}>{scanError}</Text>}
        {ai === null && (
          <Pressable onPress={() => router.push("/settings")} hitSlop={8} style={styles.settingsLink}>
            <Text style={formStyles.link}>Open Settings</Text>
          </Pressable>
        )}
      </Card>

      {scanNotice !== null && <Text style={[styles.banner, styles.bannerWarning]}>{scanNotice}</Text>}

      {receipt?.taxIncluded && (
        <Text style={[styles.banner, styles.bannerInfo]}>
          Prices on this receipt already include tax, so no tax is added.
        </Text>
      )}
      {mismatch !== null && <Text style={[styles.banner, styles.bannerWarning]}>{mismatch}</Text>}

      <Text style={formStyles.hint}>
        {receipt === null
          ? "Or list what was on the bill yourself. Next you'll pick who had what."
          : `${reader === "ai" ? "Read by AI." : "Read on this phone."} Check the items below and fix anything misread.`}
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

const useStyles = makeStyles(({ colors, spacing, fontSize, radius }) => ({
  flex: {
    flex: 1,
  },
  scanCard: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  scanTitle: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
  },
  scanHint: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  scanButtons: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  settingsLink: {
    alignSelf: "flex-start",
  },
  scanning: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 48,
  },
  banner: {
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.sm,
    fontSize: fontSize.xs,
    overflow: "hidden",
  },
  bannerInfo: {
    backgroundColor: colors.successSoft,
    color: colors.successStrong,
  },
  bannerWarning: {
    backgroundColor: withAlpha(colors.warning, 0.15),
    color: colors.text,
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
