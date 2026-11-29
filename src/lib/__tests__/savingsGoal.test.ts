import { fromDateOnly, goalProgress, monthsUntil, toDateOnly } from "../savingsGoal";

// Helper: tanggal lokal tanpa jam. month ditulis 1–12 supaya test mudah dibaca.
function date(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day);
}

describe("toDateOnly & fromDateOnly", () => {
  test("bolak-balik tanpa bergeser zona waktu", () => {
    expect(toDateOnly(date(2027, 6, 5))).toBe("2027-06-05");
    expect(fromDateOnly("2027-06-05")).toEqual(date(2027, 6, 5));
  });
});

describe("monthsUntil", () => {
  const today = date(2026, 11, 29);

  test("tanggal sama bulan depan = 1 bulan", () => {
    expect(monthsUntil(date(2026, 12, 29), today)).toBe(1);
  });

  test("belum genap sebulan = 0", () => {
    expect(monthsUntil(date(2026, 12, 28), today)).toBe(0);
  });

  test("lintas tahun", () => {
    expect(monthsUntil(date(2027, 6, 30), today)).toBe(7);
  });
});

describe("goalProgress", () => {
  const today = date(2026, 11, 29);

  test("tanpa tenggat: hanya persentase & kekurangan", () => {
    const result = goalProgress(10_000_000, null, 2_500_000, today);
    expect(result).toEqual({
      saved: 2_500_000,
      percent: 25,
      remaining: 7_500_000,
      isReached: false,
      isOverdue: false,
      perMonth: null,
    });
  });

  test("dengan tenggat: kekurangan dibagi sisa bulan, dibulatkan ke atas", () => {
    // 7 bulan lagi, kurang 5.000.000 -> 714.285,7 -> 714.286
    const result = goalProgress(6_000_000, "2027-06-30", 1_000_000, today);
    expect(result.perMonth).toBe(714_286);
  });

  test("tenggat kurang dari sebulan -> dianggap 1 bulan", () => {
    const result = goalProgress(1_000_000, "2026-12-10", 400_000, today);
    expect(result.perMonth).toBe(600_000);
  });

  test("tenggat lewat & belum tercapai", () => {
    const result = goalProgress(1_000_000, "2026-11-01", 400_000, today);
    expect(result.isOverdue).toBe(true);
    expect(result.perMonth).toBeNull();
  });

  test("tercapai (lebih juga boleh) -> sisa 0, tidak terlambat", () => {
    const result = goalProgress(1_000_000, "2026-11-01", 1_200_000, today);
    expect(result.isReached).toBe(true);
    expect(result.remaining).toBe(0);
    expect(result.percent).toBe(120);
    expect(result.isOverdue).toBe(false);
  });

  test("saldo minus dianggap 0", () => {
    const result = goalProgress(1_000_000, null, -50_000, today);
    expect(result.saved).toBe(0);
    expect(result.percent).toBe(0);
  });
});
