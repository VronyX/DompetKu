import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";

import { CategoryGrid } from "@/components/CategoryGrid";
import { DateField } from "@/components/DateField";
import {
  AmountField,
  Button,
  Field,
  FormActions,
  Screen,
  Segment,
  TextField,
} from "@/components/ui";
import { WalletPicker } from "@/components/WalletPicker";
import { useCategories } from "@/context/CategoriesContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import type { TransactionInput } from "@/db/transactions";
import { fromDbDateTime, toDbDateTime } from "@/lib/dates";
import { lastUsedWalletId } from "@/lib/lastUsedWallet";
import { makeStyles, useTheme } from "@/theme";
import type { TransactionType } from "@/types/transaction";

// Jenis yang bisa dipilih di form. Hutang (debt_out/debt_in) TIDAK dipilih di sini, tetapi lewat
// halaman Hutang & Piutang / Split Bill (Tahap 9), karena harus terhubung ke catatan hutang.
// Warna segment saat terpilih diambil dari tema (colors.expense / income / transfer),
// jadi value di sini sengaja sama dengan nama warnanya.
const typeOptions: { value: "expense" | "income" | "transfer"; label: string }[] = [
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
  { value: "transfer", label: "Transfer" },
];

const MAX_NOTE_LENGTH = 100;

type FormErrors = {
  amount?: string;
  wallet?: string;
  toWallet?: string;
};

type TransactionFormProps = {
  // Kosong = mode "Tambah"; terisi = mode "Ubah".
  initialValue?: TransactionInput;
  // Isian awal untuk mode "Tambah", mis. dari input cepat yang belum lengkap.
  // Beda dengan initialValue: form tetap dianggap "Tambah" (kategori tetap ditebak otomatis).
  prefill?: Partial<TransactionInput>;
  onSubmit: (input: TransactionInput) => Promise<void>;
  footer?: React.ReactNode;
};

export function TransactionForm({ initialValue, prefill, onSubmit, footer }: TransactionFormProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { wallets } = useWallets();
  const { categories, suggestCategory } = useCategories();
  const { transactions } = useTransactions();
  // Nilai awal: data transaksi (mode Ubah), atau isian dari input cepat, atau kosong.
  const start: Partial<TransactionInput> = initialValue ?? prefill ?? {};

  // Pilihan dompet = dompet aktif. Saat mengubah transaksi lama yang dompetnya sudah diarsipkan,
  // dompet itu tetap ditampilkan supaya pilihannya tidak "hilang".
  const walletOptions = wallets.filter(
    (wallet) =>
      !wallet.isArchived ||
      wallet.id === initialValue?.walletId ||
      wallet.id === initialValue?.toWalletId,
  );

  const [type, setType] = useState<TransactionType>(start.type ?? "expense");
  const [amount, setAmount] = useState<number | null>(start.amount ?? null);
  // Dompet awal (UI-4c), urutan prioritas:
  //   1. dari isian (mode Ubah / input cepat yang menyebut dompet)
  //   2. dompet dari transaksi yang terakhir dicatat (lihat lastUsedWalletId)
  //   3. kalau dompet aktif cuma satu, langsung dia
  // Fungsi di dalam useState(() => ...) = "lazy initial state": hanya dijalankan SEKALI saat form
  // dibuka, bukan setiap render (mencari di semua transaksi tidak perlu diulang-ulang).
  const [walletId, setWalletId] = useState<number | null>(() => {
    if (start.walletId !== undefined) return start.walletId;
    const lastUsed = lastUsedWalletId(
      transactions,
      walletOptions.map((wallet) => wallet.id),
    );
    // Kecuali kalau sama dengan dompet tujuan (mis. tombol "Bayar tagihan" kartu kredit
    // mengisi tujuan = kartu kredit; asal tidak boleh sama dengan tujuan).
    if (lastUsed !== null && lastUsed !== start.toWalletId) return lastUsed;
    return walletOptions.length === 1 ? walletOptions[0].id : null;
  });
  // Dompet tujuan, hanya dipakai kalau jenisnya transfer.
  const [toWalletId, setToWalletId] = useState<number | null>(start.toWalletId ?? null);
  // Disimpan sebagai Date di state; baru diubah ke teks database saat menyimpan.
  const [occurredAt, setOccurredAt] = useState<Date>(
    initialValue ? fromDbDateTime(initialValue.occurredAt) : new Date(),
  );
  const [note, setNote] = useState(start.note ?? "");
  const [categoryId, setCategoryId] = useState<number | null>(start.categoryId ?? null);
  // true = user sudah memilih kategori sendiri -> tebakan otomatis berhenti menimpa.
  // Mode Ubah dianggap "sudah dipilih", supaya kategori transaksi lama tidak berubah diam-diam.
  const [isCategoryManual, setIsCategoryManual] = useState(initialValue !== undefined);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const isTransfer = type === "transfer";
  // Transaksi hutang (Tahap 9) hanya bisa DIUBAH di sini (nominal, dompet, tanggal, catatan).
  // Jenisnya dikunci: kalau debt_out diubah jadi expense, hitungan sisa hutang jadi kacau.
  const isDebt = type === "debt_out" || type === "debt_in";
  // Pilihan "Ke" = semua pilihan dompet kecuali dompet asal (tidak bisa transfer ke diri sendiri).
  const toWalletOptions = walletOptions.filter((wallet) => wallet.id !== walletId);

  // Kategori yang bisa dipilih: yang aktif dan jenisnya sama. Kategori yang sedang terpilih
  // tetap ditampilkan walau sudah diarsipkan (sama seperti pilihan dompet di atas).
  const categoryOptions = categories.filter(
    (category) =>
      category.type === type && (!category.isArchived || category.id === categoryId),
  );

  // Tebak kategori setiap kali catatan atau jenis berubah (selama user belum memilih sendiri).
  // suggestCategory bersifat async (query database), jadi ada "cancelled": kalau user mengetik
  // lagi sebelum hasil lama datang, hasil lama dibuang supaya tidak menimpa hasil yang lebih baru.
  // (Mirip CancellationToken di C#.)
  useEffect(() => {
    if (isCategoryManual) return;
    // Kategori hanya untuk pengeluaran/pemasukan. Transfer & hutang tidak berkategori.
    if (type !== "expense" && type !== "income") return;
    let cancelled = false;
    suggestCategory(note, type).then((suggested) => {
      if (!cancelled) setCategoryId(suggested);
    });
    return () => {
      cancelled = true;
    };
  }, [note, type, isCategoryManual, suggestCategory]);

  function handleTypeChange(newType: TransactionType) {
    if (newType === type) return;
    setType(newType);
    // Kategori pengeluaran tidak berlaku untuk pemasukan (dan sebaliknya): kosongkan,
    // lalu biarkan tebakan otomatis jalan lagi.
    setCategoryId(null);
    setIsCategoryManual(false);
  }

  function validate(): FormErrors {
    const result: FormErrors = {};
    if (amount === null || amount <= 0) {
      result.amount = "Nominal wajib diisi dan lebih dari 0.";
    }
    if (walletId === null) {
      result.wallet = isTransfer ? "Pilih dompet asal." : "Pilih dompet.";
    }
    if (isTransfer && (toWalletId === null || toWalletId === walletId)) {
      result.toWallet = "Pilih dompet tujuan.";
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
      await onSubmit({
        walletId,
        // Aturan database: hanya transfer yang boleh punya dompet tujuan.
        toWalletId: isTransfer ? toWalletId : null,
        type,
        amount,
        // Catatan kosong disimpan sebagai NULL (bukan string kosong) supaya "tidak ada" jelas.
        note: trimmedNote === "" ? null : trimmedNote,
        // Transfer & hutang tidak berkategori (dan tidak ikut laporan pengeluaran/pemasukan).
        categoryId: isTransfer || isDebt ? null : categoryId,
        occurredAt: toDbDateTime(occurredAt),
      });
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert("Gagal menyimpan", "Transaksi tidak bisa disimpan. Coba lagi.");
      setIsSaving(false);
    }
  }

  // Belum ada dompet sama sekali -> transaksi tidak bisa dicatat.
  if (walletOptions.length === 0) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={styles.emptyText}>Belum ada dompet. Buat dompet dulu sebelum mencatat transaksi.</Text>
        <Button
          title="+ Tambah Dompet"
          onPress={() => router.replace("/add-wallet")}
          style={styles.emptyButton}
        />
      </View>
    );
  }

  return (
    <Screen>
      {/* --- Jenis: tombol berdampingan (segmented control). Transaksi hutang: dikunci. --- */}
      {isDebt ? (
        <Text style={styles.hint}>
          Transaksi ini bagian dari catatan hutang/piutang. Mengubah nominal atau menghapusnya akan
          mengubah sisa hutang. Jenisnya tidak bisa diubah.
        </Text>
      ) : (
        <Segment
          options={typeOptions.map((option) => ({ ...option, color: colors[option.value] }))}
          value={type}
          onChange={handleTypeChange}
        />
      )}

      {/* --- Nominal --- */}
      <AmountField
        label="Nominal"
        size="lg"
        value={amount}
        onChange={(value) => {
          setAmount(value);
          if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
        }}
        error={errors.amount}
        // Mode tambah: keyboard langsung muncul, karena nominal hampir selalu diisi pertama.
        autoFocus={!initialValue}
      />

      {/* --- Kategori: tepat di bawah nominal (UI-4c), tidak untuk transfer & hutang --- */}
      {!isTransfer && !isDebt && (
        <Field
          label="Kategori"
          hint={isCategoryManual ? "Dipilih manual." : "Ditebak otomatis dari catatan."}
        >
          <CategoryGrid
            categories={categoryOptions}
            value={categoryId}
            onChange={(id) => {
              setCategoryId(id);
              setIsCategoryManual(true);
            }}
          />
        </Field>
      )}

      {/* --- Dompet (asal) --- */}
      <Field label={isTransfer ? "Dari" : "Dompet"} error={errors.wallet}>
        <WalletPicker
          wallets={walletOptions}
          value={walletId}
          onChange={(id) => {
            setWalletId(id);
            // Asal = tujuan tidak boleh, jadi tujuan dikosongkan dan harus dipilih ulang.
            if (id === toWalletId) setToWalletId(null);
            if (errors.wallet) setErrors((prev) => ({ ...prev, wallet: undefined }));
          }}
        />
      </Field>

      {/* --- Dompet tujuan: hanya untuk transfer --- */}
      {isTransfer && (
        <Field
          label="Ke"
          error={errors.toWallet}
          hint="Bayar tagihan kartu kredit = transfer dari bank ke kartu kredit (bukan pengeluaran)."
        >
          {walletOptions.length < 2 ? (
            <Text style={styles.hint}>Transfer butuh minimal dua dompet.</Text>
          ) : (
            <WalletPicker
              wallets={toWalletOptions}
              value={toWalletId}
              onChange={(id) => {
                setToWalletId(id);
                if (errors.toWallet) setErrors((prev) => ({ ...prev, toWallet: undefined }));
              }}
            />
          )}
        </Field>
      )}

      {/* --- Catatan --- */}
      <TextField
        label="Catatan"
        hint="Boleh dikosongkan."
        value={note}
        onChangeText={setNote}
        placeholder={isTransfer ? "Contoh: isi saldo GoPay" : "Contoh: makan siang, gaji"}
        maxLength={MAX_NOTE_LENGTH}
      />

      {/* --- Tanggal: paling bawah, karena default "hari ini" jarang diubah --- */}
      <Field label="Tanggal">
        <DateField value={occurredAt} onChange={setOccurredAt} />
      </Field>

      <FormActions onSave={handleSave} isSaving={isSaving} />

      {footer}
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  empty: {
    padding: spacing.xl,
    justifyContent: "center",
  },
  emptyText: {
    textAlign: "center",
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
  emptyButton: {
    marginTop: spacing.xxl,
  },
  hint: {
    marginTop: spacing.xs,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
}));
