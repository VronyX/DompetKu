import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";

import { CategoryGrid } from "@/components/CategoryGrid";
import { DateField } from "@/components/DateField";
import {
  AmountField,
  Button,
  Chip,
  ChipRow,
  Field,
  FormActions,
  Screen,
  Segment,
  TextField,
  ToggleField,
} from "@/components/ui";
import { WalletPicker } from "@/components/WalletPicker";
import { useCategories } from "@/context/CategoriesContext";
import { useDebts } from "@/context/DebtsContext";
import { useTransactions, type PaidForSomeoneInput } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import type { TransactionInput } from "@/db/transactions";
import { insufficientBalanceError, previousOutflow } from "@/lib/balanceCheck";
import {
  addMonthsToKey,
  defaultBillOffset,
  dueDateInMonth,
  installmentPortions,
  nearestBillMonth,
} from "@/lib/creditCard";
import { formatDayMonth, formatPeriod, fromDbDateTime, toDbDateTime } from "@/lib/dates";
import { findOpenPayable, findOpenReceivable, groupByPerson, openDebts } from "@/lib/debts";
import { formatRupiah } from "@/lib/formatRupiah";
import { lastUsedWalletId } from "@/lib/lastUsedWallet";
import { makeStyles, useTheme } from "@/theme";
import type { TransactionType } from "@/types/transaction";
import type { Wallet } from "@/types/wallet";

// Jenis yang bisa dipilih di form. Hutang (debt_out/debt_in) TIDAK dipilih di sini, tetapi lewat
// halaman Hutang & Piutang / Split Bill (Tahap 9), karena harus terhubung ke catatan hutang.
// Warna segment saat terpilih diambil dari tema (colors.expense / income / transfer),
// jadi value di sini sengaja sama dengan nama warnanya.
const typeOptions: { value: "expense" | "income" | "transfer"; label: string }[] = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
  { value: "transfer", label: "Transfer" },
];

// Belanja kartu kredit / paylater (migrasi 17): masuk tagihan terdekat atau tagihan berikutnya.
type BillChoice = "this" | "next";

// Pilihan cicilan cepat (1 = tidak dicicil). Selain ini lewat chip "Other".
const INSTALLMENT_PRESETS = [1, 3, 6, 12];
const MAX_INSTALLMENT_MONTHS = 36; // sama dengan CHECK di migrasi 17

const MAX_NOTE_LENGTH = 100;
const MAX_NAME_LENGTH = 30; // sama dengan halaman Add Debt

type FormErrors = {
  amount?: string;
  wallet?: string;
  toWallet?: string;
  personName?: string;
  installments?: string;
};

type TransactionFormProps = {
  // Kosong = mode "Tambah"; terisi = mode "Ubah".
  initialValue?: TransactionInput;
  // Isian awal untuk mode "Tambah", mis. dari input cepat yang belum lengkap.
  // Beda dengan initialValue: form tetap dianggap "Tambah" (kategori tetap ditebak otomatis).
  prefill?: Partial<TransactionInput>;
  // Fee transfer yang sudah tersimpan (mode Ubah). Tidak masuk TransactionInput, karena fee
  // disimpan sebagai baris expense terpisah (migrasi 15), bukan kolom di baris transfer.
  initialFee?: number | null;
  // fee: biaya transfer, null = tanpa fee (selalu null untuk jenis selain transfer).
  onSubmit: (input: TransactionInput, fee: number | null) => Promise<void>;
  // Hanya di halaman Ubah: menampilkan tombol Delete di baris tombol bawah.
  onDelete?: () => void;
  // Hanya di halaman Tambah: menampilkan sakelar "Paid for someone else" (untuk pengeluaran).
  // Kalau sakelar aktif, yang dipanggil fungsi ini (piutang), BUKAN onSubmit.
  onSubmitForSomeone?: (personName: string, move: PaidForSomeoneInput) => Promise<void>;
  // Hanya di halaman Tambah: sakelar "Paid by someone else" (kebalikannya: orang lain membayari
  // belanja saya). Kalau aktif, yang dipanggil fungsi ini (expense + hutang), BUKAN onSubmit.
  onSubmitPaidBy?: (personName: string, input: TransactionInput) => Promise<void>;
};

export function TransactionForm({
  initialValue,
  prefill,
  initialFee,
  onSubmit,
  onDelete,
  onSubmitForSomeone,
  onSubmitPaidBy,
}: TransactionFormProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { wallets } = useWallets();
  const { categories, suggestCategory } = useCategories();
  const { transactions } = useTransactions();
  const { debts } = useDebts();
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
  // Biaya transfer (opsional), dipotong dari dompet asal.
  const [fee, setFee] = useState<number | null>(initialFee ?? null);
  // Disimpan sebagai Date di state; baru diubah ke teks database saat menyimpan.
  const [occurredAt, setOccurredAt] = useState<Date>(
    initialValue ? fromDbDateTime(initialValue.occurredAt) : new Date(),
  );
  const [note, setNote] = useState(start.note ?? "");
  const [categoryId, setCategoryId] = useState<number | null>(start.categoryId ?? null);
  // true = user sudah memilih kategori sendiri -> tebakan otomatis berhenti menimpa.
  // Mode Ubah dianggap "sudah dipilih", supaya kategori transaksi lama tidak berubah diam-diam.
  const [isCategoryManual, setIsCategoryManual] = useState(initialValue !== undefined);
  // "Exclude from reports" (migrasi 13). null = user belum menyentuh sakelar -> nilainya
  // MENGIKUTI dompet yang dipilih (dompet excluded -> transaksi ikut excluded).
  // Mode Ubah: langsung berisi nilai transaksi lama, supaya tidak berubah diam-diam.
  const [excludeOverride, setExcludeOverride] = useState<boolean | null>(
    initialValue?.excludeFromReport ?? null,
  );
  // "Paid for someone else": uangnya keluar untuk orang lain -> dicatat sebagai piutang (debt_out),
  // bukan pengeluaran saya. Hanya untuk jenis expense di mode Tambah.
  const [forSomeone, setForSomeone] = useState(false);
  // "Paid by someone else": orang lain membelikan barang untuk saya -> expense saya + hutang saya
  // ke orang itu, saldo dompet tidak berubah. Tidak bisa bersamaan dengan "Paid for someone else".
  const [paidBy, setPaidBy] = useState(false);
  const [personName, setPersonName] = useState("");
  // Masuk tagihan mana (kartu kredit / paylater). null = user belum memilih -> ditebak dari
  // tanggal cetak tagihan (lihat autoBillChoice di bawah). Mode Ubah: dibandingkan dengan
  // tagihan terdekat dari tanggal transaksinya, supaya pilihan lama tetap terlihat.
  const [billChoice, setBillChoice] = useState<BillChoice | null>(() => {
    if (!initialValue?.billMonth) return null;
    const wallet = walletOptions.find((w) => w.id === initialValue.walletId);
    const nearest = nearestBillMonth(fromDbDateTime(initialValue.occurredAt), wallet?.dueDay ?? null);
    return initialValue.billMonth > nearest ? "next" : "this";
  });
  // Cicilan: salah satu preset, atau "other" (jumlah bulan diketik sendiri).
  const startInstallments = start.installmentMonths ?? 1;
  const [installmentPreset, setInstallmentPreset] = useState<number | "other">(
    INSTALLMENT_PRESETS.includes(startInstallments) ? startInstallments : "other",
  );
  const [otherMonths, setOtherMonths] = useState(
    INSTALLMENT_PRESETS.includes(startInstallments) ? "" : String(startInstallments),
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const isTransfer = type === "transfer";
  // Transaksi hutang (Tahap 9) hanya bisa DIUBAH di sini (nominal, dompet, tanggal, catatan).
  // Jenisnya dikunci: kalau debt_out diubah jadi expense, hitungan sisa hutang jadi kacau.
  const isDebt = type === "debt_out" || type === "debt_in";
  // Sakelar hanya berlaku saat jenisnya expense (diganti ke jenis lain -> dianggap mati),
  // jadi tidak perlu useEffect untuk mereset state-nya.
  const isForSomeone = onSubmitForSomeone !== undefined && type === "expense" && forSomeone;
  const isPaidBy = onSubmitPaidBy !== undefined && type === "expense" && paidBy && !isForSomeone;
  // Kedua sakelar memakai isian nama orang yang sama.
  const asksPerson = isForSomeone || isPaidBy;
  // Piutang yang masih berjalan ke orang yang diketik (kalau ada, nominal ditambahkan ke sana).
  const trimmedName = personName.trim();
  const existingReceivable = trimmedName === "" ? null : findOpenReceivable(debts, trimmedName);
  // "Paid by": hutang SAYA ke orang itu yang masih berjalan (nominal ditambahkan ke sana).
  const existingPayable = trimmedName === "" ? null : findOpenPayable(debts, trimmedName);
  // Nama-nama yang masih saya hutangi, untuk chip saran "Paid by".
  const openPayableNames = groupByPerson(
    openDebts(debts).filter((debt) => debt.direction === "payable"),
  ).map((group) => group.personName);
  // Nama-nama yang masih punya piutang, untuk chip saran (tinggal tap).
  const openReceivableNames = groupByPerson(
    openDebts(debts).filter((debt) => debt.direction === "receivable"),
  ).map((group) => group.personName);
  // Nilai sakelar = "derived value": dihitung saat render dari state lain, tidak disimpan
  // terpisah. Jadi kalau dompet diganti, sakelarnya langsung ikut tanpa useEffect.
  const selectedWallet = walletOptions.find((wallet) => wallet.id === walletId);
  // "Paid by someone else": pilihan dompet DISEMBUNYIKAN, karena saldonya tidak berubah.
  // Database tetap butuh wallet_id, jadi dipilih otomatis: dompet yang sedang terpilih kalau
  // cocok, kalau tidak dompet aktif pertama yang bukan kartu kredit & tidak di-exclude
  // (dompet yang di-exclude akan ikut meng-exclude expense-nya dari laporan diam-diam).
  const isPlainWallet = (wallet: Wallet) =>
    !wallet.isArchived && !wallet.excludeFromTotal && wallet.type !== "credit_card";
  const paidByWallet =
    (selectedWallet && isPlainWallet(selectedWallet) ? selectedWallet : undefined) ??
    walletOptions.find(isPlainWallet) ??
    walletOptions.find((wallet) => !wallet.isArchived);
  // Dompet yang benar-benar disimpan.
  const effectiveWallet = isPaidBy ? paidByWallet : selectedWallet;
  const effectiveWalletId = effectiveWallet?.id ?? null;
  const excludeFromReport = excludeOverride ?? effectiveWallet?.excludeFromTotal ?? false;
  // --- Belanja pakai kartu kredit / paylater (migrasi 17) ---
  // Semua di bawah ini "derived value": dihitung ulang saat dompet / tanggal diganti.
  const isCardCharge =
    type === "expense" && selectedWallet?.type === "credit_card" && !isForSomeone && !isPaidBy;
  const cardDueDay = selectedWallet?.dueDay ?? null;
  // Tagihan terdekat dari TANGGAL TRANSAKSI (bukan hari ini), supaya belanja yang dicatat
  // belakangan tetap masuk tagihan yang benar.
  const nearestMonth = nearestBillMonth(occurredAt, cardDueDay);
  const autoBillChoice: BillChoice =
    defaultBillOffset(occurredAt, selectedWallet?.statementDay ?? null, cardDueDay) === 1
      ? "next"
      : "this";
  const effectiveBillChoice = billChoice ?? autoBillChoice;
  const billMonth = effectiveBillChoice === "next" ? addMonthsToKey(nearestMonth, 1) : nearestMonth;
  // Label pilihan: pakai tanggal jatuh tempo asli kalau ada ("Bill 5 Jan"), supaya tidak
  // membingungkan "bulan ini" yang jatuh temponya ternyata bulan depan.
  const billOptionLabel = (key: string, fallback: string) =>
    cardDueDay === null ? fallback : `Bill ${formatDayMonth(dueDateInMonth(key, cardDueDay))}`;
  const installments =
    installmentPreset === "other" ? Number.parseInt(otherMonths, 10) || 0 : installmentPreset;

  // Teks ringkas cicilan, mis. "3 × Rp100.000 · Jan 2027 – Mar 2027".
  function installmentHint(): string {
    if (installments < 2 || amount === null || amount <= 0) {
      return "Pay in monthly installments (e.g. PayLater 3x).";
    }
    const [first, ...rest] = installmentPortions(amount, installments);
    const portions =
      rest.length > 0 && rest[0] !== first
        ? `${formatRupiah(first)} + ${rest.length} × ${formatRupiah(rest[0])}`
        : `${installments} × ${formatRupiah(first)}`;
    const lastMonth = addMonthsToKey(billMonth, installments - 1);
    return `${portions} · ${formatPeriod(billMonth)} – ${formatPeriod(lastMonth)}. The full amount counts as spending on the purchase date.`;
  }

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
      result.amount = "Enter an amount greater than 0.";
    } else if (selectedWallet) {
      // Bank / e-wallet / cash tidak boleh minus (kartu kredit boleh, dicek di balanceCheck.ts).
      // Uang keluar: expense (termasuk "Paid for someone else" = debt_out), debt_out,
      // dan transfer + fee-nya. Pemasukan tidak dicek.
      // "Paid by someone else" tidak dicek: uang masuk & keluar sama besar (saldo tetap).
      const outgoing =
        type === "transfer"
          ? amount + (fee ?? 0)
          : isPaidBy
            ? 0
            : type === "expense" || type === "debt_out"
              ? amount
              : 0;
      // Mode Ubah: saldo sekarang sudah dipotong versi lama transaksi ini, jadi dikembalikan dulu.
      const refund = initialValue
        ? previousOutflow(initialValue, initialFee ?? 0, selectedWallet.id)
        : 0;
      const balanceError = insufficientBalanceError(selectedWallet, outgoing, refund);
      if (balanceError) result.amount = balanceError;
    }
    if (effectiveWalletId === null) {
      result.wallet = isTransfer ? "Choose the source wallet." : "Choose a wallet.";
    }
    if (isTransfer && (toWalletId === null || toWalletId === walletId)) {
      result.toWallet = "Choose the destination wallet.";
    }
    if (asksPerson && trimmedName === "") {
      result.personName = "Enter the person's name.";
    }
    if (isCardCharge && (installments < 1 || installments > MAX_INSTALLMENT_MONTHS)) {
      result.installments = `Enter 1–${MAX_INSTALLMENT_MONTHS} months.`;
    }
    return result;
  }

  async function handleSave() {
    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0 || amount === null || effectiveWalletId === null) return;
    const walletId = effectiveWalletId; // nama pendek untuk dipakai di bawah

    setIsSaving(true);
    try {
      const trimmedNote = note.trim();
      if (isForSomeone && onSubmitForSomeone) {
        await onSubmitForSomeone(trimmedName, {
          walletId,
          amount,
          occurredAt: toDbDateTime(occurredAt),
          note: trimmedNote === "" ? null : trimmedNote,
        });
        router.back();
        return;
      }
      const input: TransactionInput = {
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
        // Hanya berlaku untuk pengeluaran/pemasukan (db/transactions.ts menyimpan 0 untuk jenis lain).
        excludeFromReport,
        // Hanya untuk belanja kartu kredit / paylater; selain itu "tagihan terdekat, tanpa cicilan".
        billMonth: isCardCharge ? billMonth : null,
        installmentMonths: isCardCharge ? installments : 1,
      };
      if (isPaidBy && onSubmitPaidBy) {
        await onSubmitPaidBy(trimmedName, input);
      } else {
        // Fee hanya untuk transfer; 0 dianggap "tanpa fee".
        await onSubmit(input, isTransfer && fee !== null && fee > 0 ? fee : null);
      }
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert("Couldn't save", "The transaction couldn't be saved. Please try again.");
      setIsSaving(false);
    }
  }

  // Belum ada dompet sama sekali -> transaksi tidak bisa dicatat.
  if (walletOptions.length === 0) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={styles.emptyText}>No wallets yet. Create a wallet before recording transactions.</Text>
        <Button
          title="+ Add Wallet"
          onPress={() => router.replace("/add-wallet")}
          style={styles.emptyButton}
        />
      </View>
    );
  }

  return (
    <Screen footer={<FormActions onSave={handleSave} isSaving={isSaving} onDelete={onDelete} />}>
      {/* --- Jenis: tombol berdampingan (segmented control). Transaksi hutang: dikunci. --- */}
      {isDebt ? (
        <Text style={styles.hint}>
          This transaction belongs to a debt record. Changing its amount or deleting it changes
          the remaining debt. Its type cannot be changed.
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
        label="Amount"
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

      {/* --- Dibayari untuk orang lain: hanya expense di mode Tambah --- */}
      {onSubmitForSomeone && type === "expense" && (
        <ToggleField
          label="Paid for someone else"
          hint="Recorded as money they owe you (Debts), not as your expense."
          value={forSomeone}
          onChange={(value) => {
            setForSomeone(value);
            if (value) setPaidBy(false); // tidak bisa dua-duanya
          }}
        />
      )}
      {/* --- Dibayari orang lain: hanya expense di mode Tambah --- */}
      {onSubmitPaidBy && type === "expense" && (
        <ToggleField
          label="Paid by someone else"
          hint="They bought it for you: counted as your expense and as money you owe them (Debts). Your wallet balance doesn't change."
          value={paidBy}
          onChange={(value) => {
            setPaidBy(value);
            if (value) setForSomeone(false);
          }}
        />
      )}
      {asksPerson && (
        <>
          <TextField
            label={isPaidBy ? "Paid by" : "Paid for"}
            error={errors.personName}
            hint={
              trimmedName === ""
                ? undefined
                : isPaidBy
                  ? existingPayable
                    ? `Added to what you owe ${existingPayable.personName} (${formatRupiah(existingPayable.remaining)} → ${formatRupiah(existingPayable.remaining + (amount ?? 0))}).`
                    : `Creates a new debt to ${trimmedName}.`
                  : existingReceivable
                    ? `Added to ${existingReceivable.personName}'s open balance (${formatRupiah(existingReceivable.remaining)} → ${formatRupiah(existingReceivable.remaining + (amount ?? 0))}).`
                    : `Creates a new receivable for ${trimmedName}.`
            }
            value={personName}
            onChangeText={(text) => {
              setPersonName(text);
              if (errors.personName) setErrors((prev) => ({ ...prev, personName: undefined }));
            }}
            placeholder="e.g. Andi"
            maxLength={MAX_NAME_LENGTH}
          />
          {(isPaidBy ? openPayableNames : openReceivableNames).length > 0 && (
            <ChipRow>
              {(isPaidBy ? openPayableNames : openReceivableNames).map((name) => (
                <Chip
                  key={name}
                  label={name}
                  selected={trimmedName.toLowerCase() === name.toLowerCase()}
                  onPress={() => {
                    setPersonName(name);
                    if (errors.personName) setErrors((prev) => ({ ...prev, personName: undefined }));
                  }}
                />
              ))}
            </ChipRow>
          )}
        </>
      )}

      {/* --- Kategori: tepat di bawah nominal (UI-4c), tidak untuk transfer & hutang --- */}
      {!isTransfer && !isDebt && !isForSomeone && (
        <Field
          label="Category"
          hint={isCategoryManual ? "Chosen manually." : "Guessed from the note."}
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

      {/* --- Dompet (asal). Tidak ditampilkan untuk "Paid by" (dipilih otomatis, lihat paidByWallet) --- */}
      {!isPaidBy && (
        <Field label={isTransfer ? "From" : "Wallet"} error={errors.wallet}>
          <WalletPicker
            wallets={walletOptions}
            value={walletId}
            onChange={(id) => {
              setWalletId(id);
              // Asal = tujuan tidak boleh, jadi tujuan dikosongkan dan harus dipilih ulang.
              if (id === toWalletId) setToWalletId(null);
              // Error saldo di Amount bergantung pada dompet, jadi ikut dihapus.
              if (errors.wallet || errors.amount) {
                setErrors((prev) => ({ ...prev, wallet: undefined, amount: undefined }));
              }
            }}
          />
        </Field>
      )}

      {/* --- Kartu kredit / paylater: masuk tagihan mana + cicilan (migrasi 17) --- */}
      {isCardCharge && (
        <>
          <Field
            label="Billed in"
            hint={
              billChoice === null && selectedWallet?.statementDay != null && cardDueDay !== null
                ? `Guessed from the statement day (${selectedWallet.statementDay}). Change it if your bill says otherwise.`
                : "Which bill this charge appears on."
            }
          >
            <Segment
              options={[
                { value: "this" as const, label: billOptionLabel(nearestMonth, "This month") },
                {
                  value: "next" as const,
                  label: billOptionLabel(addMonthsToKey(nearestMonth, 1), "Next month"),
                },
              ]}
              value={effectiveBillChoice}
              onChange={setBillChoice}
            />
          </Field>
          <Field label="Installments" hint={installmentHint()} error={errors.installments}>
            <ChipRow>
              {INSTALLMENT_PRESETS.map((months) => (
                <Chip
                  key={months}
                  label={months === 1 ? "None" : `${months}x`}
                  selected={installmentPreset === months}
                  onPress={() => {
                    setInstallmentPreset(months);
                    if (errors.installments) setErrors((prev) => ({ ...prev, installments: undefined }));
                  }}
                />
              ))}
              <Chip
                label="Other"
                selected={installmentPreset === "other"}
                onPress={() => setInstallmentPreset("other")}
              />
            </ChipRow>
          </Field>
          {installmentPreset === "other" && (
            <TextField
              label="Months"
              value={otherMonths}
              onChangeText={(text) => {
                // Hanya angka.
                setOtherMonths(text.replace(/[^0-9]/g, ""));
                if (errors.installments) setErrors((prev) => ({ ...prev, installments: undefined }));
              }}
              placeholder="e.g. 24"
              keyboardType="number-pad"
              maxLength={2}
            />
          )}
        </>
      )}

      {/* --- Dompet tujuan: hanya untuk transfer --- */}
      {isTransfer && (
        <Field
          label="To"
          error={errors.toWallet}
          hint="Paying a credit card bill = a transfer from your bank to the card (not an expense)."
        >
          {walletOptions.length < 2 ? (
            <Text style={styles.hint}>A transfer needs at least two wallets.</Text>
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

      {/* --- Fee: hanya untuk transfer (migrasi 15) --- */}
      {isTransfer && (
        <AmountField
          label="Fee"
          value={fee}
          onChange={setFee}
          hint={
            fee !== null && fee > 0 && amount !== null && selectedWallet
              ? `${selectedWallet.name} goes down by ${formatRupiah(amount + fee)}. The fee is recorded as an expense (Fees).`
              : "Optional, e.g. a bank transfer fee. Charged to the source wallet."
          }
        />
      )}

      {/* --- Catatan --- */}
      <TextField
        label="Note"
        hint="Optional."
        value={note}
        onChangeText={setNote}
        placeholder={isTransfer ? "e.g. GoPay top-up" : "e.g. lunch, salary"}
        maxLength={MAX_NOTE_LENGTH}
      />

      {/* --- Exclude from reports: hanya pengeluaran/pemasukan (migrasi 13) --- */}
      {!isTransfer && !isDebt && !isForSomeone && (
        <ToggleField
          label="Exclude from reports"
          hint="The wallet balance still changes, but this isn't counted in income/expense totals, charts, budgets, or the health score."
          value={excludeFromReport}
          onChange={setExcludeOverride}
        />
      )}

      {/* --- Tanggal: paling bawah, karena default "hari ini" jarang diubah --- */}
      <Field label="Date">
        <DateField value={occurredAt} onChange={setOccurredAt} />
      </Field>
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
