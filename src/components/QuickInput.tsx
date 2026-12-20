import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";

import { useCategories } from "@/context/CategoriesContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { insufficientBalanceError } from "@/lib/balanceCheck";
import { toDbDateTime } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { parseQuickInput } from "@/lib/quickInput";
import { makeStyles, useTheme } from "@/theme";

// Kotak "input cepat" di beranda: ketik "kopi 25rb bca", tekan Enter -> langsung tersimpan.
// Kalau nominal atau dompet belum jelas, form lengkap dibuka dengan isian yang sudah terbaca.
export function QuickInput() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { wallets } = useWallets();
  const { categories, suggestCategory } = useCategories();
  const { addTransaction } = useTransactions();

  const [text, setText] = useState("");
  const [previewCategoryId, setPreviewCategoryId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  // UI2-4: garis aksen saat sedang mengetik (sama seperti TextField).
  const [isFocused, setIsFocused] = useState(false);

  const activeWallets = wallets.filter((wallet) => !wallet.isArchived);

  // Hasil parsing dihitung ulang setiap render dari `text` (derived value, bukan state),
  // jadi selalu sinkron dengan apa yang diketik.
  const parsed = parseQuickInput(text, activeWallets);
  // Dompet tidak disebut + dompet aktif cuma satu -> pakai dompet itu (sama seperti di form).
  const walletId = parsed.walletId ?? (activeWallets.length === 1 ? activeWallets[0].id : null);
  const wallet = activeWallets.find((item) => item.id === walletId);
  const walletName = wallet?.name;
  const categoryName = categories.find((category) => category.id === previewCategoryId)?.name;
  const isComplete = parsed.amount !== null && walletId !== null;

  // Pratinjau kategori. Polanya sama dengan di TransactionForm (async + cancelled).
  useEffect(() => {
    let cancelled = false;
    suggestCategory(parsed.note, parsed.type).then((suggested) => {
      if (!cancelled) setPreviewCategoryId(suggested);
    });
    return () => {
      cancelled = true;
    };
  }, [parsed.note, parsed.type, suggestCategory]);

  async function handleSubmit() {
    if (text.trim() === "" || isSaving) return;

    // Ditulis dengan pengecekan null langsung (bukan `!isComplete`) supaya TypeScript tahu
    // di bawahnya amount & walletId pasti bukan null (type narrowing).
    if (parsed.amount === null || walletId === null) {
      // Belum lengkap: buka form lengkap. Params harus string.
      router.push({
        pathname: "/add-transaction",
        params: {
          type: parsed.type,
          amount: parsed.amount?.toString() ?? "",
          walletId: walletId?.toString() ?? "",
          note: parsed.note ?? "",
        },
      });
      setText("");
      return;
    }

    // Bank / e-wallet / cash tidak boleh minus. Teks tidak dihapus, supaya tinggal diperbaiki.
    if (wallet && parsed.type === "expense") {
      const balanceError = insufficientBalanceError(wallet, parsed.amount);
      if (balanceError) {
        Alert.alert("Not enough balance", balanceError);
        return;
      }
    }

    setIsSaving(true);
    try {
      await addTransaction({
        walletId,
        toWalletId: null, // input cepat hanya pengeluaran/pemasukan
        type: parsed.type,
        amount: parsed.amount,
        note: parsed.note,
        // Ditebak ulang saat menyimpan (bukan memakai pratinjau), supaya pasti hasil terbaru.
        categoryId: await suggestCategory(parsed.note, parsed.type),
        occurredAt: toDbDateTime(new Date()),
        // Dompet yang di-exclude -> transaksinya juga tidak masuk laporan (sama dengan form).
        excludeFromReport: wallet?.excludeFromTotal ?? false,
      });
      setText("");
    } catch (error) {
      console.error(error);
      Alert.alert("Couldn't save", "The transaction couldn't be saved. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  // Teks pratinjau, mis. "Expense · Rp25.000 · BCA · Food & Drink"
  const previewParts = [
    parsed.type === "income" ? "Income" : "Expense",
    parsed.amount !== null ? formatRupiah(parsed.amount) : "amount?",
    walletName ?? "wallet?",
  ];
  if (categoryName) previewParts.push(categoryName);

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <TextInput
          style={[styles.input, isFocused && styles.inputFocused]}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          cursorColor={colors.primary}
          selectionColor={colors.primaryTint}
          value={text}
          onChangeText={setText}
          placeholder="kopi 25rb bca  ·  +gaji 8jt bca"
          placeholderTextColor={colors.textSubtle}
          // Tombol Enter di keyboard jadi "kirim"; menekannya memanggil onSubmitEditing.
          returnKeyType="send"
          onSubmitEditing={handleSubmit}
          // Keyboard tetap terbuka setelah kirim, supaya bisa langsung catat transaksi berikutnya.
          submitBehavior="submit"
          autoCapitalize="none"
          editable={!isSaving}
        />
        <Pressable
          android_ripple={{ color: colors.primaryTint }}
          style={({ pressed }) => [styles.button, (pressed || isSaving) && styles.pressed]}
          onPress={handleSubmit}
          disabled={isSaving}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>{isComplete || text === "" ? "Add" : "Details"}</Text>
        </Pressable>
      </View>

      {text.trim() !== "" && (
        <Text style={styles.preview} numberOfLines={2}>
          {previewParts.join(" · ")}
          {parsed.note ? ` · "${parsed.note}"` : ""}
          {!isComplete && "\nIncomplete: tap Details to finish it in the form."}
        </Text>
      )}
    </View>
  );
}

// UI2-4: input bergaya "filled" (tanpa garis) + tombol tonal (latar aksen transparan).
// Tombol berwarna penuh disimpan untuk "+" di tab bar, jadi di sini cukup yang kalem.
const useStyles = makeStyles(({ colors, spacing, radius, fontSize, touch }) => ({
  container: {
    marginBottom: spacing.xl,
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: touch,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: "transparent",
    backgroundColor: colors.surface,
    fontSize: fontSize.md,
    color: colors.text,
  },
  inputFocused: {
    borderColor: colors.primary,
  },
  button: {
    minHeight: touch,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryTint,
    overflow: "hidden",
  },
  pressed: {
    opacity: 0.8,
  },
  buttonText: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.primary,
  },
  preview: {
    marginTop: spacing.sm,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
}));
