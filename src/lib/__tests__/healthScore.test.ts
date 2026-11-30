import { computeHealthScore, gradeFor, last30Days, netWorth, type HealthInput } from "../healthScore";

// Helper: kondisi "sempurna", tiap test cukup mengubah yang penting.
function input(partial: Partial<HealthInput>): HealthInput {
  return {
    income: 10_000_000,
    expense: 7_000_000, // sisa 30%
    salary: null,
    liquidCash: 50_000_000,
    emergencyFund: 42_000_000, // 6 bulan pengeluaran
    debtTotal: 0,
    budgetCount: 2,
    budgetOverCount: 0,
    billCount: 3,
    billOverdueCount: 0,
    ...partial,
  };
}

function componentScore(result: ReturnType<typeof computeHealthScore>, key: string) {
  return result.components.find((component) => component.key === key)?.score;
}

describe("last30Days", () => {
  test("30 hari termasuk hari ini, end = besok 00:00", () => {
    const range = last30Days(new Date(2026, 10, 29, 15, 30));
    expect(range.start).toEqual(new Date(2026, 9, 31));
    expect(range.end).toEqual(new Date(2026, 10, 30));
  });
});

describe("computeHealthScore", () => {
  test("semua target tercapai -> 100, Sehat", () => {
    const result = computeHealthScore(input({}));
    expect(result.score).toBe(100);
    expect(result.grade).toBe("Healthy");
    expect(result.components.every((component) => component.tip === null)).toBe(true);
  });

  test("rasio menabung: 10% dari target 20% -> 50; minus -> 0", () => {
    expect(componentScore(computeHealthScore(input({ expense: 9_000_000 })), "savings")).toBe(50);
    expect(componentScore(computeHealthScore(input({ expense: 12_000_000 })), "savings")).toBe(0);
  });

  test("rasio menabung: belum ada pemasukan tercatat -> pakai gaji", () => {
    const result = computeHealthScore(input({ income: 0, salary: 10_000_000, expense: 9_000_000 }));
    expect(componentScore(result, "savings")).toBe(50);
  });

  test("hutang: kalau gaji diisi, dibandingkan dengan gaji (bukan pemasukan 30 hari)", () => {
    // Pemasukan 30 hari 20jt (mis. ada bonus), gaji 10jt, hutang 5jt -> 50% gaji -> 50.
    const result = computeHealthScore(
      input({ income: 20_000_000, salary: 10_000_000, debtTotal: 5_000_000 }),
    );
    expect(componentScore(result, "debt")).toBe(50);
  });

  test("dana darurat: 3 bulan dari target 6 -> 50", () => {
    const result = computeHealthScore(input({ emergencyFund: 21_000_000 }));
    expect(componentScore(result, "emergency")).toBe(50);
  });

  test("dana darurat belum ditandai: pakai semua uang tunai + tip untuk menandai", () => {
    const result = computeHealthScore(input({ emergencyFund: null, liquidCash: 21_000_000 }));
    const emergency = result.components.find((component) => component.key === "emergency");
    expect(emergency?.score).toBe(50);
    expect(emergency?.tip).toContain("Emergency fund");
  });

  test("dana darurat: kalau ada dompet dana darurat, uang tunai lain diabaikan", () => {
    // Uang tunai 50jt (> 6 bulan), tapi dompet dana daruratnya baru 7jt (1 bulan) -> 17.
    const result = computeHealthScore(input({ emergencyFund: 7_000_000 }));
    expect(componentScore(result, "emergency")).toBe(17);
  });

  test("hutang: 25% pemasukan -> 75; >= 100% -> 0", () => {
    expect(componentScore(computeHealthScore(input({ debtTotal: 2_500_000 })), "debt")).toBe(75);
    expect(componentScore(computeHealthScore(input({ debtTotal: 15_000_000 })), "debt")).toBe(0);
  });

  test("budget & tagihan: sebagian lewat / terlambat", () => {
    const result = computeHealthScore(input({ budgetOverCount: 1, billOverdueCount: 1 }));
    expect(componentScore(result, "budget")).toBe(50);
    expect(componentScore(result, "bills")).toBe(67);
  });

  test("komponen tanpa data tidak ikut, bobotnya dibagi ke yang lain", () => {
    // Tanpa budget & tagihan: tersisa menabung 25, darurat 25, hutang 20.
    // Darurat 50, lainnya 100 -> (25×100 + 25×50 + 20×100) / 70 = 82,1 -> 82
    const result = computeHealthScore(
      input({ budgetCount: 0, billCount: 0, emergencyFund: 21_000_000 }),
    );
    expect(componentScore(result, "budget")).toBeNull();
    expect(componentScore(result, "bills")).toBeNull();
    expect(result.score).toBe(82);
  });

  test("belum ada data sama sekali -> skor null (hutang 0 tetap dihitung 100)", () => {
    const empty = computeHealthScore(
      input({ income: 0, expense: 0, budgetCount: 0, billCount: 0 }),
    );
    expect(componentScore(empty, "debt")).toBe(100);
    expect(empty.score).toBe(100);

    const withDebt = computeHealthScore(
      input({ income: 0, expense: 0, debtTotal: 1_000_000, budgetCount: 0, billCount: 0 }),
    );
    expect(withDebt.score).toBeNull();
    expect(withDebt.grade).toBeNull();
  });
});

describe("gradeFor", () => {
  test("batas tiap predikat", () => {
    expect(gradeFor(80)).toBe("Healthy");
    expect(gradeFor(79)).toBe("Fair");
    expect(gradeFor(60)).toBe("Fair");
    expect(gradeFor(40)).toBe("Needs attention");
    expect(gradeFor(39)).toBe("Unhealthy");
  });
});

describe("netWorth", () => {
  test("saldo + piutang − hutang", () => {
    expect(
      netWorth({
        walletBalances: 5_000_000, // sudah termasuk kartu kredit minus
        receivable: 300_000,
        payable: 1_000_000,
      }),
    ).toBe(4_300_000);
  });
});

describe("savings rate saat gaji diundur", () => {
  // Desember: gaji belum masuk, hanya ada refund kecil Rp50rb.
  const december = { income: 50_000, expense: 7_000_000, salary: 10_000_000 };

  test("tanpa override: dihitung dari pemasukan kecil -> skor 0", () => {
    expect(componentScore(computeHealthScore(input(december)), "savings")).toBe(0);
  });

  test("dengan override: patokannya gaji bulanan -> sisa 30%, skor 100", () => {
    const result = computeHealthScore(input({ ...december, salaryDelayed: true }));
    const savings = result.components.find((component) => component.key === "savings");
    expect(savings?.score).toBe(100);
    expect(savings?.detail).toBe("30% of your monthly salary (salary delayed) is left over.");
  });

  test("dengan override tapi pemasukan tercatat lebih besar: pakai pemasukan", () => {
    const result = computeHealthScore(
      input({ income: 12_000_000, expense: 9_000_000, salary: 10_000_000, salaryDelayed: true }),
    );
    expect(componentScore(result, "savings")).toBe(100); // sisa 25% dari 12 jt
  });
});
