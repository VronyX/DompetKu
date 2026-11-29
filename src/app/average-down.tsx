import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";

import { useFormStyles } from "@/components/formStyles";
import { AmountField, Button, Card, Screen, TextField } from "@/components/ui";
import { getSetting, setSetting } from "@/db/settings";
import {
  AJAIB_FEES,
  breakEvenPrice,
  formatAvgPrice,
  lotsNeededForTarget,
  SHARES_PER_LOT,
  simulateBuy,
  type FeeSettings,
  type Position,
} from "@/lib/averageDown";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles } from "@/theme";

// "12" -> 12, selain bilangan bulat > 0 -> null.
function parseLots(text: string): number | null {
  const lots = Number(text);
  return text.trim() !== "" && Number.isInteger(lots) && lots > 0 ? lots : null;
}

// Setting fee disimpan sebagai teks "0.15". Belum diisi / rusak -> pakai default Ajaib.
function parseFee(text: string | null, fallback: number): number {
  if (text === null) return fallback;
  const value = Number(text.replace(",", "."));
  return Number.isFinite(value) && value >= 0 && value <= 5 ? value : fallback;
}

// Halaman "Kalkulator Average Down" (fungsi dari Tahap 4b).
// Murni alat hitung: posisi diisi manual setiap kali dipakai (lihat dari aplikasi broker),
// TIDAK disimpan. Yang disimpan hanya fee broker, karena jarang berubah.
export default function AverageDown() {
  const formStyles = useFormStyles();
  const styles = useStyles();
  const db = useSQLiteContext();
  const [fees, setFees] = useState<FeeSettings>(AJAIB_FEES);

  // Posisi sekarang
  const [lotsText, setLotsText] = useState("");
  const [avgPrice, setAvgPrice] = useState<number | null>(null);

  // Rencana beli
  const [buyPrice, setBuyPrice] = useState<number | null>(null);
  const [buyLotsText, setBuyLotsText] = useState("");
  const [targetAvg, setTargetAvg] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([
      getSetting(db, "stock_buy_fee_percent"),
      getSetting(db, "stock_sell_fee_percent"),
    ]).then(([buyText, sellText]) =>
      setFees({
        buyFeePercent: parseFee(buyText, AJAIB_FEES.buyFeePercent),
        sellFeePercent: parseFee(sellText, AJAIB_FEES.sellFeePercent),
      }),
    );
  }, [db]);

  const lots = parseLots(lotsText);
  const position: Position | null =
    lots !== null && avgPrice !== null && avgPrice > 0 ? { lots, avgPrice } : null;

  const buyLots = parseLots(buyLotsText);
  const hasBuyPrice = buyPrice !== null && buyPrice > 0;
  const simulated =
    position !== null && hasBuyPrice && buyLots !== null
      ? simulateBuy(position, buyPrice, buyLots)
      : null;
  const needed =
    position !== null && hasBuyPrice && targetAvg !== null && targetAvg > 0
      ? lotsNeededForTarget(position, buyPrice, targetAvg)
      : undefined; // undefined = belum diisi; null = mustahil (lihat averageDown.ts)

  // Nilai beli tanpa fee = lot × 100 × harga.
  function buyCost(buyLotsCount: number): number {
    return buyLotsCount * SHARES_PER_LOT * (buyPrice ?? 0);
  }

  return (
    <Screen>
      <Text style={formStyles.hint}>
        Enter your position from your broker app. Nothing on this page is saved.
      </Text>

      {/* --- Posisi sekarang --- */}
      <Text style={styles.sectionTitle}>Current position</Text>
      <View style={styles.inlineRow}>
        <TextField
          style={styles.flex}
          label="Lots"
          value={lotsText}
          onChangeText={setLotsText}
          placeholder="0"
          keyboardType="number-pad"
        />
        <AmountField
          style={styles.flex}
          label="Average price"
          value={avgPrice}
          onChange={setAvgPrice}
        />
      </View>

      {position !== null && (
        <Card style={styles.card}>
          <Text style={styles.rowText}>
            Modal {formatRupiah(Math.round(position.lots * SHARES_PER_LOT * position.avgPrice))}
          </Text>
          <BreakEvenText position={position} fees={fees} />
        </Card>
      )}

      {/* --- Simulasi --- */}
      <Text style={styles.sectionTitle}>Simulate buying more</Text>
      <AmountField label="Buy price" value={buyPrice} onChange={setBuyPrice} />

      <View style={styles.inlineRow}>
        <TextField
          style={styles.flex}
          label="Lots to buy"
          value={buyLotsText}
          onChangeText={setBuyLotsText}
          placeholder="0"
          keyboardType="number-pad"
        />
        <AmountField
          style={styles.flex}
          label="or target average"
          value={targetAvg}
          onChange={setTargetAvg}
        />
      </View>

      {position === null && (hasBuyPrice || buyLots !== null) && (
        <Text style={formStyles.hint}>Fill in your current position first (lots & average price).</Text>
      )}

      {simulated !== null && buyLots !== null && (
        <Card style={styles.card}>
          <Text style={styles.rowText}>
            New average {formatAvgPrice(simulated.avgPrice)} ({simulated.lots} lots)
          </Text>
          <Text style={styles.muted}>
            Extra money {formatRupiah(buyCost(buyLots))} (fees not included)
          </Text>
          <BreakEvenText position={simulated} fees={fees} />
        </Card>
      )}
      {needed !== undefined && (
        <Card style={styles.card}>
          <Text style={styles.rowText}>
            {needed === null
              ? "Not possible: the buy price must be below the target average."
              : needed === 0
                ? "Your current average is already below the target."
                : `Buy ${needed} lots (${formatRupiah(buyCost(needed))}).`}
          </Text>
        </Card>
      )}

      {/* key: form fee dibuat ulang setelah fee selesai dimuat dari database,
          supaya isi awalnya bukan default Ajaib. */}
      <FeeSettingsSection
        key={`${fees.buyFeePercent}-${fees.sellFeePercent}`}
        fees={fees}
        onSave={async (newFees) => {
          await setSetting(db, "stock_buy_fee_percent", newFees.buyFeePercent.toString());
          await setSetting(db, "stock_sell_fee_percent", newFees.sellFeePercent.toString());
          setFees(newFees);
        }}
      />
    </Screen>
  );
}

// "Harga jual minimal supaya tidak rugi" (BEP) setelah fee beli & jual.
function BreakEvenText({ position, fees }: { position: Position; fees: FeeSettings }) {
  const styles = useStyles();
  const bep = breakEvenPrice(position, fees);
  return (
    <Text style={styles.muted}>
      Break-even after fees: {formatAvgPrice(bep.orderPrice)} (place your sell order at this price or higher)
    </Text>
  );
}

// Pengaturan fee broker (persen). Disimpan di tabel settings.
function FeeSettingsSection({
  fees,
  onSave,
}: {
  fees: FeeSettings;
  onSave: (fees: FeeSettings) => Promise<void>;
}) {
  const formStyles = useFormStyles();
  const styles = useStyles();
  // Persen boleh desimal ("0.15"), jadi disimpan sebagai teks selama diketik.
  const [buyText, setBuyText] = useState(fees.buyFeePercent.toString());
  const [sellText, setSellText] = useState(fees.sellFeePercent.toString());

  async function save() {
    // Koma juga diterima ("0,15"), karena keyboard Indonesia sering memakai koma.
    const buy = Number(buyText.replace(",", "."));
    const sell = Number(sellText.replace(",", "."));
    const isValid = (value: number) => Number.isFinite(value) && value >= 0 && value <= 5;
    if (buyText.trim() === "" || sellText.trim() === "" || !isValid(buy) || !isValid(sell)) {
      Alert.alert("Invalid fee", "Enter a percentage between 0 and 5, e.g. 0.15.");
      return;
    }
    await onSave({ buyFeePercent: buy, sellFeePercent: sell });
    Alert.alert("Saved", "Broker fees updated.");
  }

  return (
    <View>
      <Text style={styles.sectionTitle}>Broker fees</Text>
      <View style={styles.inlineRow}>
        <TextField
          style={styles.flex}
          label="Buy fee (%)"
          value={buyText}
          onChangeText={setBuyText}
          keyboardType="decimal-pad"
        />
        <TextField
          style={styles.flex}
          label="Sell fee (%)"
          value={sellText}
          onChangeText={setSellText}
          keyboardType="decimal-pad"
        />
      </View>
      <Text style={formStyles.hint}>Ajaib defaults: buy 0.15%, sell 0.25% (tax included).</Text>
      <Button title="Save fees" onPress={save} style={styles.saveButton} />
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  sectionTitle: {
    marginTop: 24,
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  inlineRow: {
    flexDirection: "row",
    gap: 12,
  },
  flex: {
    flex: 1, // dua kolom sama lebar
  },
  card: {
    marginTop: 12,
    gap: 4,
  },
  saveButton: {
    marginTop: 32,
  },
  rowText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  muted: {
    fontSize: 13,
    color: colors.textMuted,
  },
}));
