import {
  BillItem,
  computeCharges,
  computeSplit,
  NO_CHARGES,
  roundPreservingTotal,
  summaryText,
} from "../billSplit";

const items: BillItem[] = [
  { id: 1, name: "Nasi Goreng", qty: 1, price: 30_000 },
  { id: 2, name: "Es Teh", qty: 3, price: 5_000 },
  { id: 3, name: "Kerupuk", qty: 1, price: 4_000 },
];

describe("computeCharges", () => {
  it("diskon -> service -> pajak (pajak dari subtotal + service)", () => {
    const b = computeCharges(100_000, 100_000, {
      taxPercent: 10,
      servicePercent: 5,
      taxOnService: true,
      discount: 10_000,
    });
    expect(b.discount).toBe(10_000);
    expect(b.service).toBeCloseTo(4_500);
    expect(b.tax).toBeCloseTo(9_450);
    expect(b.total).toBeCloseTo(103_950);
  });

  it("pajak dari subtotal saja", () => {
    const b = computeCharges(100_000, 100_000, {
      taxPercent: 10,
      servicePercent: 5,
      taxOnService: false,
      discount: 0,
    });
    expect(b.total).toBeCloseTo(115_000);
  });

  it("diskon dibagi sebanding subtotal orang itu", () => {
    const b = computeCharges(25_000, 100_000, { ...NO_CHARGES, discount: 10_000 });
    expect(b.discount).toBeCloseTo(2_500);
  });
});

describe("computeSplit", () => {
  it("porsi tidak rata + item patungan", () => {
    const s = computeSplit(
      items,
      ["Me", "Andi"],
      {
        1: { Me: 1 },
        2: { Me: 1, Andi: 2 }, // Es Teh x3: saya 1, Andi 2
        3: { Me: 1, Andi: 1 }, // Kerupuk patungan
      },
      NO_CHARGES,
    );
    expect(s.people.map((p) => p.total)).toEqual([37_000, 12_000]);
    expect(s.unassigned).toEqual([]);
  });

  it("item yang belum dipilih masuk unassigned", () => {
    const s = computeSplit(items, ["Me"], { 1: { Me: 1 } }, NO_CHARGES);
    expect(s.unassigned.map((it) => it.id)).toEqual([2, 3]);
  });

  it("jumlah semua orang = total tagihan walau ada pecahan", () => {
    const s = computeSplit(
      [{ id: 1, name: "Pizza", qty: 1, price: 100_000 }],
      ["A", "B", "C"],
      { 1: { A: 1, B: 1, C: 1 } },
      { taxPercent: 11, servicePercent: 5, taxOnService: true, discount: 0 },
    );
    const sum = s.people.reduce((total, p) => total + p.total, 0);
    expect(sum).toBe(Math.round(s.bill.total));
    s.people.forEach((p) => expect(Number.isInteger(p.total)).toBe(true));
  });
});

describe("roundPreservingTotal", () => {
  it("sisa rupiah ke pecahan terbesar", () => {
    expect(roundPreservingTotal([33_333.33, 33_333.33, 33_333.34])).toEqual([33_333, 33_333, 33_334]);
  });
});

describe("summaryText", () => {
  it("teks untuk WhatsApp", () => {
    const s = computeSplit(items, ["Me", "Andi"], { 1: { Me: 1 }, 2: { Andi: 3 }, 3: { Me: 1, Andi: 1 } }, NO_CHARGES);
    const text = summaryText(s, "Makan siang");
    expect(text).toContain("*Makan siang*");
    expect(text).toContain("*Me: Rp32.000*");
    expect(text).toContain("• Es Teh x3 (3 portions) Rp15.000");
    expect(text).toContain("• Kerupuk (split 2 ways) Rp2.000");
  });
});
