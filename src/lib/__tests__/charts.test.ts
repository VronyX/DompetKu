import { barHeight, donutSegments, formatCompact, topCategories } from "@/lib/charts";

describe("topCategories", () => {
  it("returns nothing when there is no spending", () => {
    expect(topCategories([])).toEqual([]);
  });

  it("folds categories after the top N into Others", () => {
    const totals = [
      { categoryId: 1, name: "Food", total: 400 },
      { categoryId: 2, name: "Transport", total: 300 },
      { categoryId: 3, name: "Bills", total: 150 },
      { categoryId: 4, name: "Fun", total: 100 },
      { categoryId: 5, name: "Gifts", total: 50 },
    ];
    const slices = topCategories(totals, 3);
    expect(slices.map((slice) => slice.label)).toEqual(["Food", "Transport", "Bills", "Others"]);
    expect(slices[3]).toMatchObject({ total: 150, percent: 15, isOther: true });
    expect(slices[0].percent).toBe(40);
  });

  it("does not create Others for a single leftover category", () => {
    const totals = [
      { categoryId: 1, name: "Food", total: 70 },
      { categoryId: 2, name: "Fun", total: 30 },
    ];
    expect(topCategories(totals, 1).map((slice) => slice.label)).toEqual(["Food", "Fun"]);
  });

  it("labels expenses without a category", () => {
    expect(topCategories([{ categoryId: null, name: null, total: 10 }])[0]).toMatchObject({
      key: "none",
      label: "Uncategorized",
      percent: 100,
    });
  });
});

describe("donutSegments", () => {
  it("splits the circumference by share and chains the offsets", () => {
    expect(donutSegments([1, 1, 2], 100)).toEqual([
      { length: 25, offset: 0 },
      { length: 25, offset: 25 },
      { length: 50, offset: 50 },
    ]);
  });

  it("subtracts the gap from every slice", () => {
    expect(donutSegments([1, 1], 100, 2)).toEqual([
      { length: 48, offset: 0 },
      { length: 48, offset: 50 },
    ]);
  });

  it("draws a single slice as a full ring without a gap", () => {
    expect(donutSegments([5], 100, 2)).toEqual([{ length: 100, offset: 0 }]);
  });
});

describe("barHeight", () => {
  it("scales against the max value", () => {
    expect(barHeight(50, 100, 120)).toBe(60);
  });
  it("keeps tiny values visible and zero at zero", () => {
    expect(barHeight(1, 1_000_000, 120)).toBe(2);
    expect(barHeight(0, 100, 120)).toBe(0);
    expect(barHeight(10, 0, 120)).toBe(0);
  });
});

describe("formatCompact", () => {
  it("shortens big numbers", () => {
    expect(formatCompact(1_500_000)).toBe("1.5M");
    expect(formatCompact(5_000_000)).toBe("5M");
    expect(formatCompact(250_000)).toBe("250K");
    expect(formatCompact(2_000_000_000)).toBe("2B");
    expect(formatCompact(900)).toBe("900");
  });
});
