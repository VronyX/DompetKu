import { computeMyShare, splitEvenly } from "../splitBill";

describe("splitEvenly", () => {
  it("membagi rata kalau habis dibagi", () => {
    expect(splitEvenly(300_000, 3)).toEqual([100_000, 100_000, 100_000]);
  });

  it("sisa pembagian masuk ke bagian saya (index 0)", () => {
    expect(splitEvenly(100_000, 3)).toEqual([33_334, 33_333, 33_333]);
    expect(splitEvenly(10, 4)).toEqual([4, 2, 2, 2]);
  });

  it("jumlah hasil selalu sama dengan total", () => {
    const shares = splitEvenly(123_457, 7);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(123_457);
    shares.forEach((share) => expect(Number.isInteger(share)).toBe(true));
  });

  it("satu orang = semuanya", () => {
    expect(splitEvenly(50_000, 1)).toEqual([50_000]);
  });

  it("input tidak masuk akal -> kosong", () => {
    expect(splitEvenly(50_000, 0)).toEqual([]);
    expect(splitEvenly(0, 3)).toEqual([]);
  });
});

describe("computeMyShare", () => {
  it("total dikurangi bagian orang lain", () => {
    expect(computeMyShare(300_000, [120_000, 80_000])).toBe(100_000);
  });

  it("0 kalau saya hanya menalangi", () => {
    expect(computeMyShare(100_000, [100_000])).toBe(0);
  });

  it("negatif kalau bagian orang lain melebihi total", () => {
    expect(computeMyShare(100_000, [60_000, 60_000])).toBe(-20_000);
  });
});
