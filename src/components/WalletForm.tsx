import { router } from "expo-router";
import { useState } from "react";
import { Alert, Text, View } from "react-native";

import {
  AmountField,
  Chip,
  ChipRow,
  Field,
  FormActions,
  Screen,
  TextField,
  ToggleField,
} from "@/components/ui";
import { useWallets } from "@/context/WalletsContext";
import type { WalletInput } from "@/db/wallets";
import { makeStyles } from "@/theme";
import type { WalletType } from "@/types/wallet";

// Pilihan jenis dompet, ditampilkan sebagai tombol-tombol kecil ("chip").
const typeOptions: { value: WalletType; label: string }[] = [
  { value: "bank", label: "Bank" },
  { value: "ewallet", label: "E-Wallet" },
  { value: "cash", label: "Cash" },
  { value: "credit_card", label: "Credit / PayLater" },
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
  if (!Number.isInteger(day) || day < 1 || day > 31) return "Enter a day from 1 to 31.";
  return undefined;
}

type WalletFormProps = {
  // Isi awal form. Kosong = mode "Tambah"; terisi = mode "Ubah".
  initialValue?: WalletInput;
  // Saat mengubah, dompet ini sendiri tidak dihitung sebagai "nama kembar".
  editingId?: number;
  // Saat mengubah: saldo SEKARANG (initial_balance + semua transaksi). Supaya field jumlah
  // berarti kondisi sekarang ("Saldo saat ini" / "Tagihan saat ini"), bukan saldo awal.
  // Kalau field berisi saldo awal, mengetik saldo sekarang di sana membuat transaksi
  // terhitung dua kali (mis. awal 1,5jt, keluar 900rb, diisi 500rb -> saldo jadi -400rb).
  currentBalance?: number;
  // Halaman yang memakai form ini menentukan apa yang terjadi saat disimpan (insert atau update).
  // balanceAdjustment: perubahan saldo yang harus dicatat sebagai transaksi "Other"
  // (+ pemasukan, - pengeluaran, 0 = tidak ada). Selalu 0 untuk dompet baru.
  onSubmit: (input: WalletInput, balanceAdjustment: number) => Promise<void>;
  // Konten tambahan di akhir area scroll (halaman Ubah: tombol "Pay Bill" kartu kredit).
  extra?: React.ReactNode;
  // Konten tambahan di AWAL area scroll, sebelum isian form
  // (halaman Ubah kartu kredit: rincian tagihan & cicilan, lihat CardBillsSection).
  top?: React.ReactNode;
  // Hanya di halaman Ubah: menampilkan tombol Delete di baris tombol bawah.
  onDelete?: () => void;
};

export function WalletForm({
  initialValue,
  editingId,
  currentBalance,
  onSubmit,
  extra,
  top,
  onDelete,
}: WalletFormProps) {
  const styles = useStyles();
  const { wallets } = useWallets();

  // Total efek semua transaksi dompet ini (saldo sekarang - saldo awal). 0 kalau dompet baru.
  // Contoh: awal -1,5jt, bayar +1,5jt, belanja -200rb -> efek transaksi = +1,3jt.
  const transactionsTotal =
    initialValue && currentBalance !== undefined
      ? currentBalance - initialValue.initialBalance
      : 0;
  const wasCreditCard = initialValue?.type === "credit_card";

  // Nilai awal field jumlah (saat mengubah):
  // - kartu kredit: TAGIHAN SEKARANG (saldo sekarang dibalik tandanya; kelebihan bayar -> 0)
  // - jenis lain: SALDO SEKARANG (kalau minus -> 0, field tidak menerima angka negatif)
  function initialAmount(): number | null {
    if (!initialValue) return null;
    const current = initialValue.initialBalance + transactionsTotal;
    return wasCreditCard ? Math.max(0, -current) : Math.max(0, current);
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
  const [excludeFromTotal, setExcludeFromTotal] = useState(initialValue?.excludeFromTotal ?? false);
  const [errors, setErrors] = useState<FormErrors>({});
  // true selama menunggu database selesai menyimpan, supaya tombol tidak ditekan dua kali.
  const [isSaving, setIsSaving] = useState(false);

  const isCreditCard = type === "credit_card";

  // Validasi dibuat sebagai fungsi biasa yang mengembalikan daftar error.
  function validate(): FormErrors {
    const result: FormErrors = {};
    const trimmed = name.trim();

    if (trimmed === "") {
      result.name = "Enter a wallet name.";
    } else if (trimmed.length > MAX_NAME_LENGTH) {
      result.name = `Name can be at most ${MAX_NAME_LENGTH} characters.`;
    } else {
      // Nama tidak boleh sama dengan dompet aktif lain (tidak peduli huruf besar/kecil).
      const isDuplicate = wallets.some(
        (wallet) =>
          wallet.id !== editingId &&
          !wallet.isArchived &&
          wallet.name.toLowerCase() === trimmed.toLowerCase(),
      );
      if (isDuplicate) result.name = "A wallet with this name already exists.";
    }

    if (type === null) {
      result.type = "Choose a wallet type.";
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

    // Hitung initial_balance yang akan disimpan, dan selisih saldo yang dicatat sebagai transaksi.
    let initialBalance: number;
    let balanceAdjustment = 0;
    if (initialValue && type === initialValue.type) {
      // Jenis tidak diubah -> saldo awal SELALU dibiarkan apa adanya.
      // (Penting untuk kartu yang kelebihan bayar: field tampil 0, tapi saldonya +.)
      initialBalance = initialValue.initialBalance;
      if (value !== startAmount) {
        // Jumlah diubah -> selisihnya jadi transaksi "Other" (lihat updateWalletWithAdjustment).
        // Kartu kredit: yang diketik = tagihan, jadi saldo tujuan = -value.
        const currentBalance = initialValue.initialBalance + transactionsTotal;
        const targetBalance = isCreditCard ? -value : value;
        balanceAdjustment = targetBalance - currentBalance;
      }
    } else if (isCreditCard) {
      // Dompet baru, atau jenisnya diganti (arti angkanya berubah) -> atur lewat saldo awal.
      // Yang diketik = tagihan SEKARANG. Saldo sekarang harus = -value, jadi
      // saldo awal = -value - efek transaksi (dihitung mundur).
      // Contoh: tagihan diisi 300rb, efek transaksi +1,3jt -> saldo awal -1,6jt
      //         -> -1,6jt + 1,5jt - 200rb = -300rb ✔
      initialBalance = -value - transactionsTotal;
    } else {
      // Yang diketik = saldo SEKARANG (dompet baru: transactionsTotal = 0, jadi = saldo awal).
      // Contoh: diisi 500rb, efek transaksi -900rb -> saldo awal 1,4jt -> 1,4jt - 900rb = 500rb ✔
      initialBalance = value - transactionsTotal;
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
        excludeFromTotal,
      }, balanceAdjustment);
      router.back();
    } catch (error) {
      // Mis. database menolak karena nama kembar (unique index) atau error lain.
      console.error(error);
      Alert.alert("Couldn't save", "The wallet couldn't be saved. Please try again.");
      setIsSaving(false);
    }
  }

  return (
    <Screen footer={<FormActions onSave={handleSave} isSaving={isSaving} onDelete={onDelete} />}>
      {top}

      {/* --- Nama --- */}
      <TextField
        label="Wallet name"
        error={errors.name}
        value={name}
        onChangeText={(text) => {
          setName(text);
          // Hapus pesan error saat user mulai memperbaiki.
          if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
        }}
        placeholder="e.g. BCA, GoPay"
        maxLength={MAX_NAME_LENGTH}
        autoCapitalize="words"
      />

      {/* --- Jenis --- */}
      <Field label="Type" error={errors.type}>
        <ChipRow>
          {typeOptions.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={option.value === type}
              onPress={() => {
                setType(option.value);
                if (errors.type) setErrors((prev) => ({ ...prev, type: undefined }));
              }}
            />
          ))}
        </ChipRow>
      </Field>

      {/* --- Saldo awal / tagihan --- */}
      <AmountField
        label={isCreditCard ? "Current bill" : initialValue ? "Current balance" : "Starting balance"}
        hint={
          isCreditCard
            ? initialValue
              ? "Current bill (transactions included). If you change it, the difference is recorded as an \"Other\" transaction."
              : "Enter the unpaid bill amount. It's recorded as a negative balance."
            : initialValue
              ? "Current balance (transactions included). If you change it, the difference is recorded as an \"Other\" transaction."
              : "Optional (counts as Rp0)."
        }
        // Yang ditampilkan: angka bertitik. Yang disimpan di state: integer.
        value={amount}
        onChange={setAmount}
      />

      {/* --- Khusus kartu kredit: hanya tampil kalau jenisnya Kartu Kredit --- */}
      {isCreditCard && (
        <>
          <AmountField label="Credit limit" value={creditLimit} onChange={setCreditLimit} />

          {/* Dua input tanggal berdampingan. */}
          <View style={styles.dayRow}>
            <TextField
              style={styles.dayField}
              label="Statement day"
              error={errors.statementDay}
              value={statementDay}
              onChangeText={(text) => {
                setStatementDay(text);
                if (errors.statementDay) setErrors((prev) => ({ ...prev, statementDay: undefined }));
              }}
              placeholder="e.g. 25"
              keyboardType="number-pad"
              maxLength={2}
            />
            <TextField
              style={styles.dayField}
              label="Due day"
              error={errors.dueDay}
              value={dueDay}
              onChangeText={(text) => {
                setDueDay(text);
                if (errors.dueDay) setErrors((prev) => ({ ...prev, dueDay: undefined }));
              }}
              placeholder="e.g. 10"
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
          <Text style={styles.hint}>
            Day of each month. In shorter months (e.g. the 31st in February),
            the last day of the month is used. Optional.
          </Text>
        </>
      )}

      {/* --- Exclude (migrasi 13) --- */}
      <ToggleField
        label="Exclude from total"
        hint="For money that isn't really yours (e.g. office or entrusted money). The balance is still shown, but not added to Total balance, Safe to spend, or net worth. New transactions from this wallet are excluded from reports by default."
        value={excludeFromTotal}
        onChange={setExcludeFromTotal}
      />

      {extra}
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  dayRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  dayField: {
    flex: 1, // dua kolom sama lebar
  },
  hint: {
    marginTop: spacing.xs,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
}));
