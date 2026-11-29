import { parseAmount, parseQuickInput } from "../quickInput";

describe("parseAmount", () => {
  it.each([
    ["25rb", 25_000],
    ["25RB", 25_000],
    ["25ribu", 25_000],
    ["25k", 25_000],
    ["2jt", 2_000_000],
    ["2juta", 2_000_000],
    ["1,5jt", 1_500_000],
    ["1.5jt", 1_500_000],
    ["2,25jt", 2_250_000],
    ["1,5rb", 1_500],
    ["25000", 25_000],
    ["25.000", 25_000],
    ["1.250.000", 1_250_000],
    ["rp25.000", 25_000],
    ["Rp.25rb", 25_000],
  ])("%s -> %d", (word, expected) => {
    expect(parseAmount(word)).toBe(expected);
  });

  it.each(["kopi", "bca", "0", "0rb", "1,5555rb", "25.00", "1,5", "rb", ""])(
    "%s bukan nominal",
    (word) => {
      expect(parseAmount(word)).toBeNull();
    },
  );

  it("1,1jt tepat 1.100.000 (tidak ada error pembulatan float)", () => {
    // Kalau pakai float: 1.1 * 1_000_000 = 1100000.0000000002
    expect(parseAmount("1,1jt")).toBe(1_100_000);
  });
});

describe("parseQuickInput", () => {
  const wallets = [
    { id: 1, name: "BCA" },
    { id: 2, name: "GoPay" },
    { id: 3, name: "BCA Syariah" },
    { id: 4, name: "Tunai" },
  ];

  it("contoh utama: kopi 25rb bca", () => {
    expect(parseQuickInput("kopi 25rb bca", wallets)).toEqual({
      type: "expense",
      amount: 25_000,
      walletId: 1,
      note: "kopi",
    });
  });

  it("urutan kata bebas", () => {
    expect(parseQuickInput("gopay 15rb makan siang", wallets)).toEqual({
      type: "expense",
      amount: 15_000,
      walletId: 2,
      note: "makan siang",
    });
  });

  it("awalan + berarti pemasukan", () => {
    expect(parseQuickInput("+gaji 8jt bca", wallets)).toEqual({
      type: "income",
      amount: 8_000_000,
      walletId: 1,
      note: "gaji",
    });
  });

  it("nama dompet lebih dari satu kata, yang terpanjang menang", () => {
    const result = parseQuickInput("zakat 100rb bca syariah", wallets);
    expect(result.walletId).toBe(3);
    expect(result.note).toBe("zakat");
  });

  it("nominal dengan spasi: 25 rb, rp 25.000", () => {
    expect(parseQuickInput("bakso 25 rb tunai", wallets).amount).toBe(25_000);
    expect(parseQuickInput("bakso rp 25.000 tunai", wallets).amount).toBe(25_000);
  });

  it("huruf asli catatan dipertahankan", () => {
    expect(parseQuickInput("Kopi Kenangan 30rb BCA", wallets).note).toBe("Kopi Kenangan");
  });

  it("dompet tidak disebut -> walletId null", () => {
    expect(parseQuickInput("kopi 25rb", wallets)).toEqual({
      type: "expense",
      amount: 25_000,
      walletId: null,
      note: "kopi",
    });
  });

  it("nominal tidak ada -> amount null", () => {
    expect(parseQuickInput("kopi bca", wallets).amount).toBeNull();
  });

  it("angka terbesar yang jadi nominal; angka lain ikut catatan", () => {
    const result = parseQuickInput("beli 2 kopi 50rb bca", wallets);
    expect(result.amount).toBe(50_000);
    expect(result.note).toBe("beli 2 kopi");
  });

  it("teks kosong", () => {
    expect(parseQuickInput("   ", wallets)).toEqual({
      type: "expense",
      amount: null,
      walletId: null,
      note: null,
    });
  });
});
