import { toDbDateTime } from "@/lib/dates";
import {
  groupByDay,
  groupByMonth,
  listMonths,
  monthKey,
  nextMonthKey,
  sumIncomeExpense,
} from "@/lib/transactionMonths";
import type { Transaction, TransactionType } from "@/types/transaction";

let nextId = 1;
// Transaksi contoh. Tanggal ditulis dalam waktu LOKAL, lalu diubah ke format database (UTC).
function tx(
  local: Date,
  type: TransactionType = "expense",
  amount = 10000,
  status: Transaction["status"] = "confirmed",
): Transaction {
  return {
    id: nextId++,
    walletId: 1,
    toWalletId: null,
    type,
    amount,
    note: null,
    categoryId: null,
    occurredAt: toDbDateTime(local),
    debtId: null,
    status,
    excludeFromReport: false,
    feeForId: null,
    billMonth: null,
    installmentMonths: 1,
    isArchived: false,
  };
}

describe("monthKey / nextMonthKey", () => {
  it("formats month with leading zero", () => {
    expect(monthKey(new Date(2026, 0, 15))).toBe("2026-01");
  });
  it("rolls December over to January", () => {
    expect(nextMonthKey("2026-12")).toBe("2027-01");
    expect(nextMonthKey("2026-03")).toBe("2026-04");
  });
});

describe("listMonths", () => {
  const today = new Date(2026, 10, 29); // 29 Nov 2026

  it("returns only the current month when there are no transactions", () => {
    expect(listMonths([], today)).toEqual(["2026-11"]);
  });

  it("includes empty months between the oldest transaction and today", () => {
    const transactions = [tx(new Date(2026, 10, 1)), tx(new Date(2026, 7, 20))];
    expect(listMonths(transactions, today)).toEqual(["2026-08", "2026-09", "2026-10", "2026-11"]);
  });

  it("crosses a year boundary", () => {
    expect(listMonths([tx(new Date(2025, 11, 31))], new Date(2026, 0, 2))).toEqual([
      "2025-12",
      "2026-01",
    ]);
  });
});

describe("groupByMonth", () => {
  it("uses the local month, not UTC", () => {
    // 1 Des 01:00 lokal: di UTC (untuk zona WIB) masih 30 Nov, tapi harus masuk Desember.
    const early = tx(new Date(2026, 11, 1, 1, 0));
    const groups = groupByMonth([early]);
    expect(Object.keys(groups)).toEqual(["2026-12"]);
  });

  it("keeps input order inside a month", () => {
    const a = tx(new Date(2026, 10, 20));
    const b = tx(new Date(2026, 10, 5));
    const c = tx(new Date(2026, 9, 5));
    const groups = groupByMonth([a, b, c]);
    expect(groups["2026-11"]).toEqual([a, b]);
    expect(groups["2026-10"]).toEqual([c]);
  });
});

describe("groupByDay", () => {
  it("groups consecutive transactions of the same day", () => {
    const a = tx(new Date(2026, 10, 20, 19));
    const b = tx(new Date(2026, 10, 20, 8));
    const c = tx(new Date(2026, 10, 18, 12));
    expect(groupByDay([a, b, c])).toEqual([
      { day: "2026-11-20", data: [a, b] },
      { day: "2026-11-18", data: [c] },
    ]);
  });
});

describe("sumIncomeExpense", () => {
  it("counts only confirmed income and expense", () => {
    const transactions = [
      tx(new Date(2026, 10, 1), "income", 5_000_000),
      tx(new Date(2026, 10, 2), "expense", 25_000),
      tx(new Date(2026, 10, 3), "transfer", 1_000_000),
      tx(new Date(2026, 10, 4), "debt_out", 50_000),
      tx(new Date(2026, 10, 5), "expense", 99_000, "draft"),
    ];
    expect(sumIncomeExpense(transactions)).toEqual({ income: 5_000_000, expense: 25_000 });
  });

  it("skips transactions excluded from reports", () => {
    const transactions = [
      tx(new Date(2026, 10, 1), "expense", 25_000),
      { ...tx(new Date(2026, 10, 2), "expense", 8_000_000), excludeFromReport: true }, // beli HP dari tabungan
      { ...tx(new Date(2026, 10, 3), "income", 500_000), excludeFromReport: true }, // reimburse kantor
    ];
    expect(sumIncomeExpense(transactions)).toEqual({ income: 0, expense: 25_000 });
  });
});
