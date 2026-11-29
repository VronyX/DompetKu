import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";

import { DateField } from "@/components/DateField";
import { useFormStyles } from "@/components/formStyles";
import { TransactionItem } from "@/components/TransactionItem";
import { AmountField, Button, Card, Chip, ChipRow, Field, Screen } from "@/components/ui";
import { WalletPicker } from "@/components/WalletPicker";
import { useDebts } from "@/context/DebtsContext";
import { useTransactions, type OverpayChoice } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { getTransactionsByDebt } from "@/db/transactions";
import { toDbDateTime } from "@/lib/dates";
import { isSettled, splitPayment } from "@/lib/debts";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles } from "@/theme";
import type { Transaction } from "@/types/transaction";

// Halaman "Detail Hutang", mis. /debt/3: ringkasan, riwayat, form pelunasan, tombol hapus.
export default function DebtDetail() {
  const formStyles = useFormStyles();
  const styles = useStyles();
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
    <Screen>
      {/* --- Ringkasan --- */}
      <Card>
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
      </Card>

      {/* --- Form pelunasan: hanya kalau belum lunas --- */}
      {!settled && (
        <>
          <Text style={formStyles.sectionTitle}>
            {isReceivable ? `Terima pembayaran dari ${debt.personName}` : "Bayar hutang"}
          </Text>
          <AmountField
            label="Nominal"
            hint="Bisa dicicil (isi sebagian), atau lebih dari sisa kalau bayarnya tidak pas."
            value={shownAmount}
            onChange={(value) => {
              // Dikosongkan -> 0 (bukan null), supaya tidak langsung kembali ke default.
              setAmount(value ?? 0);
              setError(null);
            }}
          />

          {/* --- Kelebihan bayar: hanya muncul kalau nominal > sisa --- */}
          {extra > 0 && (
            <>
              <Field label={`Kelebihan ${formatRupiah(extra)} dicatat sebagai`}>
                <ChipRow>
                  {overpayOptions.map((option) => (
                    <Chip
                      key={option.value}
                      label={option.label}
                      selected={option.value === overpay}
                      onPress={() => {
                        setOverpay(option.value);
                        setError(null);
                      }}
                    />
                  ))}
                </ChipRow>
              </Field>
            </>
          )}

          <Field label={isReceivable ? "Masuk ke" : "Dibayar dari"}>
            <WalletPicker
              wallets={activeWallets}
              value={shownWalletId}
              onChange={(id) => {
                setWalletId(id);
                setError(null);
              }}
            />
          </Field>

          <Field label="Tanggal">
            <DateField value={occurredAt} onChange={setOccurredAt} />
          </Field>

          {error !== null && <Text style={formStyles.errorText}>{error}</Text>}

          <Button
            title={isSaving ? "Menyimpan..." : "Catat Pembayaran"}
            onPress={savePayment}
            disabled={isSaving}
            style={styles.payButton}
          />

          {/* Kurang bayar tapi dianggap lunas: tanpa transaksi, saldo tidak berubah. */}
          <Pressable style={styles.forgiveButton} onPress={confirmForgive}>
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

      <Button
        title="Hapus Catatan Hutang"
        variant="danger"
        onPress={confirmArchive}
        style={styles.deleteButton}
      />
    </Screen>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  kind: {
    fontSize: 13,
    color: colors.textMuted,
  },
  person: {
    marginTop: 2,
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
  },
  note: {
    marginTop: 2,
    fontSize: 14,
    color: colors.textSecondary,
  },
  summaryRow: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summaryLabel: {
    fontSize: 14,
    color: colors.textMuted,
  },
  summaryValue: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  remainingLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  remainingValue: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  settled: {
    color: colors.success,
  },
  link: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.primary,
  },
  payButton: {
    marginTop: 20,
  },
  forgiveButton: {
    marginTop: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  deleteButton: {
    marginTop: 24,
  },
  history: {
    gap: 1,
    borderRadius: 12,
    overflow: "hidden",
  },
}));
