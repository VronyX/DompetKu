import type { Debt } from "@/types/debt";

import {
  findOpenPayable,
  findOpenReceivable,
  findPaidByPartner,
  groupByPerson,
  openDebts,
  openingType,
  oppositeDirection,
  paidByNote,
  repaymentType,
  splitPayment,
  totalRemaining,
} from "../debts";

// Helper: data hutang dengan nilai default, cukup isi yang penting untuk test.
function debt(partial: Partial<Debt>): Debt {
  const principal = partial.principal ?? 100_000;
  const paid = partial.paid ?? 0;
  const forgiven = partial.forgiven ?? 0;
  return {
    id: 1,
    personName: "Andi",
    direction: "receivable",
    note: null,
    startedAt: "2026-11-29 05:00:00",
    isArchived: false,
    ...partial,
    principal,
    paid,
    forgiven,
    remaining: principal - paid - forgiven,
  };
}

describe("openingType / repaymentType", () => {
  it("piutang: pinjamkan = debt_out, dilunasi = debt_in", () => {
    expect(openingType("receivable")).toBe("debt_out");
    expect(repaymentType("receivable")).toBe("debt_in");
  });

  it("hutang: pinjam = debt_in, melunasi = debt_out", () => {
    expect(openingType("payable")).toBe("debt_in");
    expect(repaymentType("payable")).toBe("debt_out");
  });
});

describe("openDebts & totalRemaining", () => {
  const debts = [
    debt({ id: 1, principal: 100_000, paid: 40_000 }), // sisa 60rb
    debt({ id: 2, principal: 50_000, paid: 50_000 }), // lunas
    debt({ id: 3, principal: 70_000, isArchived: true }), // dihapus
    debt({ id: 4, direction: "payable", principal: 200_000 }), // hutang saya
    debt({ id: 5, principal: 60_000, paid: 55_000, forgiven: 5_000 }), // diikhlaskan = lunas
  ];

  it("lunas & arsip tidak ikut", () => {
    expect(openDebts(debts).map((d) => d.id)).toEqual([1, 4]);
  });

  it("total sisa per arah", () => {
    expect(totalRemaining(debts, "receivable")).toBe(60_000);
    expect(totalRemaining(debts, "payable")).toBe(200_000);
  });
});

describe("groupByPerson", () => {
  it("menggabungkan nama yang sama (huruf besar/kecil & spasi diabaikan)", () => {
    const groups = groupByPerson([
      debt({ id: 1, personName: "Andi", principal: 50_000 }),
      debt({ id: 2, personName: "Budi", principal: 200_000 }),
      debt({ id: 3, personName: " andi ", principal: 30_000 }),
    ]);
    expect(groups.map((g) => [g.personName, g.total, g.debts.length])).toEqual([
      ["Budi", 200_000, 1],
      ["Andi", 80_000, 2],
    ]);
  });
});

describe("splitPayment", () => {
  it("pas atau kurang: semuanya pelunasan", () => {
    expect(splitPayment(60_000, 60_000)).toEqual({ repayment: 60_000, extra: 0 });
    expect(splitPayment(60_000, 40_000)).toEqual({ repayment: 40_000, extra: 0 });
  });

  it("lebih bayar: kelebihannya dipisah", () => {
    expect(splitPayment(60_000, 70_000)).toEqual({ repayment: 60_000, extra: 10_000 });
  });

  it("sisa sudah 0 / minus: semuanya kelebihan", () => {
    expect(splitPayment(0, 10_000)).toEqual({ repayment: 0, extra: 10_000 });
    expect(splitPayment(-5_000, 10_000)).toEqual({ repayment: 0, extra: 10_000 });
  });
});

describe("oppositeDirection", () => {
  it("piutang <-> hutang", () => {
    expect(oppositeDirection("receivable")).toBe("payable");
    expect(oppositeDirection("payable")).toBe("receivable");
  });
});

describe("findOpenReceivable", () => {
  it("cocok tanpa peduli huruf besar/kecil dan spasi", () => {
    const debts = [debt({ id: 1, personName: "Andi" })];
    expect(findOpenReceivable(debts, " andi ")?.id).toBe(1);
  });

  it("mengabaikan yang lunas, diarsipkan, dan hutang saya (payable)", () => {
    const debts = [
      debt({ id: 1, principal: 50_000, paid: 50_000 }), // lunas
      debt({ id: 2, isArchived: true }), // dihapus
      debt({ id: 3, direction: "payable" }), // saya yang berhutang ke Andi
    ];
    expect(findOpenReceivable(debts, "Andi")).toBeNull();
  });

  it("null kalau belum ada piutang ke orang itu", () => {
    expect(findOpenReceivable([debt({ personName: "Budi" })], "Andi")).toBeNull();
  });

  it("kalau ada beberapa, ambil yang paling lama", () => {
    const debts = [
      debt({ id: 1, startedAt: "2026-12-01 00:00:00" }),
      debt({ id: 2, startedAt: "2026-11-01 00:00:00" }),
    ];
    expect(findOpenReceivable(debts, "Andi")?.id).toBe(2);
  });
});

describe("findOpenPayable", () => {
  it("hanya hutang saya (payable) yang belum lunas", () => {
    const debts = [
      debt({ id: 1, personName: "Andi", direction: "receivable" }),
      debt({ id: 2, personName: "andi", direction: "payable", paid: 100_000 }), // lunas
      debt({ id: 3, personName: "Andi", direction: "payable", startedAt: "2026-12-01 00:00:00" }),
      debt({ id: 4, personName: "Andi", direction: "payable", startedAt: "2026-11-01 00:00:00" }),
    ];
    expect(findOpenPayable(debts, "ANDI")?.id).toBe(4); // yang paling lama
    expect(findOpenPayable(debts, "Budi")).toBeNull();
  });
});

describe("paidByNote", () => {
  it("dengan dan tanpa catatan", () => {
    expect(paidByNote("Andi", "sepatu")).toBe("Paid by Andi (sepatu)");
    expect(paidByNote("Andi", null)).toBe("Paid by Andi");
  });
});

describe("findPaidByPartner", () => {
  const base = {
    walletId: 1,
    amount: 300_000,
    occurredAt: "2026-12-20 05:00:00",
    debtId: 7,
    isArchived: false,
  };
  const expense = { ...base, id: 1, type: "expense" as const };
  const debtIn = { ...base, id: 2, type: "debt_in" as const };
  // Pinjaman uang biasa ke orang yang sama (bukan pasangan): nominal beda.
  const cashBorrow = { ...base, id: 3, type: "debt_in" as const, amount: 50_000 };

  it("menemukan pasangan dari kedua arah", () => {
    const all = [expense, debtIn, cashBorrow];
    expect(findPaidByPartner(expense, all)?.id).toBe(2);
    expect(findPaidByPartner(debtIn, all)?.id).toBe(1);
  });

  it("pinjaman uang biasa tidak punya pasangan", () => {
    expect(findPaidByPartner(cashBorrow, [expense, debtIn, cashBorrow])).toBeNull();
  });

  it("transaksi tanpa debt_id bukan pasangan", () => {
    const plain = { ...expense, debtId: null };
    expect(findPaidByPartner(plain, [plain, debtIn])).toBeNull();
  });
});
