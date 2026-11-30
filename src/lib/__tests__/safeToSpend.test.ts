import type { RecurringBill } from "@/types/recurringBill";
import type { Wallet } from "@/types/wallet";

import {
  billDueDatesBefore,
  computeSafeToSpend,
  currentBillOccurrence,
  isPaydayOverrideActive,
  nextPayday,
  toPeriod,
} from "../safeToSpend";

// Helper: tanggal lokal tanpa jam. month ditulis 1–12 supaya test mudah dibaca.
function date(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day);
}

// Helper: data dompet/tagihan dengan nilai default, cukup isi yang penting untuk test.
function wallet(partial: Partial<Wallet>): Wallet {
  return {
    id: 1,
    name: "BCA",
    type: "bank",
    initialBalance: 0,
    balance: 0,
    creditLimit: null,
    statementDay: null,
    dueDay: null,
    excludeFromTotal: false,
    isArchived: false,
    ...partial,
  };
}

function bill(partial: Partial<RecurringBill>): RecurringBill {
  return {
    id: 1,
    name: "Kos",
    amount: 1_000_000,
    dueDay: 5,
    walletId: 1,
    categoryId: null,
    createdAt: "2026-01-01 00:00:00", // dibuat lama sebelumnya
    paidPeriods: [],
    isArchived: false,
    ...partial,
  };
}

describe("toPeriod", () => {
  it("bulan ditulis dua digit", () => {
    expect(toPeriod(date(2026, 3, 15))).toBe("2026-03");
    expect(toPeriod(date(2026, 12, 1))).toBe("2026-12");
  });
});

describe("nextPayday", () => {
  it("gajian belum lewat -> bulan ini", () => {
    expect(nextPayday(25, date(2026, 11, 20))).toEqual(date(2026, 11, 25));
  });

  it("hari ini gajian -> bulan depan", () => {
    expect(nextPayday(25, date(2026, 11, 25))).toEqual(date(2026, 12, 25));
  });

  it("gajian sudah lewat -> bulan depan, termasuk ganti tahun", () => {
    expect(nextPayday(25, date(2026, 12, 29))).toEqual(date(2027, 1, 25));
  });

  it("tanggal 31 di bulan pendek -> hari terakhir bulan itu", () => {
    expect(nextPayday(31, date(2027, 2, 10))).toEqual(date(2027, 2, 28));
  });
});

describe("currentBillOccurrence", () => {
  it("belum dibayar, belum jatuh tempo -> bulan ini", () => {
    const result = currentBillOccurrence(bill({ dueDay: 10 }), date(2026, 12, 3));
    expect(result).toEqual({ dueDate: date(2026, 12, 10), period: "2026-12", isOverdue: false });
  });

  it("belum dibayar, jatuh tempo sudah lewat -> terlambat", () => {
    const result = currentBillOccurrence(bill({ dueDay: 5 }), date(2026, 12, 8));
    expect(result.period).toBe("2026-12");
    expect(result.isOverdue).toBe(true);
  });

  it("jatuh tempo hari ini -> belum terlambat", () => {
    const result = currentBillOccurrence(bill({ dueDay: 8 }), date(2026, 12, 8));
    expect(result.isOverdue).toBe(false);
  });

  it("bulan ini sudah dibayar -> bulan depan", () => {
    const result = currentBillOccurrence(
      bill({ dueDay: 5, paidPeriods: ["2026-12"] }),
      date(2026, 12, 8),
    );
    expect(result).toEqual({ dueDate: date(2027, 1, 5), period: "2027-01", isOverdue: false });
  });

  it("bayar dua bulan sekaligus -> lompat dua bulan", () => {
    const result = currentBillOccurrence(
      bill({ dueDay: 5, paidPeriods: ["2026-12", "2027-01"] }),
      date(2026, 12, 8),
    );
    expect(result.period).toBe("2027-02");
  });

  it("dibuat setelah jatuh tempo bulan ini -> mulai bulan depan", () => {
    const result = currentBillOccurrence(
      bill({ dueDay: 5, createdAt: "2026-12-07 03:00:00" }),
      date(2026, 12, 8),
    );
    expect(result.period).toBe("2027-01");
  });
});

describe("computeSafeToSpend", () => {
  const today = date(2026, 12, 1); // gajian tanggal 25 -> 24 hari lagi

  it("tanpa tagihan: semua saldo dibagi sisa hari", () => {
    const result = computeSafeToSpend(
      [wallet({ balance: 2_400_000 }), wallet({ id: 2, type: "cash", balance: 100_000 })],
      [],
      25,
      today,
    );
    expect(result.daysLeft).toBe(24);
    expect(result.spendable).toBe(2_500_000);
    expect(result.safeAmount).toBe(2_500_000);
    expect(result.perDay).toBe(104_166); // dibulatkan ke bawah
  });

  it("dompet excluded tidak dihitung, termasuk tagihan kartu kreditnya", () => {
    const result = computeSafeToSpend(
      [
        wallet({ balance: 1_000_000 }),
        wallet({ id: 2, balance: 5_000_000, excludeFromTotal: true }), // uang kantor
        // Kartu kantor jatuh tempo sebelum gajian, tapi di-exclude -> tidak mengurangi.
        wallet({ id: 3, type: "credit_card", balance: -300_000, dueDay: 10, excludeFromTotal: true }),
      ],
      [],
      25,
      today,
    );
    expect(result.spendable).toBe(1_000_000);
    expect(result.dueItems).toEqual([]);
    expect(result.safeAmount).toBe(1_000_000);
  });

  it("dompet arsip dan kartu kredit tidak dihitung sebagai uang", () => {
    const result = computeSafeToSpend(
      [
        wallet({ balance: 1_000_000 }),
        wallet({ id: 2, balance: 500_000, isArchived: true }),
        wallet({ id: 3, type: "credit_card", balance: -300_000 }), // tanpa jatuh tempo
      ],
      [],
      25,
      today,
    );
    expect(result.spendable).toBe(1_000_000);
    expect(result.totalDue).toBe(0);
  });

  it("tagihan sebelum gajian dikurangi; setelah gajian & sudah dibayar tidak", () => {
    const result = computeSafeToSpend(
      [wallet({ balance: 5_000_000 })],
      [
        bill({ id: 1, name: "Kos", amount: 1_500_000, dueDay: 5 }),
        bill({ id: 2, name: "Netflix", amount: 186_000, dueDay: 28 }), // setelah gajian
        bill({ id: 3, name: "Listrik", amount: 300_000, dueDay: 10, paidPeriods: ["2026-12"] }),
        bill({ id: 4, name: "Lama", amount: 999_000, dueDay: 3, isArchived: true }),
      ],
      25,
      today,
    );
    expect(result.dueItems.map((item) => item.name)).toEqual(["Kos"]);
    expect(result.safeAmount).toBe(3_500_000);
  });

  it("tagihan kartu kredit yang jatuh tempo sebelum gajian ikut dikurangi", () => {
    const result = computeSafeToSpend(
      [
        wallet({ balance: 3_000_000 }),
        wallet({ id: 2, name: "BNI CC", type: "credit_card", balance: -1_200_000, dueDay: 15 }),
        wallet({ id: 3, name: "Mandiri CC", type: "credit_card", balance: -800_000, dueDay: 28 }),
      ],
      [bill({ name: "Kos", amount: 1_000_000, dueDay: 20 })],
      25,
      today,
    );
    // Urut tanggal: BNI CC (15) lalu Kos (20). Mandiri CC jatuh tempo setelah gajian.
    expect(result.dueItems.map((item) => item.name)).toEqual(["BNI CC", "Kos"]);
    expect(result.totalDue).toBe(2_200_000);
    expect(result.safeAmount).toBe(800_000);
  });

  it("uang kurang -> safeAmount minus, perDay 0", () => {
    const result = computeSafeToSpend(
      [wallet({ balance: 500_000 })],
      [bill({ amount: 1_000_000, dueDay: 5 })],
      25,
      today,
    );
    expect(result.safeAmount).toBe(-500_000);
    expect(result.perDay).toBe(0);
  });

  it("dompet tabungan (Tahap 10b) tidak dihitung sebagai uang siap pakai", () => {
    const result = computeSafeToSpend(
      [wallet({ balance: 1_000_000 }), wallet({ id: 2, name: "Jago Liburan", balance: 4_000_000 })],
      [],
      25,
      today,
      [2],
    );
    expect(result.spendable).toBe(1_000_000);
    expect(result.reserved).toBe(4_000_000);
    expect(result.safeAmount).toBe(1_000_000);
  });
});

describe("next payday override (gaji dirapel)", () => {
  const override = date(2027, 1, 25); // gaji Desember dirapel ke 25 Jan

  it("berlaku selama tanggalnya setelah hari ini; di hari H dan sesudahnya tidak", () => {
    expect(isPaydayOverrideActive(override, date(2026, 11, 29))).toBe(true);
    expect(isPaydayOverrideActive(override, date(2027, 1, 24))).toBe(true);
    expect(isPaydayOverrideActive(override, new Date(2027, 0, 25, 9))).toBe(false);
    expect(isPaydayOverrideActive(override, date(2027, 2, 1))).toBe(false);
    expect(isPaydayOverrideActive(null, date(2026, 11, 29))).toBe(false);
  });

  it("nextPayday memakai override yang masih berlaku", () => {
    expect(nextPayday(25, date(2026, 11, 29), override)).toEqual(date(2027, 1, 25));
  });

  it("override yang sudah lewat diabaikan -> gajian biasa", () => {
    expect(nextPayday(25, date(2027, 1, 25), override)).toEqual(date(2027, 2, 25));
  });
});

describe("billDueDatesBefore", () => {
  it("gajian masih 2 bulan lagi -> tagihan bulan depan DAN bulan berikutnya", () => {
    const dates = billDueDatesBefore(
      bill({ dueDay: 5, paidPeriods: ["2026-11"] }),
      date(2026, 11, 29),
      date(2027, 1, 25),
    );
    expect(dates).toEqual([date(2026, 12, 5), date(2027, 1, 5)]);
  });

  it("tagihan bulan ini yang terlambat ikut dihitung, plus bulan-bulan sesudahnya", () => {
    const dates = billDueDatesBefore(bill({ dueDay: 5 }), date(2026, 11, 29), date(2027, 1, 25));
    expect(dates).toEqual([date(2026, 11, 5), date(2026, 12, 5), date(2027, 1, 5)]);
  });

  it("bulan yang sudah dibayar dilewati", () => {
    const dates = billDueDatesBefore(
      bill({ dueDay: 5, paidPeriods: ["2026-11", "2026-12"] }),
      date(2026, 11, 29),
      date(2027, 1, 25),
    );
    expect(dates).toEqual([date(2027, 1, 5)]);
  });

  it("jatuh tempo setelah gajian tidak ikut", () => {
    const dates = billDueDatesBefore(bill({ dueDay: 28 }), date(2026, 12, 1), date(2026, 12, 25));
    expect(dates).toEqual([]);
  });
});

describe("computeSafeToSpend dengan gaji diundur", () => {
  it("dihitung sampai tanggal override, tagihan dua bulan ikut dikurangi", () => {
    const result = computeSafeToSpend(
      [wallet({ balance: 6_000_000 })],
      [bill({ name: "Kos", amount: 1_500_000, dueDay: 5 })],
      25,
      date(2026, 12, 1),
      [],
      date(2027, 1, 25),
    );
    expect(result.isDelayed).toBe(true);
    expect(result.payday).toEqual(date(2027, 1, 25));
    expect(result.daysLeft).toBe(55);
    expect(result.dueItems.map((item) => item.dueDate)).toEqual([
      date(2026, 12, 5),
      date(2027, 1, 5),
    ]);
    expect(result.safeAmount).toBe(3_000_000);
    expect(result.perDay).toBe(54_545); // 3.000.000 / 55, dibulatkan ke bawah
  });

  it("tanpa override: isDelayed false", () => {
    const result = computeSafeToSpend([wallet({ balance: 1 })], [], 25, date(2026, 12, 1));
    expect(result.isDelayed).toBe(false);
  });
});
