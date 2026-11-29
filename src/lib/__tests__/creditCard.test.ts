import {
  availableCredit,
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
    expect(formatDaysLeft(0)).toBe("hari ini");
    expect(formatDaysLeft(1)).toBe("besok");
    expect(formatDaysLeft(16)).toBe("16 hari lagi");
  });
});
