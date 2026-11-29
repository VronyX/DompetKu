import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { useCategories } from "@/context/CategoriesContext";
import { useWallets } from "@/context/WalletsContext";
import type { TransactionInput } from "@/db/transactions";
import { formatDate, fromDbDateTime, isSameDay, toDbDateTime, yesterday } from "@/lib/dates";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import type { TransactionType } from "@/types/transaction";

// Jenis yang bisa dipilih di form. Hutang (debt_out/debt_in) TIDAK dipilih di sini, tetapi lewat
// halaman Hutang & Piutang / Split Bill (Tahap 9), karena harus terhubung ke catatan hutang.
const typeOptions: { value: TransactionType; label: string }[] = [
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
  { value: "transfer", label: "Transfer" },
];

// Warna tombol segment yang sedang terpilih, per jenis.
const segmentColors: Partial<Record<TransactionType, string>> = {
  expense: "#DC2626", // merah
  income: "#16A34A", // hijau
  transfer: "#208AEF", // biru (netral: total uangmu tidak berubah)
};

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
  const { wallets } = useWallets();
  const { categories, suggestCategory } = useCategories();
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
  // Kalau dompet aktif cuma satu, langsung terpilih. Kalau lebih, user harus memilih sendiri
  // (supaya tidak salah catat ke dompet yang salah).
  const [walletId, setWalletId] = useState<number | null>(
    start.walletId ?? (walletOptions.length === 1 ? walletOptions[0].id : null),
  );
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

  // Chip tanggal mana yang aktif dihitung dari state (bukan state terpisah),
  // jadi tidak mungkin "tidak sinkron".
  const isToday = isSameDay(occurredAt, new Date());
  const isYesterday = isSameDay(occurredAt, yesterday());
  const isOtherDate = !isToday && !isYesterday;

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

  function openDatePicker() {
    // Membuka dialog kalender bawaan Android. Ini fungsi biasa (imperatif), bukan komponen:
    // dialognya muncul di atas layar, lalu memanggil onValueChange saat user menekan OK.
    DateTimePickerAndroid.open({
      value: occurredAt,
      mode: "date",
      maximumDate: new Date(), // tidak bisa memilih tanggal di masa depan
      onValueChange: (_event, date) => setOccurredAt(date),
    });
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
        <Pressable style={styles.button} onPress={() => router.replace("/add-wallet")}>
          <Text style={styles.buttonText}>+ Tambah Dompet</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* --- Jenis: tombol berdampingan (segmented control). Transaksi hutang: dikunci. --- */}
      {isDebt ? (
        <Text style={styles.hint}>
          Transaksi ini bagian dari catatan hutang/piutang. Mengubah nominal atau menghapusnya akan
          mengubah sisa hutang. Jenisnya tidak bisa diubah.
        </Text>
      ) : (
        <View style={styles.segment}>
          {typeOptions.map((option) => {
            const selected = option.value === type;
            return (
              <Pressable
                key={option.value}
                style={[
                  styles.segmentItem,
                  selected && { backgroundColor: segmentColors[option.value] },
                ]}
                onPress={() => handleTypeChange(option.value)}
              >
                <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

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
          // Mode tambah: keyboard langsung muncul, karena nominal hampir selalu diisi pertama.
          autoFocus={!initialValue}
        />
      </View>
      {errors.amount && <Text style={styles.errorText}>{errors.amount}</Text>}

      {/* --- Dompet (asal) --- */}
      <Text style={styles.label}>{isTransfer ? "Dari" : "Dompet"}</Text>
      <View style={styles.chipRow}>
        {walletOptions.map((wallet) => {
          const selected = wallet.id === walletId;
          return (
            <Pressable
              key={wallet.id}
              style={[styles.chip, selected && styles.chipSelected]}
              onPress={() => {
                setWalletId(wallet.id);
                // Asal = tujuan tidak boleh, jadi tujuan dikosongkan dan harus dipilih ulang.
                if (wallet.id === toWalletId) setToWalletId(null);
                if (errors.wallet) setErrors((prev) => ({ ...prev, wallet: undefined }));
              }}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {wallet.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {errors.wallet && <Text style={styles.errorText}>{errors.wallet}</Text>}

      {/* --- Dompet tujuan: hanya untuk transfer --- */}
      {isTransfer && (
        <>
          <Text style={styles.label}>Ke</Text>
          {walletOptions.length < 2 ? (
            <Text style={styles.hint}>Transfer butuh minimal dua dompet.</Text>
          ) : (
            <View style={styles.chipRow}>
              {toWalletOptions.map((wallet) => {
                const selected = wallet.id === toWalletId;
                return (
                  <Pressable
                    key={wallet.id}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => {
                      setToWalletId(wallet.id);
                      if (errors.toWallet) setErrors((prev) => ({ ...prev, toWallet: undefined }));
                    }}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {wallet.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {errors.toWallet && <Text style={styles.errorText}>{errors.toWallet}</Text>}
          <Text style={styles.hint}>
            Bayar tagihan kartu kredit = transfer dari bank ke kartu kredit (bukan pengeluaran).
          </Text>
        </>
      )}

      {/* --- Tanggal --- */}
      <Text style={styles.label}>Tanggal</Text>
      <View style={styles.chipRow}>
        <Pressable
          style={[styles.chip, isToday && styles.chipSelected]}
          onPress={() => setOccurredAt(new Date())}
        >
          <Text style={[styles.chipText, isToday && styles.chipTextSelected]}>Hari ini</Text>
        </Pressable>
        <Pressable
          style={[styles.chip, isYesterday && styles.chipSelected]}
          onPress={() => setOccurredAt(yesterday())}
        >
          <Text style={[styles.chipText, isYesterday && styles.chipTextSelected]}>Kemarin</Text>
        </Pressable>
        <Pressable style={[styles.chip, isOtherDate && styles.chipSelected]} onPress={openDatePicker}>
          <Text style={[styles.chipText, isOtherDate && styles.chipTextSelected]}>
            {/* Kalau tanggal lain sudah dipilih, chip ini menampilkan tanggalnya. */}
            {isOtherDate ? formatDate(occurredAt) : "Pilih tanggal"}
          </Text>
        </Pressable>
      </View>

      {/* --- Catatan --- */}
      <Text style={styles.label}>Catatan</Text>
      <TextInput
        style={styles.input}
        value={note}
        onChangeText={setNote}
        placeholder={isTransfer ? "Contoh: isi saldo GoPay" : "Contoh: makan siang, gaji"}
        placeholderTextColor="#9CA3AF"
        maxLength={MAX_NOTE_LENGTH}
      />
      <Text style={styles.hint}>Boleh dikosongkan.</Text>

      {/* --- Kategori: tidak untuk transfer & hutang --- */}
      {!isTransfer && !isDebt && (
        <>
          <Text style={styles.label}>Kategori</Text>
          <View style={styles.chipRow}>
            {categoryOptions.map((category) => {
              const selected = category.id === categoryId;
              return (
                <Pressable
                  key={category.id}
                  style={[styles.chip, selected && styles.chipSelected]}
                  onPress={() => {
                    // Tekan lagi kategori yang sedang terpilih = batalkan pilihan (tanpa kategori).
                    setCategoryId(selected ? null : category.id);
                    setIsCategoryManual(true);
                  }}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {category.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.hint}>
            {isCategoryManual ? "Dipilih manual." : "Ditebak otomatis dari catatan."}
          </Text>
        </>
      )}

      {/* --- Tombol --- */}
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

      {footer}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  content: {
    padding: 16,
  },
  empty: {
    padding: 24,
    justifyContent: "center",
  },
  emptyText: {
    textAlign: "center",
    fontSize: 15,
    color: "#6B7280",
  },
  segment: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 12,
    backgroundColor: "#E5E7EB",
  },
  segmentItem: {
    flex: 1, // tombol-tombol berbagi lebar sama rata
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  segmentText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#374151",
  },
  segmentTextSelected: {
    color: "#FFFFFF",
  },
  label: {
    marginTop: 16,
    marginBottom: 6,
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  input: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
    fontSize: 16,
    color: "#111827",
  },
  inputError: {
    borderColor: "#DC2626",
  },
  errorText: {
    marginTop: 4,
    fontSize: 13,
    color: "#DC2626",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
  },
  chipSelected: {
    borderColor: "#208AEF",
    backgroundColor: "#208AEF",
  },
  chipText: {
    fontSize: 14,
    color: "#374151",
  },
  chipTextSelected: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
  },
  prefix: {
    marginRight: 6,
    fontSize: 20,
    fontWeight: "600",
    color: "#6B7280",
  },
  amountInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 22,
    fontWeight: "600",
    color: "#111827",
  },
  hint: {
    marginTop: 4,
    fontSize: 13,
    color: "#6B7280",
  },
  button: {
    marginTop: 32,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#208AEF",
  },
  buttonPressed: {
    opacity: 0.7,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  cancelButton: {
    marginTop: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelText: {
    fontSize: 16,
    color: "#6B7280",
  },
});
