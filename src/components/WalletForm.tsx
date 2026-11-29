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
};

type WalletFormProps = {
  // Isi awal form. Kosong = mode "Tambah"; terisi = mode "Ubah".
  initialValue?: WalletInput;
  // Saat mengubah, dompet ini sendiri tidak dihitung sebagai "nama kembar".
  editingId?: number;
  // Halaman yang memakai form ini menentukan apa yang terjadi saat disimpan (insert atau update).
  onSubmit: (input: WalletInput) => Promise<void>;
  // Konten tambahan di bawah tombol (dipakai halaman Ubah untuk tombol "Arsipkan").
  footer?: React.ReactNode;
};

export function WalletForm({ initialValue, editingId, onSubmit, footer }: WalletFormProps) {
  const { wallets } = useWallets();

  // Satu useState per kolom form. Ini "controlled input": nilai di layar selalu = nilai state.
  const [name, setName] = useState(initialValue?.name ?? "");
  const [type, setType] = useState<WalletType | null>(initialValue?.type ?? null);
  // Kartu kredit disimpan negatif (utang), tapi di form ditampilkan positif sebagai "tagihan".
  const [amount, setAmount] = useState<number | null>(
    initialValue ? Math.abs(initialValue.initialBalance) : null,
  );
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

    return result;
  }

  // async karena menyimpan ke database butuh waktu (Promise), mirip await di C#.
  async function handleSave() {
    const newErrors = validate();
    setErrors(newErrors);
    // Kalau ada error, berhenti di sini. Pesan error tampil di bawah kolomnya.
    if (Object.keys(newErrors).length > 0 || type === null) return;

    const value = amount ?? 0; // kosong dianggap 0
    setIsSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        type,
        // Kartu kredit: yang diisi user adalah tagihan, jadi disimpan sebagai saldo negatif (utang).
        initialBalance: isCreditCard ? -value : value,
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
          ? "Isi jumlah tagihan yang belum dibayar. Akan dicatat sebagai saldo minus."
          : "Boleh dikosongkan (dianggap Rp0)."}
      </Text>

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
