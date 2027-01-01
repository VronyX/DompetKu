import { useSQLiteContext } from "expo-sqlite";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { useBudgets } from "@/context/BudgetsContext";
import { useCategories } from "@/context/CategoriesContext";
import { useDebts } from "@/context/DebtsContext";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useWallets } from "@/context/WalletsContext";
import * as debtsDb from "@/db/debts";
import type { DebtInput } from "@/db/debts";
import * as walletsDb from "@/db/wallets";
import type { WalletInput } from "@/db/wallets";
import * as transactionsDb from "@/db/transactions";
import type { BillLink, TransactionInput } from "@/db/transactions";
import {
  findOpenPayable,
  findOpenReceivable,
  oppositeDirection,
  openingNote,
  openingType,
  repaymentNote,
  paidByNote,
  repaymentType,
  splitPayment,
} from "@/lib/debts";
import { toCardCharges, type CardCharge } from "@/lib/creditCard";
import { toDbDateTime } from "@/lib/dates";
import type { Debt } from "@/types/debt";
import type { Transaction } from "@/types/transaction";

// Uang yang berpindah untuk satu transaksi hutang (pinjam / pelunasan).
// Jenis & catatannya ditentukan otomatis dari arah hutang (lihat src/lib/debts.ts).
export type DebtMoveInput = {
  walletId: number;
  amount: number;
  occurredAt: string; // format database
};

// Toggle "Paid for someone else" di form transaksi: uang keluar + catatan opsional.
export type PaidForSomeoneInput = DebtMoveInput & { note: string | null };

// Kalau pembayaran MELEBIHI sisa hutang, kelebihannya dicatat sebagai apa:
// - "keep":     tidak dikembalikan -> pemasukan (piutang) / pengeluaran (hutang), kategori "Other"
// - "new_debt": akan dikembalikan  -> catatan hutang BARU dengan arah sebaliknya
export type OverpayChoice = "keep" | "new_debt";

// Isi form split bill (Tahap 9).
export type SplitBillInput = {
  walletId: number; // dompet yang dipakai membayar SEMUANYA
  note: string | null; // mis. "Makan di Solaria"
  categoryId: number | null; // kategori bagian saya
  occurredAt: string;
  myShare: number; // boleh 0 (saya hanya menalangi)
  people: { name: string; amount: number }[];
};

// Tambahan opsional saat MENCATAT transaksi lewat addTransaction.
// - billLink: hanya saat membayar tagihan rutin (Tahap 8)
// - fee:      biaya transfer (migrasi 15); hanya dipakai kalau jenisnya transfer
// - onSaved:  dipanggil begitu tersimpan di database, SEBELUM data dimuat ulang. Dipakai untuk
//             menghapus catatan widget dari antrean secepatnya, supaya tidak tercatat dua kali.
export type AddTransactionExtras = {
  billLink?: BillLink;
  fee?: number | null;
  onSaved?: () => void;
};

type TransactionsContextValue = {
  transactions: Transaction[];
  // Belanja kartu kredit / paylater yang punya bulan tagihan (migrasi 17), untuk cardBill().
  cardCharges: CardCharge[];
  isLoading: boolean;
  addTransaction: (input: TransactionInput, extras?: AddTransactionExtras) => Promise<void>;
  // fee: biaya transfer yang BARU (null = tanpa fee). Fee lama ikut diubah / dihapus.
  updateTransaction: (id: number, input: TransactionInput, fee: number | null) => Promise<void>;
  archiveTransaction: (id: number) => Promise<void>;
  // Tahap 9: hutang & piutang
  addDebt: (debt: DebtInput, move: DebtMoveInput) => Promise<void>;
  // overpay wajib diisi kalau move.amount > sisa hutang.
  addDebtPayment: (debt: Debt, move: DebtMoveInput, overpay?: OverpayChoice) => Promise<void>;
  addSplitBill: (split: SplitBillInput) => Promise<void>;
  // Membayari orang lain: ditambahkan ke piutang yang masih berjalan ke orang itu, atau piutang baru.
  addPaidForSomeone: (personName: string, move: PaidForSomeoneInput) => Promise<void>;
  // Dibayari orang lain: expense saya + hutang ke orang itu, saldo dompet tidak berubah.
  addPaidBySomeone: (personName: string, input: TransactionInput) => Promise<void>;
  // Hapus satu pasangan "Paid by someone else" (expense + debt_in-nya).
  archivePaidByPair: (expenseId: number, debtInId: number, debtId: number) => Promise<void>;
  archiveDebt: (id: number) => Promise<void>;
  // Ubah dompet + (kalau adjustment != 0) catat selisih saldo sebagai transaksi "Other".
  // adjustment = perubahan saldo: + -> pemasukan, - -> pengeluaran.
  updateWalletWithAdjustment: (id: number, input: WalletInput, adjustment: number) => Promise<void>;
};

const TransactionsContext = createContext<TransactionsContextValue | null>(null);

// Polanya sama dengan WalletsProvider: tulis ke database -> baca ulang -> simpan ke state.
// Bedanya: setiap transaksi berubah, SALDO dompet juga berubah. Karena saldo dihitung oleh SQL
// di getAllWallets, kita cukup minta WalletsContext membaca ulang dompet.
// Karena itu provider ini harus berada DI DALAM <WalletsProvider> (lihat _layout.tsx).
// Tahap 8: status "sudah dibayar" tagihan rutin juga dihitung dari transaksi, jadi
// RecurringBillsContext ikut dibaca ulang -> harus berada di dalam <RecurringBillsProvider> juga.
// Tahap 9: sisa hutang juga dihitung dari transaksi -> DebtsContext ikut dibaca ulang.
// Tahap 10a: "terpakai" di budget juga dihitung dari transaksi -> BudgetsContext ikut dibaca ulang.
export function TransactionsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const { wallets, reloadWallets } = useWallets();
  const { reloadBills } = useRecurringBills();
  const { debts, reloadDebts } = useDebts();
  const { reloadBudgets } = useBudgets();
  const { categories } = useCategories();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  // useMemo = hasilnya disimpan dan hanya dihitung ulang kalau `transactions` berubah.
  // Penting di sini: pengingat tagihan (BillReminders) menjadwalkan ulang setiap kali nilai ini
  // berubah, jadi jangan membuat array baru di setiap render.
  const cardCharges = useMemo(() => toCardCharges(transactions), [transactions]);
  const [isLoading, setIsLoading] = useState(true);

  // Transaksi otomatis (hutang, lebih bayar, split bill) dari dompet yang di-exclude ikut
  // di-exclude dari laporan, sama seperti default di form (migrasi 13).
  // Untuk jenis hutang nilainya tetap disimpan 0 (lihat excludeValue di db/transactions.ts).
  function isWalletExcluded(walletId: number): boolean {
    return wallets.find((wallet) => wallet.id === walletId)?.excludeFromTotal ?? false;
  }

  useEffect(() => {
    transactionsDb
      .getAllTransactions(db)
      .then(setTransactions)
      .finally(() => setIsLoading(false));
  }, [db]);

  async function reloadAll() {
    // Promise.all = jalankan semuanya bersamaan lalu tunggu semuanya selesai
    // (mirip Task.WhenAll di C#).
    const [freshTransactions] = await Promise.all([
      transactionsDb.getAllTransactions(db),
      reloadWallets(),
      reloadBills(),
      reloadDebts(),
      reloadBudgets(),
    ]);
    setTransactions(freshTransactions);
  }

  // --- Fee transfer (migrasi 15) ---
  // Fee = baris expense TERPISAH dari dompet asal, kategori "Fees", fee_for_id = id transfer.
  // Isinya selalu diturunkan dari transfernya (dompet, tanggal, exclude), jadi saat transfer
  // diubah, fee cukup "disamakan" lagi lewat fungsi ini. Dipanggil di dalam withTransactionAsync.
  function feeInput(transfer: TransactionInput, fee: number): TransactionInput {
    const feesCategory = categories.find(
      (category) => category.type === "expense" && category.name === "Fees" && !category.isArchived,
    );
    return {
      walletId: transfer.walletId,
      toWalletId: null,
      type: "expense",
      amount: fee,
      note: transfer.note ? `Transfer fee (${transfer.note})` : "Transfer fee",
      categoryId: feesCategory?.id ?? null,
      occurredAt: transfer.occurredAt,
      excludeFromReport: isWalletExcluded(transfer.walletId),
    };
  }

  // Samakan baris fee dengan keadaan transfer sekarang. Tiga kemungkinan:
  //   ada fee baru + belum ada baris  -> INSERT
  //   ada fee baru + sudah ada baris  -> UPDATE
  //   tidak ada fee (atau bukan transfer lagi) + sudah ada baris -> arsipkan
  async function syncTransferFee(transferId: number, input: TransactionInput, fee: number | null) {
    const hasFee = input.type === "transfer" && fee !== null && fee > 0;
    const existingFeeId = await transactionsDb.findFeeId(db, transferId);
    if (hasFee && existingFeeId === null) {
      await transactionsDb.insertTransaction(db, feeInput(input, fee), { feeForId: transferId });
    } else if (hasFee && existingFeeId !== null) {
      await transactionsDb.updateTransaction(db, existingFeeId, feeInput(input, fee));
    } else if (existingFeeId !== null) {
      await transactionsDb.archiveTransaction(db, existingFeeId);
    }
  }

  // Transfer + fee = dua baris -> satu transaksi database (tidak mungkin tersimpan setengah).
  async function addTransaction(input: TransactionInput, extras: AddTransactionExtras = {}) {
    await db.withTransactionAsync(async () => {
      const id = await transactionsDb.insertTransaction(db, input, { billLink: extras.billLink });
      await syncTransferFee(id, input, extras.fee ?? null);
    });
    extras.onSaved?.();
    await reloadAll();
  }

  async function updateTransaction(id: number, input: TransactionInput, fee: number | null) {
    await db.withTransactionAsync(async () => {
      await transactionsDb.updateTransaction(db, id, input);
      await syncTransferFee(id, input, fee);
    });
    await reloadAll();
  }

  // Menghapus transfer = fee-nya ikut dihapus (fee tanpa transfer tidak masuk akal).
  async function archiveTransaction(id: number) {
    await db.withTransactionAsync(async () => {
      await transactionsDb.archiveTransaction(db, id);
      const feeId = await transactionsDb.findFeeId(db, id);
      if (feeId !== null) await transactionsDb.archiveTransaction(db, feeId);
    });
    await reloadAll();
  }

  // --- Tahap 9 ---
  // Aksi di bawah menulis ke BEBERAPA baris sekaligus. withTransactionAsync = transaksi database:
  // kalau satu query gagal (throw), semua yang sudah ditulis di dalamnya dibatalkan (ROLLBACK).
  // Jadi tidak mungkin ada hutang tanpa transaksinya, atau split bill yang tersimpan setengah.
  // Mirip TransactionScope / SaveChanges() di EF Core.
  // (Bukan withExclusiveTransactionAsync: versi itu membuka koneksi baru, sehingga
  //  PRAGMA foreign_keys = ON tidak berlaku di dalamnya. Lihat docs expo-sqlite.)

  // Catat hutang/piutang baru = 1 baris debts + 1 transaksi pertama.
  async function addDebt(debt: DebtInput, move: DebtMoveInput) {
    await db.withTransactionAsync(async () => {
      const debtId = await debtsDb.insertDebt(db, debt);
      await transactionsDb.insertTransaction(
        db,
        {
          walletId: move.walletId,
          toWalletId: null,
          type: openingType(debt.direction),
          amount: move.amount,
          note: openingNote(debt.direction, debt.personName, debt.note),
          categoryId: null, // hutang tidak berkategori (tidak masuk laporan)
          occurredAt: move.occurredAt,
          excludeFromReport: isWalletExcluded(move.walletId),
        },
        { debtId },
      );
    });
    await reloadAll();
  }

  // Pelunasan (sebagian atau penuh) = 1 transaksi berlawanan arah, terhubung ke hutang yang sama.
  // Kalau bayarnya LEBIH dari sisa, kelebihannya jadi transaksi kedua (lihat OverpayChoice),
  // jadi tetap dibungkus withTransactionAsync.
  async function addDebtPayment(debt: Debt, move: DebtMoveInput, overpay?: OverpayChoice) {
    const { repayment, extra } = splitPayment(debt.remaining, move.amount);
    if (extra > 0 && overpay === undefined) {
      throw new Error("Pembayaran melebihi sisa hutang, tapi pilihan kelebihan belum diisi.");
    }
    const isReceivable = debt.direction === "receivable";

    await db.withTransactionAsync(async () => {
      if (repayment > 0) {
        await transactionsDb.insertTransaction(
          db,
          {
            walletId: move.walletId,
            toWalletId: null,
            type: repaymentType(debt.direction),
            amount: repayment,
            note: repaymentNote(debt.direction, debt.personName),
            categoryId: null,
            occurredAt: move.occurredAt,
            excludeFromReport: isWalletExcluded(move.walletId),
          },
          { debtId: debt.id },
        );
      }
      if (extra === 0) return;

      if (overpay === "keep") {
        // Piutang: dia bayar lebih -> uang masuk ekstra = pemasukan.
        // Hutang:  saya bayar lebih -> uang keluar ekstra = pengeluaran.
        const type = isReceivable ? "income" : "expense";
        const otherCategory = categories.find(
          (category) => category.type === type && category.name === "Other" && !category.isArchived,
        );
        await transactionsDb.insertTransaction(db, {
          walletId: move.walletId,
          toWalletId: null,
          type,
          amount: extra,
          note: isReceivable
            ? `Overpayment from ${debt.personName}`
            : `Overpayment to ${debt.personName}`,
          categoryId: otherCategory?.id ?? null,
          occurredAt: move.occurredAt,
          excludeFromReport: isWalletExcluded(move.walletId),
        });
      } else {
        // Kelebihan akan dikembalikan -> hutang baru arah sebaliknya, uangnya ke dompet yang sama.
        // Piutang dibayar lebih -> saya sekarang BERHUTANG kelebihannya (debt_in).
        const direction = oppositeDirection(debt.direction);
        const note = "Overpayment";
        const newDebtId = await debtsDb.insertDebt(db, {
          personName: debt.personName,
          direction,
          note,
        });
        await transactionsDb.insertTransaction(
          db,
          {
            walletId: move.walletId,
            toWalletId: null,
            type: openingType(direction),
            amount: extra,
            note: openingNote(direction, debt.personName, note),
            categoryId: null,
            occurredAt: move.occurredAt,
            excludeFromReport: isWalletExcluded(move.walletId),
          },
          { debtId: newDebtId },
        );
      }
    });
    await reloadAll();
  }

  // "Paid for someone else" (toggle di form transaksi) = 1 transaksi debt_out.
  // Kalau orang ini masih punya piutang yang belum lunas, debt_out-nya DITAMBAHKAN ke sana:
  // getAllDebts menjumlahkan SEMUA debt_out sebagai principal, jadi sisanya otomatis naik.
  // Kalau tidak ada, dibuat piutang baru (sama seperti addDebt).
  async function addPaidForSomeone(personName: string, move: PaidForSomeoneInput) {
    const existing = findOpenReceivable(debts, personName);
    await db.withTransactionAsync(async () => {
      const debtId =
        existing?.id ??
        (await debtsDb.insertDebt(db, { personName, direction: "receivable", note: move.note }));
      await transactionsDb.insertTransaction(
        db,
        {
          walletId: move.walletId,
          toWalletId: null,
          type: "debt_out",
          amount: move.amount,
          // Pakai nama dari catatan lama kalau ada, supaya penulisannya seragam ("Andi", bukan "andi").
          note: openingNote("receivable", existing?.personName ?? personName, move.note),
          categoryId: null,
          occurredAt: move.occurredAt,
          excludeFromReport: isWalletExcluded(move.walletId),
        },
        { debtId },
      );
    });
    await reloadAll();
  }

  // Dibayari orang lain (kebalikan addPaidForSomeone): teman membelikan barang untuk saya.
  // Disimpan sebagai PASANGAN di dompet yang sama, dalam satu transaksi database:
  //   1. expense  = barangnya (berkategori, masuk laporan & budget), debt_id = hutangnya
  //   2. debt_in  = pokok hutang saya ke orang itu, nominal sama
  // +X dan -X saling menghapus -> saldo dompet tidak berubah, rumus saldo tidak perlu diubah.
  // Pokok hutang hanya menjumlahkan debt_in (lihat getAllDebts), jadi expense-nya tidak ikut terhitung.
  // Kalau masih ada hutang ke orang itu yang belum lunas, ditambahkan ke sana.
  async function addPaidBySomeone(personName: string, input: TransactionInput) {
    const existing = findOpenPayable(debts, personName);
    await db.withTransactionAsync(async () => {
      const debtId =
        existing?.id ??
        (await debtsDb.insertDebt(db, { personName, direction: "payable", note: input.note }));
      // Bukan belanja kartu: uangnya tidak ditagih ke kartu, jadi tanpa bulan tagihan / cicilan.
      await transactionsDb.insertTransaction(
        db,
        { ...input, type: "expense", toWalletId: null, billMonth: null, installmentMonths: 1 },
        { debtId },
      );
      await transactionsDb.insertTransaction(
        db,
        {
          walletId: input.walletId,
          toWalletId: null,
          type: "debt_in",
          amount: input.amount,
          note: paidByNote(existing?.personName ?? personName, input.note),
          categoryId: null,
          occurredAt: input.occurredAt,
          excludeFromReport: false, // debt_* memang tidak masuk laporan
        },
        { debtId },
      );
    });
    await reloadAll();
  }

  // Hapus pasangan "Paid by someone else". Kalau hutangnya jadi kosong (tidak ada transaksi lain),
  // catatan hutangnya ikut diarsipkan, supaya tidak tersisa hutang Rp0.
  async function archivePaidByPair(expenseId: number, debtInId: number, debtId: number) {
    await db.withTransactionAsync(async () => {
      await transactionsDb.archiveTransaction(db, expenseId);
      await transactionsDb.archiveTransaction(db, debtInId);
      const remaining = await transactionsDb.getTransactionsByDebt(db, debtId);
      if (remaining.length === 0) await debtsDb.archiveDebt(db, debtId);
    });
    await reloadAll();
  }

  // Split bill: bagian saya = expense; bagian tiap orang = piutang baru + debt_out.
  // Totalnya keluar dari dompet yang sama, jadi saldo dompet turun sebesar seluruh tagihan.
  async function addSplitBill(split: SplitBillInput) {
    await db.withTransactionAsync(async () => {
      if (split.myShare > 0) {
        await transactionsDb.insertTransaction(db, {
          walletId: split.walletId,
          toWalletId: null,
          type: "expense",
          amount: split.myShare,
          note: split.note,
          categoryId: split.categoryId,
          occurredAt: split.occurredAt,
          excludeFromReport: isWalletExcluded(split.walletId),
        });
      }
      const title = split.note ?? "Split bill";
      for (const person of split.people) {
        const debtId = await debtsDb.insertDebt(db, {
          personName: person.name,
          direction: "receivable",
          note: title,
        });
        await transactionsDb.insertTransaction(
          db,
          {
            walletId: split.walletId,
            toWalletId: null,
            type: "debt_out",
            amount: person.amount,
            note: `${title} (${person.name}'s share)`,
            categoryId: null,
            occurredAt: split.occurredAt,
            excludeFromReport: isWalletExcluded(split.walletId),
          },
          { debtId },
        );
      }
    });
    await reloadAll();
  }

  // Penyesuaian saldo dari form Ubah Dompet. Saldo awal TIDAK diubah; selisihnya dicatat
  // sebagai transaksi biasa, supaya riwayat menjelaskan kenapa saldo berubah.
  // Contoh: saldo 600rb diubah jadi 800rb -> pemasukan "Other" 200rb.
  //         saldo 600rb diubah jadi 500rb -> pengeluaran "Other" 100rb.
  // Update dompet + insert transaksi = satu transaksi database (tidak tersimpan setengah).
  async function updateWalletWithAdjustment(id: number, input: WalletInput, adjustment: number) {
    await db.withTransactionAsync(async () => {
      await walletsDb.updateWallet(db, id, input);
      if (adjustment === 0) return;
      const type = adjustment > 0 ? "income" : "expense";
      const otherCategory = categories.find(
        (category) => category.type === type && category.name === "Other" && !category.isArchived,
      );
      await transactionsDb.insertTransaction(db, {
        walletId: id,
        toWalletId: null,
        type,
        amount: Math.abs(adjustment),
        note: "Balance adjustment",
        categoryId: otherCategory?.id ?? null,
        occurredAt: toDbDateTime(new Date()),
        // Pakai setting exclude yang BARU dari form (mungkin baru saja diubah).
        excludeFromReport: input.excludeFromTotal,
      });
    });
    await reloadAll();
  }

  async function archiveDebt(id: number) {
    // Dua UPDATE (hutang + transaksinya) -> satu transaksi database.
    await db.withTransactionAsync(() => debtsDb.archiveDebt(db, id));
    await reloadAll();
  }

  return (
    <TransactionsContext.Provider
      value={{
        transactions,
        cardCharges,
        isLoading,
        addTransaction,
        updateTransaction,
        archiveTransaction,
        addDebt,
        addDebtPayment,
        addSplitBill,
        addPaidForSomeone,
        addPaidBySomeone,
        archivePaidByPair,
        archiveDebt,
        updateWalletWithAdjustment,
      }}
    >
      {children}
    </TransactionsContext.Provider>
  );
}

export function useTransactions(): TransactionsContextValue {
  const context = useContext(TransactionsContext);
  if (context === null) {
    throw new Error("useTransactions harus dipakai di dalam <TransactionsProvider>");
  }
  return context;
}
