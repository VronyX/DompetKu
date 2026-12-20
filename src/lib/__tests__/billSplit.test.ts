import {
  BillItem,
  computeCharges,
  computeSplit,
  formatPercentInput,
  isAssigned,
  keepPeople,
  nameProblem,
  NO_CHARGES,
  parsePercentInput,
  roundPreservingTotal,
  splitUnassignedEvenly,
  summaryText,
  toggleEveryone,
  togglePerson,
  toSplitBillShares,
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

describe("helper layar Who had what?", () => {
  it("togglePerson: pilih lalu batal", () => {
    const once = togglePerson({}, 1, "Me");
    expect(once).toEqual({ 1: { Me: 1 } });
    expect(togglePerson(once, 1, "Me")).toEqual({ 1: {} });
    expect(isAssigned(once, 1)).toBe(true);
    expect(isAssigned(togglePerson(once, 1, "Me"), 1)).toBe(false);
  });

  it("toggleEveryone: porsi yang sudah diatur tetap, lalu dikosongkan", () => {
    const all = toggleEveryone({ 1: { Me: 2 } }, 1, ["Me", "Andi"]);
    expect(all).toEqual({ 1: { Me: 2, Andi: 1 } });
    expect(toggleEveryone(all, 1, ["Me", "Andi"])).toEqual({ 1: {} });
  });

  it("splitUnassignedEvenly hanya mengisi item yang kosong", () => {
    const next = splitUnassignedEvenly({ 1: { Me: 1 } }, items, ["Me", "Andi"]);
    expect(next).toEqual({ 1: { Me: 1 }, 2: { Me: 1, Andi: 1 }, 3: { Me: 1, Andi: 1 } });
  });

  it("keepPeople membuang nama yang sudah dihapus", () => {
    expect(keepPeople({ 1: { Me: 1, Budi: 2 } }, ["Me"])).toEqual({ 1: { Me: 1 } });
  });

  it("parsePercentInput", () => {
    expect(parsePercentInput("7,5")).toBe(7.5);
    expect(parsePercentInput("10")).toBe(10);
    expect(parsePercentInput("")).toBe(0);
    expect(parsePercentInput("abc")).toBeNull();
    expect(parsePercentInput("150")).toBeNull();
    expect(formatPercentInput(7.5)).toBe("7.5");
    expect(formatPercentInput(0)).toBe("");
  });

  it("nameProblem: kosong & dobel (huruf besar-kecil sama saja)", () => {
    expect(nameProblem(" ", ["Me"])).toBe("Enter a name.");
    expect(nameProblem("andi", ["Me", "Andi"])).toBe("andi is already in the list.");
    expect(nameProblem("Budi", ["Me", "Andi"])).toBeNull();
  });

  it("toSplitBillShares: orang pertama = saya, bagian 0 tidak jadi piutang", () => {
    const s = computeSplit(items, ["Me", "Andi", "Budi"], { 1: { Me: 1 }, 2: { Andi: 3 }, 3: { Me: 1 } }, NO_CHARGES);
    expect(toSplitBillShares(s)).toEqual({ myShare: 34_000, people: [{ name: "Andi", amount: 15_000 }] });
  });
});
