import {
  addMonths,
  canGoToNextMonth,
  canGoToPreviousMonth,
  getMonthGrid,
  isDayAllowed,
  withDay,
} from "@/lib/calendar";

describe("getMonthGrid", () => {
  it("starts weeks on Monday", () => {
    // 1 Des 2026 = Selasa -> satu kotak kosong (Senin) di depan.
    const weeks = getMonthGrid({ year: 2026, month: 11 });
    expect(weeks[0]).toEqual([null, 1, 2, 3, 4, 5, 6]);
    expect(weeks[weeks.length - 1]).toEqual([28, 29, 30, 31, null, null, null]);
  });

  it("has no empty cell in front when the 1st is a Monday", () => {
    // 1 Feb 2027 = Senin.
    expect(getMonthGrid({ year: 2027, month: 1 })[0][0]).toBe(1);
  });

  it("puts a Sunday 1st in the last column", () => {
    // 1 Nov 2026 = Minggu.
    expect(getMonthGrid({ year: 2026, month: 10 })[0]).toEqual([null, null, null, null, null, null, 1]);
  });

  it("contains every day of the month exactly once, 7 cells per week", () => {
    const weeks = getMonthGrid({ year: 2028, month: 1 }); // Feb 2028 = kabisat
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    const days = weeks.flat().filter((day) => day !== null);
    expect(days).toEqual(Array.from({ length: 29 }, (_, i) => i + 1));
  });
});

describe("addMonths", () => {
  it("rolls over the year", () => {
    expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(addMonths({ year: 2027, month: 0 }, -1)).toEqual({ year: 2026, month: 11 });
  });
});

describe("isDayAllowed", () => {
  const min = new Date(2026, 11, 8, 15, 0); // jam diabaikan
  const max = new Date(2026, 11, 20, 9, 0);

  it("compares by day, including both ends", () => {
    expect(isDayAllowed(new Date(2026, 11, 8, 0, 0), min, max)).toBe(true);
    expect(isDayAllowed(new Date(2026, 11, 20, 23, 59), min, max)).toBe(true);
    expect(isDayAllowed(new Date(2026, 11, 7), min, max)).toBe(false);
    expect(isDayAllowed(new Date(2026, 11, 21), min, max)).toBe(false);
  });

  it("allows everything without limits", () => {
    expect(isDayAllowed(new Date(1990, 0, 1))).toBe(true);
  });
});

describe("month navigation limits", () => {
  const limit = new Date(2026, 11, 15);

  it("blocks going before the minimum month", () => {
    expect(canGoToPreviousMonth({ year: 2026, month: 11 }, limit)).toBe(false);
    expect(canGoToPreviousMonth({ year: 2027, month: 0 }, limit)).toBe(true);
    expect(canGoToPreviousMonth({ year: 2026, month: 11 })).toBe(true);
  });

  it("blocks going after the maximum month", () => {
    expect(canGoToNextMonth({ year: 2026, month: 11 }, limit)).toBe(false);
    expect(canGoToNextMonth({ year: 2026, month: 10 }, limit)).toBe(true);
  });
});

describe("withDay", () => {
  it("changes the date but keeps the time", () => {
    const base = new Date(2026, 11, 7, 14, 35, 10);
    const result = withDay(base, 2026, 10, 30);
    expect(result).toEqual(new Date(2026, 10, 30, 14, 35, 10));
    expect(base.getDate()).toBe(7); // base tidak ikut berubah
  });

  it("does not overflow when moving from the 31st into a shorter month", () => {
    // setFullYear(year, month, day) sekaligus -> tidak "loncat" ke bulan berikutnya.
    const base = new Date(2026, 11, 31, 8, 0);
    expect(withDay(base, 2027, 1, 28)).toEqual(new Date(2027, 1, 28, 8, 0));
  });
});
