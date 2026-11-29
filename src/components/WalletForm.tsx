import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { useWallets } from "@/context/WalletsContext";
import type { WalletInput } from "@/db/wallets";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import type { WalletType } from "@/types/wallet";

// Pilihan jenis dompet, ditampilkan sebagai tombol-tombol kecil ("chip").
const typeOptions: { value: WalletType; label: string }[] = [
  { value: "bank", label: "Bank" },
  { value: "ewallet", label: "E-Wallet" },
  { value: "cash", label: "Tunai" },
  { value: "credit_card", label: "Kartu Kredit" },
];

const MAX_NAME_LENGTH = 30;

type FormErrors = {
  name?: string;
  type?: string;
  statementDay?: string;
  dueDay?: string;
};

// Teks input tanggal ("15") -> angka, atau null kalau kosong.
// Hanya angka yang diterima (keyboard number-pad), jadi Number() aman.
function parseDay(text: string): number | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : Number(trimmed);
}

// Pesan error kalau tanggal tidak valid; undefined kalau valid atau kosong (boleh dikosongkan).
function validateDay(text: string): string | undefined {
  const day = parseDay(text);
  if (day === null) return undefined;
  if (!Number.isInteger(day) || day < 1 || day > 31) return "Isi tanggal 1 sampai 31.";
  return undefined;
}

type WalletFormProps = {
  // Isi awal form. Kosong = mode "Tambah"; terisi = mode "Ubah".
  initialValue?: WalletInput;
  // Saat mengubah, dompet ini sendiri tidak dihitung sebagai "nama kembar".
  editingId?: number;
  // Saat mengubah: saldo SEKARANG (initial_balance + semua transaksi). Dipakai kartu kredit,
  // supaya field "Tagihan saat ini" benar-benar berarti tagihan sekarang, bukan saldo awal.
  currentBalance?: number;
  // Halaman yang memakai form ini menentukan apa yang terjadi saat disimpan (insert atau update).
  onSubmit: (input: WalletInput) => Promise<void>;
  // Konten tambahan di bawah tombol (dipakai halaman Ubah untuk tombol "Arsipkan").
  footer?: React.ReactNode;
};

export function WalletForm({
  initialValue,
  editingId,
  currentBalance,
  onSubmit,
  footer,
}: WalletFormProps) {
  const { wallets } = useWallets();

  // Total efek semua transaksi dompet ini (saldo sekarang - saldo awal). 0 kalau dompet baru.
  // Contoh: awal -1,5jt, bayar +1,5jt, belanja -200rb -> efek transaksi = +1,3jt.
  const transactionsTotal =
    initialValue && currentBalance !== undefined
      ? currentBalance - initialValue.initialBalance
      : 0;
  const wasCreditCard = initialValue?.type === "credit_card";

  // Nilai awal field jumlah:
  // - kartu kredit: TAGIHAN SEKARANG (saldo sekarang dibalik tandanya; kelebihan bayar -> 0)
  // - jenis lain: saldo awal, seperti sebelumnya
  function initialAmount(): number | null {
    if (!initialValue) return null;
    if (wasCreditCard) return Math.max(0, -(initialValue.initialBalance + transactionsTotal));
    return initialValue.initialBalance;
  }
  const startAmount = initialAmount();

  // Satu useState per kolom form. Ini "controlled input": nilai di layar selalu = nilai state.
  const [name, setName] = useState(initialValue?.name ?? "");
  const [type, setType] = useState<WalletType | null>(initialValue?.type ?? null);
  // Kartu kredit disimpan negatif (utang), tapi di form ditampilkan positif sebagai "tagihan".
  const [amount, setAmount] = useState<number | null>(startAmount);
  // --- Khusus kartu kredit ---
  const [creditLimit, setCreditLimit] = useState<number | null>(initialValue?.creditLimit ?? null);
  // Tanggal disimpan sebagai teks selama diketik (supaya bisa kosong), baru diubah ke angka saat simpan.
  const [statementDay, setStatementDay] = useState(initialValue?.statementDay?.toString() ?? "");
  const [dueDay, setDueDay] = useState(initialValue?.dueDay?.toString() ?? "");
  const [errors, setErrors] = useState<FormErrors>({});
  // true selama menunggu database selesai menyimpan, supaya tombol tidak ditekan dua kali.
  const [isSaving, setIsSaving] = useState(false);

  const isCreditCard = type === "credit_card";

  // Validasi dibuat sebagai fungsi biasa yang mengembalikan daftar error.
  function validate(): FormErrors {
    const result: FormErrors = {};
    const trimmed = name.trim();

    if (trimmed === "") {
      result.name = "Nama dompet wajib diisi.";
    } else if (trimmed.length > MAX_NAME_LENGTH) {
      result.name = `Nama maksimal ${MAX_NAME_LENGTH} karakter.`;
    } else {
      // Nama tidak boleh sama dengan dompet aktif lain (tidak peduli huruf besar/kecil).
      const isDuplicate = wallets.some(
        (wallet) =>
          wallet.id !== editingId &&
          !wallet.isArchived &&
          wallet.name.toLowerCase() === trimmed.toLowerCase(),
      );
      if (isDuplicate) result.name = "Sudah ada dompet dengan nama ini.";
    }

    if (type === null) {
      result.type = "Pilih jenis dompet.";
    }

    // Tanggal hanya dicek kalau jenisnya kartu kredit (field-nya tidak tampil untuk jenis lain).
    if (isCreditCard) {
      const statementError = validateDay(statementDay);
      if (statementError) result.statementDay = statementError;
      const dueError = validateDay(dueDay);
      if (dueError) result.dueDay = dueError;
    }

    return result;
  }

  // async karena menyimpan ke database butuh waktu (Promise), mirip await di C#.
  async function handleSave() {
    const newErrors = validate();
    setErrors(newErrors);
    // Kalau ada error, berhenti di sini. Pesan error tampil di bawah kolomnya.
    if (Object.keys(newErrors).length > 0 || type === null) return;

    const value = amount ?? 0; // kosong dianggap 0

    // Hitung initial_balance yang akan disimpan.
    let initialBalance: number;
    if (initialValue && type === initialValue.type && value === startAmount) {
      // Jumlah & jenis tidak diubah -> saldo awal dibiarkan apa adanya.
      // (Penting untuk kartu yang kelebihan bayar: field tampil 0, tapi saldonya +.)
      initialBalance = initialValue.initialBalance;
    } else if (isCreditCard) {
      // Yang diketik = tagihan SEKARANG. Saldo sekarang harus = -value, jadi
      // saldo awal = -value - efek transaksi (dihitung mundur).
      // Contoh: tagihan diisi 300rb, efek transaksi +1,3jt -> saldo awal -1,6jt
      //         -> -1,6jt + 1,5jt - 200rb = -300rb ✔
      initialBalance = -value - transactionsTotal;
    } else {
      initialBalance = value;
    }

    setIsSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        type,
        initialBalance,
        // Bukan kartu kredit -> selalu NULL, walau user sempat mengisi lalu ganti jenis.
        // Limit 0 dianggap "tidak diisi" (kolom database hanya menerima > 0).
        creditLimit: isCreditCard && creditLimit !== null && creditLimit > 0 ? creditLimit : null,
        statementDay: isCreditCard ? parseDay(statementDay) : null,
        dueDay: isCreditCard ? parseDay(dueDay) : null,
      });
      router.back();
    } catch (error) {
      // Mis. database menolak karena nama kembar (unique index) atau error lain.
      console.error(error);
      Alert.alert("Gagal menyimpan", "Dompet tidak bisa disimpan. Coba lagi.");
      setIsSaving(false);
    }
  }

  return (
    // keyboardShouldPersistTaps="handled": tombol tetap bisa ditekan walau keyboard sedang terbuka.
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* --- Nama --- */}
      <Text style={styles.label}>Nama dompet</Text>
      <TextInput
        style={[styles.input, errors.name && styles.inputError]}
        value={name}
        onChangeText={(text) => {
          setName(text);
          // Hapus pesan error saat user mulai memperbaiki.
          if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
        }}
        placeholder="Contoh: BCA, GoPay"
        placeholderTextColor="#9CA3AF"
        maxLength={MAX_NAME_LENGTH}
        autoCapitalize="words"
      />
      {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}

      {/* --- Jenis --- */}
      <Text style={styles.label}>Jenis</Text>
      <View style={styles.chipRow}>
        {typeOptions.map((option) => {
          const selected = option.value === type;
          return (
            <Pressable
              key={option.value}
              style={[styles.chip, selected && styles.chipSelected]}
              onPress={() => {
                setType(option.value);
                if (errors.type) setErrors((prev) => ({ ...prev, type: undefined }));
              }}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {errors.type && <Text style={styles.errorText}>{errors.type}</Text>}

      {/* --- Saldo awal / tagihan --- */}
      <Text style={styles.label}>{isCreditCard ? "Tagihan saat ini" : "Saldo awal"}</Text>
      <View style={styles.amountRow}>
        <Text style={styles.prefix}>Rp</Text>
        <TextInput
          style={styles.amountInput}
          // Yang ditampilkan: angka bertitik. Yang disimpan di state: integer.
          value={formatRupiahInput(amount)}
          onChangeText={(text) => setAmount(parseRupiahInput(text))}
          placeholder="0"
          placeholderTextColor="#9CA3AF"
          keyboardType="number-pad" // keyboard angka saja
        />
      </View>
      <Text style={styles.hint}>
        {isCreditCard
          ? initialValue
            ? "Tagihan sekarang (sudah termasuk transaksi). Ubah kalau tidak sesuai dengan bank."
            : "Isi jumlah tagihan yang belum dibayar. Akan dicatat sebagai saldo minus."
          : "Boleh dikosongkan (dianggap Rp0)."}
      </Text>

      {/* --- Khusus kartu kredit: hanya tampil kalau jenisnya Kartu Kredit --- */}
      {isCreditCard && (
        <>
          <Text style={styles.label}>Limit kartu</Text>
          <View style={styles.amountRow}>
            <Text style={styles.prefix}>Rp</Text>
            <TextInput
              style={styles.amountInput}
              value={formatRupiahInput(creditLimit)}
              onChangeText={(text) => setCreditLimit(parseRupiahInput(text))}
              placeholder="0"
              placeholderTextColor="#9CA3AF"
              keyboardType="number-pad"
            />
          </View>

          {/* Dua input tanggal berdampingan. */}
          <View style={styles.dayRow}>
            <View style={styles.dayField}>
              <Text style={styles.label}>Tanggal cetak</Text>
              <TextInput
                style={[styles.input, errors.statementDay && styles.inputError]}
                value={statementDay}
                onChangeText={(text) => {
                  setStatementDay(text);
                  if (errors.statementDay) setErrors((prev) => ({ ...prev, statementDay: undefined }));
                }}
                placeholder="Mis. 25"
                placeholderTextColor="#9CA3AF"
                keyboardType="number-pad"
                maxLength={2}
              />
              {errors.statementDay && <Text style={styles.errorText}>{errors.statementDay}</Text>}
            </View>
            <View style={styles.dayField}>
              <Text style={styles.label}>Jatuh tempo</Text>
              <TextInput
                style={[styles.input, errors.dueDay && styles.inputError]}
                value={dueDay}
                onChangeText={(text) => {
                  setDueDay(text);
                  if (errors.dueDay) setErrors((prev) => ({ ...prev, dueDay: undefined }));
                }}
                placeholder="Mis. 10"
                placeholderTextColor="#9CA3AF"
                keyboardType="number-pad"
                maxLength={2}
              />
              {errors.dueDay && <Text style={styles.errorText}>{errors.dueDay}</Text>}
            </View>
          </View>
          <Text style={styles.hint}>
            Tanggal setiap bulan. Kalau bulannya lebih pendek (mis. tanggal 31 di Februari),
            dipakai hari terakhir bulan itu. Boleh dikosongkan.
          </Text>
        </>
      )}

      {/* --- Tombol --- */}
      <Pressable
        style={({ pressed }) => [
          styles.button,
          (pressed || isSaving) && styles.buttonPressed,
        ]}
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
    flexWrap: "wrap", // kalau tidak muat satu baris, turun ke baris berikutnya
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
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
  },
  amountInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: "#111827",
  },
  dayRow: {
    flexDirection: "row",
    gap: 12,
  },
  dayField: {
    flex: 1, // dua kolom sama lebar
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
