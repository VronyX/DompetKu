import {
  AJAIB_FEES,
  breakEvenPrice,
  buildBuyPlan,
  formatAvgPrice,
  getTickSize,
  lotsNeededForTarget,
  roundUpToTick,
  simulateBuy,
} from "../averageDown";

describe("simulateBuy", () => {
  it("menghitung average baru setelah beli di harga lebih rendah", () => {
    // 10 lot @1.000 + 10 lot @800 → average 900
    const result = simulateBuy({ lots: 10, avgPrice: 1000 }, 800, 10);
    expect(result).toEqual({ lots: 20, avgPrice: 900, totalCost: 1_800_000 });
  });

  it("bisa mulai dari posisi kosong", () => {
    const result = simulateBuy({ lots: 0, avgPrice: 0 }, 500, 5);
    expect(result).toEqual({ lots: 5, avgPrice: 500, totalCost: 250_000 });
  });

  it("average boleh desimal, totalCost tetap rupiah utuh", () => {
    // 3 lot @1.000 + 1 lot @999 = 399.900 / 400 lembar = 999,75
    const result = simulateBuy({ lots: 3, avgPrice: 1000 }, 999, 1);
    expect(result.avgPrice).toBeCloseTo(999.75);
    expect(result.totalCost).toBe(399_900);

    const rounded = simulateBuy({ lots: 1, avgPrice: 1234.567 }, 1000, 0);
    expect(rounded.totalCost).toBe(123_457);
  });

  it("menolak input yang tidak valid", () => {
    expect(() => simulateBuy({ lots: 10, avgPrice: 1000 }, 800, 1.5)).toThrow();
    expect(() => simulateBuy({ lots: 10, avgPrice: 1000 }, 800, -1)).toThrow();
    expect(() => simulateBuy({ lots: 10, avgPrice: 1000 }, 0, 1)).toThrow();
  });
});

describe("lotsNeededForTarget", () => {
  const position = { lots: 10, avgPrice: 1000 };

  it("menghitung lot pas", () => {
    expect(lotsNeededForTarget(position, 800, 900)).toBe(10);
    expect(lotsNeededForTarget(position, 800, 850)).toBe(30);
  });

  it("membulatkan ke atas kalau hasilnya tidak pas", () => {
    // 3 lot → average 953,8 (belum sampai), 4 lot → 942,9 (sudah)
    expect(lotsNeededForTarget(position, 800, 950)).toBe(4);
  });

  it("hasil 0 kalau average sudah di bawah/sama dengan target", () => {
    expect(lotsNeededForTarget(position, 800, 1000)).toBe(0);
    expect(lotsNeededForTarget(position, 800, 1100)).toBe(0);
  });

  it("null kalau target mustahil (harga beli tidak di bawah target)", () => {
    expect(lotsNeededForTarget(position, 900, 900)).toBeNull();
    expect(lotsNeededForTarget(position, 950, 900)).toBeNull();
  });
});

describe("buildBuyPlan", () => {
  it("menghitung posisi setelah setiap langkah", () => {
    const plan = buildBuyPlan({ lots: 10, avgPrice: 1000 }, [
      { price: 900, lots: 10 },
      { price: 800, lots: 20 },
    ]);

    expect(plan).toEqual([
      {
        price: 900,
        lots: 10,
        cost: 900_000,
        totalLots: 20,
        avgPrice: 950,
        totalCost: 1_900_000,
      },
      {
        price: 800,
        lots: 20,
        cost: 1_600_000,
        totalLots: 40,
        avgPrice: 875,
        totalCost: 3_500_000,
      },
    ]);
  });

  it("rencana kosong menghasilkan array kosong", () => {
    expect(buildBuyPlan({ lots: 10, avgPrice: 1000 }, [])).toEqual([]);
  });
});

describe("fraksi harga BEI", () => {
  it("getTickSize sesuai rentang harga", () => {
    expect(getTickSize(150)).toBe(1);
    expect(getTickSize(200)).toBe(2);
    expect(getTickSize(1000)).toBe(5);
    expect(getTickSize(2000)).toBe(10);
    expect(getTickSize(5000)).toBe(25);
  });

  it("roundUpToTick membulatkan ke atas", () => {
    expect(roundUpToTick(199.5)).toBe(200);
    expect(roundUpToTick(251)).toBe(252);
    expect(roundUpToTick(1502)).toBe(1505);
    expect(roundUpToTick(1505)).toBe(1505); // sudah kelipatan → tetap
    expect(roundUpToTick(2001)).toBe(2010);
  });
});

describe("breakEvenPrice", () => {
  it("tanpa fee, BEP = average", () => {
    const result = breakEvenPrice(
      { lots: 10, avgPrice: 1000 },
      { buyFeePercent: 0, sellFeePercent: 0 },
    );
    expect(result).toEqual({ exactPrice: 1000, orderPrice: 1000 });
  });

  it("dengan fee Ajaib", () => {
    // 1.000 × 1,0015 / 0,9975 ≈ 1.004,01 → fraksi 5 → 1.005
    const result = breakEvenPrice({ lots: 10, avgPrice: 1000 }, AJAIB_FEES);
    expect(result.exactPrice).toBeCloseTo(1004.01, 2);
    expect(result.orderPrice).toBe(1005);
  });

  it("memakai fraksi rentang harga BEP, bukan rentang average", () => {
    // 4.990 → BEP ≈ 5.009,96 (rentang ≥5.000, fraksi 25) → 5.025
    const result = breakEvenPrice({ lots: 1, avgPrice: 4990 }, AJAIB_FEES);
    expect(result.orderPrice).toBe(5025);
  });
});

describe("formatAvgPrice", () => {
  test("titik ribuan, maks 1 desimal dengan koma", () => {
    expect(formatAvgPrice(9000)).toBe("9.000");
    expect(formatAvgPrice(1234.56)).toBe("1.234,6");
    expect(formatAvgPrice(150)).toBe("150");
  });
});
