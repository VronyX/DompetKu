import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { DateField } from "@/components/DateField";
import { formStyles } from "@/components/formStyles";
import { TransactionItem } from "@/components/TransactionItem";
import { WalletPicker } from "@/components/WalletPicker";
import { useDebts } from "@/context/DebtsContext";
import { useTransactions, type OverpayChoice } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { getTransactionsByDebt } from "@/db/transactions";
import { toDbDateTime } from "@/lib/dates";
import { isSettled, splitPayment } from "@/lib/debts";
import { formatRupiah } from "@/lib/formatRupiah";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import type { Transaction } from "@/types/transaction";

// Halaman "Detail Hutang", mis. /debt/3: ringkasan, riwayat, form pelunasan, tombol hapus.
export default function DebtDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const debtId = Number(id);

  const db = useSQLiteContext();
  const { debts, forgiveRemaining, cancelForgiven } = useDebts();
  const { wallets } = useWallets();
  const { addDebtPayment, archiveDebt } = useTransactions();
  const debt = debts.find((d) => d.id === debtId);
  const activeWallets = wallets.filter((wallet) => !wallet.isArchived);

  // Riwayat dibaca langsung dari database (bukan dari TransactionsContext), karena context
  // hanya memuat 50 transaksi terbaru; pinjaman lama bisa saja tidak ada di sana.
  const [history, setHistory] = useState<Transaction[]>([]);

  // Kenapa `debts` ada di dependency? Setiap kali ada transaksi yang berubah (bayar, ubah, hapus),
  // TransactionsContext memuat ulang daftar hutang -> `debts` jadi array BARU -> efek ini jalan
  // lagi -> riwayat ikut segar. Jadi tidak perlu tombol "refresh".
  useEffect(() => {
    getTransactionsByDebt(db, debtId).then(setHistory);
  }, [db, debtId, debts]);

  const [amount, setAmount] = useState<number | null>(null);
  const [walletId, setWalletId] = useState<number | null>(null);
  const [occurredAt, setOccurredAt] = useState(new Date());
  // Hanya dipakai kalau nominal > sisa: kelebihannya dicatat sebagai apa.
  const [overpay, setOverpay] = useState<OverpayChoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!debt || debt.isArchived) {
    return (
      <View style={[formStyles.screen, styles.center]}>
        <Text style={formStyles.emptyText}>Hutang tidak ditemukan.</Text>
      </View>
    );
  }

  const settled = isSettled(debt);
  const isReceivable = debt.direction === "receivable";
  // Dompet default untuk pelunasan = dompet transaksi pertama (kalau masih aktif).
  const defaultWalletId = activeWallets.some((w) => w.id === history[0]?.walletId)
    ? history[0].walletId
    : null;
  // Nilai yang ditampilkan: isian user, atau default kalau belum diisi.
  // (Default tidak dimasukkan ke useState karena riwayat baru datang SETELAH render pertama.)
  const shownAmount = amount ?? debt.remaining;
  const shownWalletId = walletId ?? defaultWalletId;
  const { extra } = splitPayment(debt.remaining, shownAmount);

  // Teks pilihan kelebihan bayar, tergantung arah hutang.
  const overpayOptions: { value: OverpayChoice; label: string }[] = isReceivable
    ? [
        { value: "keep", label: "Pemasukan (tidak dikembalikan)" },
        { value: "new_debt", label: `Saya kembalikan ke ${debt.personName} nanti` },
      ]
    : [
        { value: "keep", label: "Pengeluaran (tidak perlu dikembalikan)" },
        { value: "new_debt", label: `${debt.personName} kembalikan nanti` },
      ];

  function getWalletName(id: number): string {
    return wallets.find((wallet) => wallet.id === id)?.name ?? "?";
  }

  async function savePayment() {
    if (!debt) return;
    if (shownAmount <= 0) {
      setError("Nominal wajib diisi dan lebih dari 0.");
      return;
    }
    if (extra > 0 && overpay === null) {
      setError(`Pilih kelebihan ${formatRupiah(extra)} dicatat sebagai apa.`);
      return;
    }
    if (shownWalletId === null) {
      setError("Pilih dompet.");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await addDebtPayment(
        debt,
        { walletId: shownWalletId, amount: shownAmount, occurredAt: toDbDateTime(occurredAt) },
        extra > 0 && overpay !== null ? overpay : undefined,
      );
      // Kosongkan form; nominal kembali ke default (= sisa terbaru).
      setAmount(null);
      setOverpay(null);
    } catch (err) {
      console.error(err);
      Alert.alert("Gagal menyimpan", "Pembayaran tidak bisa dicatat. Coba lagi.");
    } finally {
      setIsSaving(false);
    }
  }

  function confirmForgive() {
    if (!debt) return;
    const title = isReceivable ? "Ikhlaskan sisa piutang?" : "Sisa hutang dibebaskan?";
    const message = isReceivable
      ? `Sisa ${formatRupiah(debt.remaining)} dari ${debt.personName} tidak ditagih lagi dan dianggap lunas.`
      : `Sisa ${formatRupiah(debt.remaining)} ke ${debt.personName} tidak perlu dibayar dan dianggap lunas.`;
    Alert.alert(title, `${message} Saldo dompet tidak berubah.`, [
      { text: "Batal", style: "cancel" },
      { text: isReceivable ? "Ikhlaskan" : "Ya, lunas", onPress: () => forgiveRemaining(debt) },
    ]);
  }

  function confirmArchive() {
    Alert.alert(
      "Hapus catatan hutang?",
      "Semua transaksi pinjam & pelunasan di catatan ini ikut dihapus, dan saldo dompet dihitung ulang. " +
        "Kalau hutangnya sudah lunas, tidak perlu dihapus.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: async () => {
            await archiveDebt(debtId);
            router.back();
          },
        },
      ],
    );
  }

  return (
    <ScrollView
      style={formStyles.screen}
      contentContainerStyle={formStyles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* --- Ringkasan --- */}
      <View style={formStyles.card}>
        <Text style={styles.kind}>{isReceivable ? "Piutang" : "Hutang"}</Text>
        <Text style={styles.person}>{debt.personName}</Text>
        {debt.note && <Text style={styles.note}>{debt.note}</Text>}
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>{isReceivable ? "Dipinjamkan" : "Dipinjam"}</Text>
          <Text style={styles.summaryValue}>{formatRupiah(debt.principal)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Sudah dibayar</Text>
          <Text style={styles.summaryValue}>{formatRupiah(debt.paid)}</Text>
        </View>
        {debt.forgiven > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              {isReceivable ? "Diikhlaskan" : "Dibebaskan"}{" "}
              <Text style={styles.link} onPress={() => cancelForgiven(debt.id)}>
                (batalkan)
              </Text>
            </Text>
            <Text style={styles.summaryValue}>{formatRupiah(debt.forgiven)}</Text>
          </View>
        )}
        <View style={styles.summaryRow}>
          <Text style={styles.remainingLabel}>Sisa</Text>
          <Text style={[styles.remainingValue, settled && styles.settled]}>
            {settled ? "Lunas ✓" : formatRupiah(debt.remaining)}
          </Text>
        </View>
      </View>

      {/* --- Form pelunasan: hanya kalau belum lunas --- */}
      {!settled && (
        <>
          <Text style={formStyles.sectionTitle}>
            {isReceivable ? `Terima pembayaran dari ${debt.personName}` : "Bayar hutang"}
          </Text>
          <Text style={formStyles.label}>Nominal</Text>
          <View style={[formStyles.amountRow, error !== null && formStyles.inputError]}>
            <Text style={formStyles.prefix}>Rp</Text>
            <TextInput
              style={formStyles.amountInput}
              value={formatRupiahInput(shownAmount)}
              onChangeText={(text) => {
                // Dikosongkan -> 0 (bukan null), supaya tidak langsung kembali ke default.
                setAmount(parseRupiahInput(text) ?? 0);
                setError(null);
              }}
              keyboardType="number-pad"
            />
          </View>
          <Text style={formStyles.hint}>
            Bisa dicicil (isi sebagian), atau lebih dari sisa kalau bayarnya tidak pas.
          </Text>

          {/* --- Kelebihan bayar: hanya muncul kalau nominal > sisa --- */}
          {extra > 0 && (
            <>
              <Text style={formStyles.label}>Kelebihan {formatRupiah(extra)} dicatat sebagai</Text>
              <View style={formStyles.chipRow}>
                {overpayOptions.map((option) => {
                  const selected = option.value === overpay;
                  return (
                    <Pressable
                      key={option.value}
                      style={[formStyles.chip, selected && formStyles.chipSelected]}
                      onPress={() => {
                        setOverpay(option.value);
                        setError(null);
                      }}
                    >
                      <Text style={[formStyles.chipText, selected && formStyles.chipTextSelected]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          <Text style={formStyles.label}>{isReceivable ? "Masuk ke" : "Dibayar dari"}</Text>
          <WalletPicker
            wallets={activeWallets}
            value={shownWalletId}
            onChange={(id) => {
              setWalletId(id);
              setError(null);
            }}
          />

          <Text style={formStyles.label}>Tanggal</Text>
          <DateField value={occurredAt} onChange={setOccurredAt} />

          {error !== null && <Text style={formStyles.errorText}>{error}</Text>}

          <Pressable
            style={({ pressed }) => [
              formStyles.button,
              styles.payButton,
              (pressed || isSaving) && formStyles.buttonPressed,
            ]}
            onPress={savePayment}
            disabled={isSaving}
          >
            <Text style={formStyles.buttonText}>
              {isSaving ? "Menyimpan..." : "Catat Pembayaran"}
            </Text>
          </Pressable>

          {/* Kurang bayar tapi dianggap lunas: tanpa transaksi, saldo tidak berubah. */}
          <Pressable style={formStyles.cancelButton} onPress={confirmForgive}>
            <Text style={styles.link}>
              {isReceivable ? "Ikhlaskan sisa" : "Sisa dibebaskan"} {formatRupiah(debt.remaining)}
            </Text>
          </Pressable>
        </>
      )}

      {/* --- Riwayat --- */}
      <Text style={formStyles.sectionTitle}>Riwayat</Text>
      <View style={styles.history}>
        {history.map((transaction) => (
          <TransactionItem
            key={transaction.id}
            transaction={transaction}
            walletName={getWalletName(transaction.walletId)}
            toWalletName={null}
            categoryName={null}
            onPress={() =>
              router.push({ pathname: "/transaction/[id]", params: { id: transaction.id } })
            }
          />
        ))}
      </View>

      <Pressable style={formStyles.dangerButton} onPress={confirmArchive}>
        <Text style={formStyles.dangerText}>Hapus Catatan Hutang</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  kind: {
    fontSize: 13,
    color: "#6B7280",
  },
  person: {
    marginTop: 2,
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  note: {
    marginTop: 2,
    fontSize: 14,
    color: "#374151",
  },
  summaryRow: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summaryLabel: {
    fontSize: 14,
    color: "#6B7280",
  },
  summaryValue: {
    fontSize: 14,
    color: "#374151",
  },
  remainingLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  remainingValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  settled: {
    color: "#059669",
  },
  link: {
    fontSize: 15,
    fontWeight: "600",
    color: "#208AEF",
  },
  payButton: {
    marginTop: 20,
  },
  history: {
    gap: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
});
