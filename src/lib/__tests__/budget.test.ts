import {
  budgetStatus,
  currentBudgetPeriod,
  lastDayOfPeriod,
  remainingPerDay,
  usedPercent,
} from "../budget";

// Helper: tanggal lokal tanpa jam. month ditulis 1–12 supaya test mudah dibaca.
function date(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day);
}

describe("currentBudgetPeriod", () => {
  test("tanpa tanggal gajian -> bulan kalender", () => {
    const period = currentBudgetPeriod(null, date(2026, 11, 29));
    expect(period.start).toEqual(date(2026, 11, 1));
    expect(period.end).toEqual(date(2026, 12, 1));
  });

  test("bulan kalender Desember -> berakhir 1 Januari tahun depan", () => {
    const period = currentBudgetPeriod(null, date(2026, 12, 15));
    expect(period.end).toEqual(date(2027, 1, 1));
  });

  test("setelah gajian -> mulai gajian bulan ini", () => {
    const period = currentBudgetPeriod(25, date(2026, 11, 29));
    expect(period.start).toEqual(date(2026, 11, 25));
    expect(period.end).toEqual(date(2026, 12, 25));
  });

  test("sebelum gajian -> mulai gajian bulan lalu", () => {
    const period = currentBudgetPeriod(25, date(2026, 12, 10));
    expect(period.start).toEqual(date(2026, 11, 25));
    expect(period.end).toEqual(date(2026, 12, 25));
  });

  test("tepat di hari gajian -> periode baru dimulai hari ini", () => {
    const period = currentBudgetPeriod(25, date(2026, 12, 25));
    expect(period.start).toEqual(date(2026, 12, 25));
    expect(period.end).toEqual(date(2027, 1, 25));
  });

  test("Januari sebelum gajian -> mulai Desember tahun lalu", () => {
    const period = currentBudgetPeriod(25, date(2027, 1, 5));
    expect(period.start).toEqual(date(2026, 12, 25));
    expect(period.end).toEqual(date(2027, 1, 25));
  });

  test("gajian tanggal 31 di bulan pendek -> pakai hari terakhir bulan", () => {
    // 28 Feb 2027 = "tanggal 31" versi Februari, jadi periode baru sudah mulai.
    const period = currentBudgetPeriod(31, date(2027, 2, 28));
    expect(period.start).toEqual(date(2027, 2, 28));
    expect(period.end).toEqual(date(2027, 3, 31));
  });

  test("gajian tanggal 31, pertengahan Februari -> mulai 31 Januari", () => {
    const period = currentBudgetPeriod(31, date(2027, 2, 10));
    expect(period.start).toEqual(date(2027, 1, 31));
    expect(period.end).toEqual(date(2027, 2, 28));
  });

  test("jam di hari ini tidak berpengaruh", () => {
    const period = currentBudgetPeriod(25, new Date(2026, 10, 29, 23, 59));
    expect(period.start).toEqual(date(2026, 11, 25));
  });
});

describe("lastDayOfPeriod", () => {
  test("sehari sebelum end", () => {
    expect(lastDayOfPeriod(currentBudgetPeriod(25, date(2026, 11, 29)))).toEqual(
      date(2026, 12, 24),
    );
    expect(lastDayOfPeriod(currentBudgetPeriod(null, date(2026, 11, 29)))).toEqual(
      date(2026, 11, 30),
    );
  });
});

describe("usedPercent & budgetStatus", () => {
  test("persentase dibulatkan ke bawah", () => {
    expect(usedPercent(0, 1_000_000)).toBe(0);
    expect(usedPercent(333_333, 1_000_000)).toBe(33);
    expect(usedPercent(1_500_000, 1_000_000)).toBe(150);
  });

  test("status: aman, hampir habis, lewat", () => {
    expect(budgetStatus(799_999, 1_000_000)).toBe("safe");
    expect(budgetStatus(800_000, 1_000_000)).toBe("warning");
    expect(budgetStatus(1_000_000, 1_000_000)).toBe("warning"); // pas habis belum "lewat"
    expect(budgetStatus(1_000_001, 1_000_000)).toBe("over");
  });
});

describe("remainingPerDay", () => {
  test("sisa dibagi hari, dibulatkan ke bawah", () => {
    expect(remainingPerDay(400_000, 1_000_000, 7)).toBe(85_714);
  });

  test("sudah habis atau lewat -> 0", () => {
    expect(remainingPerDay(1_000_000, 1_000_000, 5)).toBe(0);
    expect(remainingPerDay(1_200_000, 1_000_000, 5)).toBe(0);
  });
});
