import {
  activeInstallments,
  addMonthsToKey,
  availableCredit,
  cardBill,
  defaultBillOffset,
  installmentPortions,
  laterChargesTotal,
  monthsBetween,
  nearestBillMonth,
  toCardCharges,
  upcomingBills,
  daysUntil,
  formatDaysLeft,
  nextDayOfMonth,
  outstandingBill,
} from "../creditCard";

// Helper: tanggal lokal tanpa jam. month ditulis 1–12 supaya test mudah dibaca.
function date(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day);
}

describe("outstandingBill", () => {
  it("saldo minus = tagihan", () => {
    expect(outstandingBill(-1_500_000)).toBe(1_500_000);
  });

  it("saldo 0 atau plus = tidak ada tagihan", () => {
    expect(outstandingBill(0)).toBe(0);
    expect(outstandingBill(200_000)).toBe(0);
  });
});

describe("availableCredit", () => {
  it("limit dikurangi tagihan", () => {
    expect(availableCredit(10_000_000, -1_500_000)).toBe(8_500_000);
  });

  it("kelebihan bayar menambah sisa limit", () => {
    expect(availableCredit(10_000_000, 200_000)).toBe(10_200_000);
  });

  it("bisa minus kalau melebihi limit", () => {
    expect(availableCredit(5_000_000, -5_500_000)).toBe(-500_000);
  });
});

describe("nextDayOfMonth", () => {
  it("tanggal belum lewat -> bulan ini", () => {
    expect(nextDayOfMonth(30, date(2026, 11, 29))).toEqual(date(2026, 11, 30));
  });

  it("tanggal = hari ini -> hari ini", () => {
    expect(nextDayOfMonth(29, date(2026, 11, 29))).toEqual(date(2026, 11, 29));
  });

  it("tanggal sudah lewat -> bulan depan", () => {
    expect(nextDayOfMonth(15, date(2026, 11, 29))).toEqual(date(2026, 12, 15));
  });

  it("pergantian tahun", () => {
    expect(nextDayOfMonth(5, date(2026, 12, 20))).toEqual(date(2027, 1, 5));
  });

  it("tanggal 31 di bulan 30 hari -> hari terakhir", () => {
    expect(nextDayOfMonth(31, date(2026, 11, 10))).toEqual(date(2026, 11, 30));
  });

  it("tanggal 31 di Februari -> 28 Feb (bukan kabisat)", () => {
    expect(nextDayOfMonth(31, date(2027, 2, 1))).toEqual(date(2027, 2, 28));
  });

  it("tanggal 30 di Februari kabisat -> 29 Feb", () => {
    expect(nextDayOfMonth(30, date(2028, 2, 1))).toEqual(date(2028, 2, 29));
  });

  it("hari terakhir Februari sudah lewat -> Maret pakai tanggal aslinya", () => {
    // 28 Feb sudah dipakai sebagai "tanggal 31" Februari; hari ini 28 Feb -> masih hari ini.
    expect(nextDayOfMonth(31, date(2027, 2, 28))).toEqual(date(2027, 2, 28));
    // Bulan berikutnya kembali ke 31.
    expect(nextDayOfMonth(31, date(2027, 3, 1))).toEqual(date(2027, 3, 31));
  });

  it("jam pada hari ini tidak berpengaruh", () => {
    const evening = new Date(2026, 10, 29, 22, 30);
    expect(nextDayOfMonth(29, evening)).toEqual(date(2026, 11, 29));
  });
});

describe("daysUntil", () => {
  it("menghitung hari kalender", () => {
    expect(daysUntil(date(2026, 12, 15), date(2026, 11, 29))).toBe(16);
    expect(daysUntil(date(2026, 11, 29), date(2026, 11, 29))).toBe(0);
  });

  it("jam diabaikan", () => {
    expect(daysUntil(date(2026, 11, 30), new Date(2026, 10, 29, 23, 59))).toBe(1);
  });
});

describe("formatDaysLeft", () => {
  it("label", () => {
    expect(formatDaysLeft(0)).toBe("today");
    expect(formatDaysLeft(1)).toBe("tomorrow");
    expect(formatDaysLeft(16)).toBe("in 16 days");
  });
});

describe("addMonthsToKey", () => {
  it("menambah bulan, termasuk pergantian tahun", () => {
    expect(addMonthsToKey("2026-11", 1)).toBe("2026-12");
    expect(addMonthsToKey("2026-12", 1)).toBe("2027-01");
    expect(addMonthsToKey("2026-12", 14)).toBe("2028-02");
  });
});

describe("installmentPortions", () => {
  it("dibagi rata", () => {
    expect(installmentPortions(300_000, 3)).toEqual([100_000, 100_000, 100_000]);
  });

  it("sisa pembagian masuk cicilan pertama, total tetap sama", () => {
    const portions = installmentPortions(250_000, 3);
    expect(portions).toEqual([83_334, 83_333, 83_333]);
    expect(portions.reduce((a, b) => a + b, 0)).toBe(250_000);
  });

  it("tanpa cicilan = satu potongan", () => {
    expect(installmentPortions(50_000, 1)).toEqual([50_000]);
  });
});

describe("nearestBillMonth", () => {
  it("bulan jatuh tempo berikutnya", () => {
    expect(nearestBillMonth(date(2026, 12, 20), 5)).toBe("2027-01");
    expect(nearestBillMonth(date(2026, 12, 3), 5)).toBe("2026-12");
    expect(nearestBillMonth(date(2026, 12, 5), 5)).toBe("2026-12"); // hari H ikut
  });

  it("tanpa jatuh tempo = bulan tanggal itu", () => {
    expect(nearestBillMonth(date(2026, 12, 20), null)).toBe("2026-12");
  });
});

describe("defaultBillOffset", () => {
  it("cetak tgl 20, jatuh tempo tgl 5", () => {
    expect(defaultBillOffset(date(2026, 12, 10), 20, 5)).toBe(0); // dicetak 20 Des, bayar 5 Jan
    expect(defaultBillOffset(date(2026, 12, 20), 20, 5)).toBe(0); // hari cetak masih ikut
    expect(defaultBillOffset(date(2026, 12, 22), 20, 5)).toBe(1); // dicetak 20 Jan, bayar 5 Feb
  });

  it("cetak tgl 1, jatuh tempo tgl 25 (bulan yang sama)", () => {
    expect(defaultBillOffset(date(2026, 12, 1), 1, 25)).toBe(0); // bayar 25 Des
    expect(defaultBillOffset(date(2026, 12, 10), 1, 25)).toBe(1); // dicetak 1 Jan, bayar 25 Jan
  });

  it("tanpa tanggal cetak / jatuh tempo = tagihan terdekat", () => {
    expect(defaultBillOffset(date(2026, 12, 22), null, 5)).toBe(0);
    expect(defaultBillOffset(date(2026, 12, 22), 20, null)).toBe(0);
  });
});

describe("toCardCharges", () => {
  const base = { walletId: 1, amount: 100, installmentMonths: 1, status: "confirmed", isArchived: false };

  it("hanya expense terkonfirmasi yang punya bulan tagihan", () => {
    const charges = toCardCharges([
      { ...base, type: "expense", billMonth: "2027-01" },
      { ...base, type: "expense", billMonth: null },
      { ...base, type: "income", billMonth: "2027-01" },
      { ...base, type: "expense", billMonth: "2027-01", status: "draft" },
      { ...base, type: "expense", billMonth: "2027-01", isArchived: true },
    ]);
    expect(charges).toEqual([{ walletId: 1, amount: 100, billMonth: "2027-01", installmentMonths: 1 }]);
  });
});

describe("laterChargesTotal", () => {
  it("hanya potongan setelah bulan tagihan sekarang", () => {
    const charges = [
      { walletId: 1, amount: 300_000, billMonth: "2027-01", installmentMonths: 3 },
      { walletId: 1, amount: 50_000, billMonth: "2027-02", installmentMonths: 1 },
      { walletId: 1, amount: 70_000, billMonth: "2026-12", installmentMonths: 1 },
    ];
    // Jan: 100rb cicilan (due now). Feb + Mar cicilan (200rb) + 50rb = later.
    expect(laterChargesTotal(charges, "2027-01")).toBe(250_000);
  });
});

describe("cardBill", () => {
  const card = { id: 1, dueDay: 5 };
  const installment = [{ walletId: 1, amount: 300_000, billMonth: "2027-01", installmentMonths: 3 }];

  it("cicilan 3x: yang ditagih sekarang hanya 1 potongan", () => {
    const bill = cardBill({ ...card, balance: -300_000 }, installment, date(2026, 12, 20));
    expect(bill.dueNow).toBe(100_000);
    expect(bill.later).toBe(200_000);
    expect(bill.dueDate).toEqual(date(2027, 1, 5));
  });

  it("setelah jatuh tempo Jan lewat, potongan Feb jadi due now", () => {
    // Cicilan Jan sudah dibayar (saldo naik 100rb).
    const bill = cardBill({ ...card, balance: -200_000 }, installment, date(2027, 1, 6));
    expect(bill.dueNow).toBe(100_000);
    expect(bill.later).toBe(100_000);
  });

  it("belanja biasa (tanpa bulan tagihan) ikut tagihan terdekat", () => {
    const bill = cardBill({ ...card, balance: -350_000 }, installment, date(2026, 12, 20));
    expect(bill.dueNow).toBe(150_000);
    expect(bill.later).toBe(200_000);
  });

  it("sudah bayar duluan: due now 0, tidak minus", () => {
    const bill = cardBill({ ...card, balance: -150_000 }, installment, date(2026, 12, 20));
    expect(bill.dueNow).toBe(0);
    expect(bill.later).toBe(150_000);
  });

  it("hanya belanja kartu ini yang dihitung", () => {
    const other = [{ ...installment[0], walletId: 2 }];
    const bill = cardBill({ ...card, balance: -300_000 }, other, date(2026, 12, 20));
    expect(bill.dueNow).toBe(300_000);
  });

  it("tanpa jatuh tempo: dueDate null", () => {
    const bill = cardBill({ id: 1, dueDay: null, balance: -100_000 }, [], date(2026, 12, 20));
    expect(bill).toEqual({ dueNow: 100_000, later: 0, dueDate: null });
  });
});

describe("monthsBetween", () => {
  it("menghitung selisih bulan lintas tahun", () => {
    expect(monthsBetween("2026-12", "2027-02")).toBe(2);
    expect(monthsBetween("2027-02", "2026-12")).toBe(-2);
  });
});

describe("upcomingBills", () => {
  const card = { id: 1, dueDay: 5 };
  const charges = [
    { walletId: 1, amount: 300_000, billMonth: "2027-01", installmentMonths: 3 },
    { walletId: 1, amount: 50_000, billMonth: "2027-02", installmentMonths: 1 },
  ];

  it("tagihan terdekat + potongan per bulan berikutnya", () => {
    // Utang 400rb = cicilan 300rb + "next month" 50rb + belanja biasa 50rb.
    const bills = upcomingBills({ ...card, balance: -400_000 }, charges, date(2026, 12, 20));
    expect(bills).toEqual([
      { month: "2027-01", dueDate: date(2027, 1, 5), amount: 150_000 },
      { month: "2027-02", dueDate: date(2027, 2, 5), amount: 150_000 },
      { month: "2027-03", dueDate: date(2027, 3, 5), amount: 100_000 },
    ]);
  });

  it("bayar duluan mengurangi bulan terdekat dulu", () => {
    // Utang tinggal 180rb: Jan lunas, Feb kurang 80rb, Mar 100rb.
    const bills = upcomingBills({ ...card, balance: -180_000 }, charges, date(2026, 12, 20));
    expect(bills).toEqual([
      { month: "2027-02", dueDate: date(2027, 2, 5), amount: 80_000 },
      { month: "2027-03", dueDate: date(2027, 3, 5), amount: 100_000 },
    ]);
  });

  it("tanpa utang = kosong", () => {
    expect(upcomingBills({ ...card, balance: 0 }, [], date(2026, 12, 20))).toEqual([]);
  });
});

describe("activeInstallments", () => {
  const base = {
    walletId: 1,
    type: "expense",
    note: "Shoes",
    categoryId: null,
    status: "confirmed",
    isArchived: false,
  };

  it("cicilan ke berapa, belum mulai, dan yang sudah selesai", () => {
    const list = activeInstallments(
      [
        { ...base, id: 1, amount: 300_000, billMonth: "2027-01", installmentMonths: 3 },
        { ...base, id: 2, amount: 1_200_000, billMonth: "2027-02", installmentMonths: 12 },
        { ...base, id: 3, amount: 200_000, billMonth: "2026-10", installmentMonths: 2 }, // selesai Nov
        { ...base, id: 4, amount: 100_000, billMonth: "2027-01", installmentMonths: 1 }, // bukan cicilan
        { ...base, id: 5, amount: 300_000, billMonth: "2027-01", installmentMonths: 3, walletId: 2 },
      ],
      1,
      5,
      date(2026, 12, 20), // tagihan terdekat = Jan 2027
    );
    expect(list.map((i) => i.transactionId)).toEqual([1, 2]);
    expect(list[0]).toMatchObject({ current: 1, perMonth: 100_000, lastMonth: "2027-03" });
    expect(list[1]).toMatchObject({ current: 0, perMonth: 100_000, lastMonth: "2028-01" });
  });

  it("bulan terakhir masih tampil, setelah itu hilang", () => {
    const shoes = [{ ...base, id: 1, amount: 300_000, billMonth: "2027-01", installmentMonths: 3 }];
    expect(activeInstallments(shoes, 1, 5, date(2027, 3, 1))[0].current).toBe(3);
    expect(activeInstallments(shoes, 1, 5, date(2027, 3, 6))).toEqual([]);
  });
});
