import { searchCurrencies } from "@/lib/currencies";
import {
  amountToInput,
  formatForeignAmount,
  formatRate,
  isRateStale,
  parseFawazResponse,
  parseForeignAmount,
  parseOpenErResponse,
  toIdr,
} from "@/lib/fxRates";

describe("parseFawazResponse", () => {
  test("basis USD -> kurs ke rupiah; kripto & IDR dibuang", () => {
    const snapshot = parseFawazResponse({
      date: "2026-12-11",
      usd: { idr: 16000, sgd: 1.28, myr: 4.0, usd: 1, btc: 0.00001 },
    });
    expect(snapshot).not.toBeNull();
    expect(snapshot?.rateDate).toBe("2026-12-11");
    expect(snapshot?.idrPerUnit.SGD).toBeCloseTo(12500);
    expect(snapshot?.idrPerUnit.MYR).toBeCloseTo(4000);
    expect(snapshot?.idrPerUnit.USD).toBeCloseTo(16000);
    expect(snapshot?.idrPerUnit.BTC).toBeUndefined();
    expect(snapshot?.idrPerUnit.IDR).toBeUndefined();
  });

  test("bentuk salah / tanpa IDR -> null", () => {
    expect(parseFawazResponse(null)).toBeNull();
    expect(parseFawazResponse({ date: "2026-12-11" })).toBeNull();
    expect(parseFawazResponse({ date: "2026-12-11", usd: { sgd: 1.28 } })).toBeNull();
    expect(parseFawazResponse({ date: "2026-12-11", usd: { idr: 0, sgd: 1.28 } })).toBeNull();
  });
});

describe("parseOpenErResponse", () => {
  test("rates huruf besar + tanggal dari unix time", () => {
    const snapshot = parseOpenErResponse({
      result: "success",
      time_last_update_unix: Date.UTC(2026, 11, 12, 0, 2) / 1000,
      rates: { USD: 1, IDR: 16000, TWD: 32 },
    });
    expect(snapshot?.rateDate).toBe("2026-12-12");
    expect(snapshot?.idrPerUnit.TWD).toBeCloseTo(500);
  });

  test("result bukan success -> null", () => {
    expect(parseOpenErResponse({ result: "error", rates: {} })).toBeNull();
  });
});

describe("toIdr", () => {
  test("sen x kurs, dibulatkan ke rupiah", () => {
    expect(toIdr(25050, 12500)).toBe(3_131_250); // SGD 250,50
    expect(toIdr(1, 12345.678)).toBe(123); // 0,01 SGD
    expect(toIdr(0, 12500)).toBe(0);
  });
});

describe("isRateStale", () => {
  const now = new Date("2026-12-12T12:00:00.000Z");
  test("belum pernah / tidak valid -> lama", () => {
    expect(isRateStale(null, now)).toBe(true);
    expect(isRateStale("bukan tanggal", now)).toBe(true);
  });
  test("batas 12 jam", () => {
    expect(isRateStale("2026-12-12T01:00:00.000Z", now)).toBe(false); // 11 jam
    expect(isRateStale("2026-12-11T23:00:00.000Z", now)).toBe(true); // 13 jam
  });
});

describe("formatForeignAmount", () => {
  test("koma desimal, titik ribuan", () => {
    expect(formatForeignAmount(125050, "SGD")).toBe("SGD 1.250,50");
    expect(formatForeignAmount(500, "MYR")).toBe("MYR 5,00");
  });
  test("mata uang tanpa pecahan", () => {
    expect(formatForeignAmount(1_000_000, "JPY")).toBe("JPY 10.000");
  });
  test("dengan simbol; tanpa simbol tetap pakai kode", () => {
    expect(formatForeignAmount(25050, "SGD", { useSymbol: true })).toBe("S$ 250,50");
    expect(formatForeignAmount(1_000_000, "JPY", { useSymbol: true })).toBe("¥ 10.000");
    expect(formatForeignAmount(500, "AED", { useSymbol: true })).toBe("AED 5,00");
  });
});

describe("parseForeignAmount", () => {
  test("gaya Indonesia", () => {
    expect(parseForeignAmount("1.250,50", "SGD")).toBe(125050);
    expect(parseForeignAmount("250,5", "SGD")).toBe(25050);
    expect(parseForeignAmount("1.250", "SGD")).toBe(125000); // titik = ribuan
    expect(parseForeignAmount("300", "TWD")).toBe(30000);
  });
  test("titik + 1-2 angka di akhir = desimal (keyboard tanpa koma)", () => {
    expect(parseForeignAmount("12.5", "SGD")).toBe(1250);
    expect(parseForeignAmount("12.50", "SGD")).toBe(1250);
  });
  test("tidak valid -> null", () => {
    expect(parseForeignAmount("", "SGD")).toBeNull();
    expect(parseForeignAmount("abc", "SGD")).toBeNull();
    expect(parseForeignAmount("1,234", "SGD")).toBeNull(); // 3 angka desimal
    expect(parseForeignAmount("-5", "SGD")).toBeNull();
  });
  test("JPY tidak boleh berdesimal", () => {
    expect(parseForeignAmount("1000", "JPY")).toBe(100000);
    expect(parseForeignAmount("1000,5", "JPY")).toBeNull();
  });
});

describe("amountToInput", () => {
  test("bolak-balik dengan parseForeignAmount", () => {
    expect(amountToInput(25050, "SGD")).toBe("250,50");
    expect(amountToInput(30000, "TWD")).toBe("300");
    expect(amountToInput(100000, "JPY")).toBe("1000");
    expect(parseForeignAmount(amountToInput(125005, "SGD"), "SGD")).toBe(125005);
  });
});

describe("formatRate", () => {
  test("pembulatan tergantung besar kurs", () => {
    expect(formatRate(12345.6)).toBe("Rp12.346");
    expect(formatRate(11.523)).toBe("Rp11,52");
    expect(formatRate(0.62134)).toBe("Rp0,6213");
  });
});

describe("searchCurrencies", () => {
  test("tanpa kata kunci: populer dulu", () => {
    const codes = searchCurrencies("").map((currency) => currency.code);
    expect(codes.slice(0, 4)).toEqual(["USD", "SGD", "MYR", "TWD"]);
    expect(codes.length).toBeGreaterThan(100);
  });
  test("cari di kode & nama", () => {
    expect(searchCurrencies("ringgit").map((c) => c.code)).toEqual(["MYR"]);
    expect(searchCurrencies("twd")[0].code).toBe("TWD");
  });
});
