import type { RecurringBill } from "@/types/recurringBill";
import type { Wallet } from "@/types/wallet";

import { buildReminders, reminderTime } from "../reminders";

// Helper: tanggal lokal. month ditulis 1–12 supaya test mudah dibaca.
function date(year: number, month: number, day: number, hour = 0): Date {
  return new Date(year, month - 1, day, hour);
}

function bill(partial: Partial<RecurringBill>): RecurringBill {
  return {
    id: 1,
    name: "Kos",
    amount: 1_000_000,
    dueDay: 10,
    walletId: 1,
    categoryId: null,
    createdAt: "2026-01-01 00:00:00",
    paidPeriods: [],
    isArchived: false,
    ...partial,
  };
}

function card(partial: Partial<Wallet>): Wallet {
  return {
    id: 7,
    name: "BCA CC",
    type: "credit_card",
    initialBalance: 0,
    balance: -1_500_000,
    creditLimit: 10_000_000,
    statementDay: 1,
    dueDay: 20,
    excludeFromTotal: false,
    isArchived: false,
    ...partial,
  };
}

// "Sekarang" = 7 Des 2026 jam 10 pagi.
const now = date(2026, 12, 7, 10);

describe("reminderTime", () => {
  it("1 hari sebelum, jam 08:00", () => {
    expect(reminderTime(date(2026, 12, 10), 1)).toEqual(date(2026, 12, 9, 8));
  });

  it("mundur ke bulan sebelumnya kalau jatuh tempo tanggal 1", () => {
    expect(reminderTime(date(2027, 1, 1), 3)).toEqual(date(2026, 12, 29, 8));
  });
});

describe("buildReminders", () => {
  it("tagihan belum dibayar -> pengingat bulan ini dan bulan depan (60 hari)", () => {
    const result = buildReminders([bill({})], [], now, 1);
    expect(result.map((r) => r.id)).toEqual(["bill-1-2026-12", "bill-1-2027-01"]);
    expect(result[0].fireAt).toEqual(date(2026, 12, 9, 8));
    expect(result[0].title).toBe("Kos due tomorrow");
    expect(result[0].body).toBe("Rp1.000.000 · due 10 Dec 2026");
  });

  it("bulan ini sudah dibayar -> hanya bulan depan", () => {
    const result = buildReminders([bill({ paidPeriods: ["2026-12"] })], [], now, 1);
    expect(result.map((r) => r.id)).toEqual(["bill-1-2027-01"]);
  });

  it("jam pengingat sudah lewat (hari H jam 8, sekarang jam 10) -> dilewati", () => {
    const result = buildReminders([bill({ dueDay: 7 })], [], now, 0);
    expect(result.map((r) => r.id)).toEqual(["bill-1-2027-01"]);
  });

  it("tagihan terlambat (jatuh tempo sudah lewat) -> tidak dijadwalkan untuk bulan itu", () => {
    // Batas 60 hari dari 7 Des = 5 Feb, jadi 3 Jan dan 3 Feb ikut; 3 Des (terlambat) tidak.
    const result = buildReminders([bill({ dueDay: 3 })], [], now, 1);
    expect(result.map((r) => r.id)).toEqual(["bill-1-2027-01", "bill-1-2027-02"]);
  });

  it("tagihan diarsipkan -> tidak ada pengingat", () => {
    expect(buildReminders([bill({ isArchived: true })], [], now, 1)).toEqual([]);
  });

  it("kartu kredit dengan tagihan -> satu pengingat jatuh tempo berikutnya", () => {
    const result = buildReminders([], [card({})], now, 3);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("card-7-2026-12");
    expect(result[0].fireAt).toEqual(date(2026, 12, 17, 8));
    expect(result[0].title).toBe("BCA CC bill due in 3 days");
    expect(result[0].body).toBe("Rp1.500.000 outstanding · due 20 Dec 2026");
  });

  it("kartu kredit lunas / dompet biasa / tanpa tanggal jatuh tempo -> tidak ada pengingat", () => {
    const wallets = [
      card({ balance: 0 }),
      card({ id: 8, type: "bank", balance: -100 }),
      card({ id: 9, dueDay: null }),
    ];
    expect(buildReminders([], wallets, now, 1)).toEqual([]);
  });

  it("hasil diurutkan dari yang paling dekat", () => {
    const result = buildReminders([bill({ dueDay: 25 })], [card({ dueDay: 12 })], now, 1);
    expect(result.map((r) => r.id)).toEqual(["card-7-2026-12", "bill-1-2026-12", "bill-1-2027-01"]);
  });
});
