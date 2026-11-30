import { shouldPromptSalary } from "../salary";

// Gajian tanggal 25. Bulan di Date dimulai dari 0: 10 = November.
describe("shouldPromptSalary", () => {
  const payday = 25;

  test("belum atur tanggal gajian -> tidak muncul", () => {
    expect(shouldPromptSalary(null, new Date(2026, 10, 25), null)).toBe(false);
  });

  test("hari gajian, belum dicatat -> muncul", () => {
    expect(shouldPromptSalary(payday, new Date(2026, 10, 25, 9), null)).toBe(true);
  });

  test("masih 7 hari pertama -> muncul; hari ke-8 -> tidak", () => {
    expect(shouldPromptSalary(payday, new Date(2026, 11, 1), null)).toBe(true); // 1 Des
    expect(shouldPromptSalary(payday, new Date(2026, 11, 2), null)).toBe(false); // 2 Des
  });

  test("sebelum gajian -> tidak muncul", () => {
    expect(shouldPromptSalary(payday, new Date(2026, 10, 20), null)).toBe(false);
  });

  test("sudah dicatat di siklus ini -> tidak muncul", () => {
    const recorded = new Date(2026, 10, 25, 8);
    expect(shouldPromptSalary(payday, new Date(2026, 10, 26), recorded)).toBe(false);
  });

  test("gaji masuk lebih awal (3 hari sebelum) tetap dianggap sudah dicatat", () => {
    const recorded = new Date(2026, 10, 22);
    expect(shouldPromptSalary(payday, new Date(2026, 10, 25), recorded)).toBe(false);
  });

  test("gaji terakhir dari bulan lalu -> muncul", () => {
    const lastMonth = new Date(2026, 9, 25);
    expect(shouldPromptSalary(payday, new Date(2026, 10, 25), lastMonth)).toBe(true);
  });
});

describe("shouldPromptSalary dengan gaji diundur", () => {
  const payday = 25;
  const override = new Date(2027, 0, 25); // gaji Desember dirapel ke 25 Jan

  it("tidak muncul di awal siklus Desember selama override berlaku", () => {
    expect(shouldPromptSalary(payday, new Date(2026, 11, 26), null, override)).toBe(false);
  });

  it("muncul lagi mulai tanggal override", () => {
    expect(shouldPromptSalary(payday, new Date(2027, 0, 25, 9), null, override)).toBe(true);
  });
});
