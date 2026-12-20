import {
  groupLinesIntoRows,
  OcrLine,
  parseReceiptRows,
  receiptMismatch,
  toOcrLine,
} from "../receiptParser";

// Teks struk -> baris (seperti hasil OCR yang sudah dikelompokkan per baris).
const rows = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");

// Ringkasan item: nama -> [qty, harga satuan].
const summary = (text: string) =>
  Object.fromEntries(parseReceiptRows(rows(text)).items.map((it) => [it.name, [it.qty, it.price]]));

const itemsTotal = (text: string) =>
  parseReceiptRows(rows(text)).items.reduce((sum, it) => sum + it.qty * it.price, 0);

describe("format angka", () => {
  it("berbagai penulisan rupiah", () => {
    expect(
      summary(`
        Kopi Susu 25.000
        Teh Tarik 18,000
        Roti Bakar Rp 22.000,00
        Mie Goreng Rp. 30,000.00
        Es Jeruk 15.000,-
        Air Mineral 8K
        Pisang Goreng 1O.5OO
      `),
    ).toEqual({
      "Kopi Susu": [1, 25000],
      "Teh Tarik": [1, 18000],
      "Roti Bakar": [1, 22000],
      "Mie Goreng": [1, 30000],
      "Es Jeruk": [1, 15000],
      "Air Mineral": [1, 8000],
      "Pisang Goreng": [1, 10500],
    });
  });
});

describe("minimarket", () => {
  it("Indomaret: nama qty harga total, PPN termasuk", () => {
    const text = `
      INDOMARET
      PT. INDOMARCO PRISMATAMA
      JL. RAYA BOGOR KM 30
      NPWP : 01.337.994.6-092.000
      14.11.26-19:20 2.0.33 ABC123/BUDI/01
      INDOMIE GRG 2 3,100 6,200
      AQUA 600ML 1 3,500 3,500
      TEH PUCUK 350 3 4,000 12,000
      PLASTIK BSR 1 200 200
      HARGA JUAL : 21,900
      TOTAL : 21,900
      TUNAI : 50,000
      KEMBALI : 28,100
      PPN : 2,170 DPP : 19,730
      LAYANAN KONSUMEN SMS/WA 0811 1500 280
    `;
    expect(summary(text)).toEqual({
      "INDOMIE GRG": [2, 3100],
      "AQUA 600ML": [1, 3500],
      "TEH PUCUK 350": [3, 4000],
      "PLASTIK BSR": [1, 200],
    });
    const r = parseReceiptRows(rows(text));
    expect(r.receiptSubtotal).toBe(21900);
    expect(r.receiptTotal).toBe(21900);
    expect(r.taxIncluded).toBe(true);
    expect(r.suggestedTaxPercent).toBe(0);
    expect(r.suggestedServicePercent).toBe(0);
  });

  it("Alfamart: diskon per item", () => {
    const text = `
      ALFAMART
      Jl. Sudirman No. 5
      Bon 1A2B-3C4D Kasir : SITI
      SUSU ULTRA 1L 2 18.500 37.000
      Disc. Promo -3.000
      SARI ROTI TAWAR 1 15.000 15.000
      Total Item 3
      Total Belanja 49.000
      Total Disc. 3.000
      Tunai 100.000
      Kembalian 51.000
      Anda Hemat 3.000
    `;
    expect(summary(text)).toEqual({
      "SUSU ULTRA 1L": [2, 17000],
      "SARI ROTI TAWAR": [1, 15000],
    });
    const r = parseReceiptRows(rows(text));
    expect(r.discount).toBe(0);
    expect(r.receiptTotal).toBe(49000);
    expect(itemsTotal(text)).toBe(49000);
  });
});

describe("restoran / kafe", () => {
  it("qty di depan, service + PB1", () => {
    const text = `
      WARUNG MAKAN SEDERHANA
      Jl. Melati No. 12, Jakarta Selatan
      Telp. (021) 7654321
      Meja : 7          Pax : 3
      Kasir : Andi
      14/11/2026 19:45
      --------------------------------
      1 Nasi Goreng Spesial 35.000
      2 Es Teh Manis 16.000
      1x Ayam Bakar 40.000
      --------------------------------
      Subtotal 91.000
      Service 5% 4.550
      PB1 10% 9.555
      Total 105.105
      Tunai 110.000
      Kembali 4.895
      Terima kasih atas kunjungan Anda
    `;
    expect(summary(text)).toEqual({
      "Nasi Goreng Spesial": [1, 35000],
      "Es Teh Manis": [2, 8000],
      "Ayam Bakar": [1, 40000],
    });
    const r = parseReceiptRows(rows(text));
    expect(r.receiptSubtotal).toBe(91000);
    expect(r.suggestedServicePercent).toBe(5);
    expect(r.taxAmount).toBe(9555);
    expect(r.taxIncluded).toBe(false);
    // PB1 10% dihitung dari subtotal + service: (91.000 + 4.550) * 10%.
    expect(r.suggestedTaxPercent).toBe(10);
    expect(r.taxOnService).toBe(true);
    expect(r.receiptTotal).toBe(105105);
  });

  it("POS (Moka/Majoo): nama lalu baris qty x harga, modifier", () => {
    const text = `
      KOPI KENANGAN SENJA
      Order #A-1023
      Dine In
      Kopi Susu Gula Aren
      2 x 22.000 44.000
        - Less Sugar
        + Extra Shot 6.000
      Croissant Butter
      1 x 28.000 28.000
      Matcha Latte
      @30.000 x 1 30.000
      Sub Total 108.000
      Discount 10% -10.800
      Tax 10% 9.720
      Grand Total 106.920
      QRIS 106.920
    `;
    expect(summary(text)).toEqual({
      "Kopi Susu Gula Aren + Extra Shot": [2, 25000],
      "Croissant Butter": [1, 28000],
      "Matcha Latte": [1, 30000],
    });
    const r = parseReceiptRows(rows(text));
    expect(r.discount).toBe(10800);
    expect(r.suggestedTaxPercent).toBe(10);
    expect(r.receiptTotal).toBe(106920);
  });

  it("qty di belakang nama & harga satuan + total", () => {
    expect(
      summary(`
        Bakso Urat x2 50.000
        Es Campur 2 x 15.000 30.000
        Kerupuk 3 2.000 6.000
        Mie Ayam 18.000 36.000
        Jus Alpukat @ 20.000 40.000
      `),
    ).toEqual({
      "Bakso Urat": [2, 25000],
      "Es Campur": [2, 15000],
      Kerupuk: [3, 2000],
      "Mie Ayam": [2, 18000],
      "Jus Alpukat": [2, 20000],
    });
  });

  it("harga di baris terpisah dari nama + qty", () => {
    expect(
      summary(`
        2 Sate Ayam
        60.000
        Lontong x1
        5.000
      `),
    ).toEqual({
      "Sate Ayam": [2, 30000],
      Lontong: [1, 5000],
    });
  });
});

describe("struk asli: Bumi Aki", () => {
  const struk = (subtotalLabel: string) => `
    Celebrate Happiness
    RM Bumi Aki Cisarua
    Jalan Raya Cisarua No.18 KM 81 Cisarua, Kec. Cis
    arua, Kabupaten Bogor, Jawa Barat 16750
    Date : 07-07-2026 11:47
    Time In : 07-07-2026 11:14
    Info : ka Budi// 081234567890// new
    Server : ISMAIL
    Table : T.6
    Purpose : Dine In
    Pax : 2
    Cashier : TINAH
    Mie Goreng Special
    1x @46.157 46.157
    Nasi Goreng Spesial
    1x @54.964 54.964
    Telur Mata Sapi
    1x @0 0
    Nasi Liwet
    1x @21.628 21.628
    Perkedel Jagung
    1x @29.480 29.480
    Tempe Mendoan
    1x @30.149 30.149
    Pisang Goreng Keju
    1x @40.911 40.911
    Es Teh Tawar
    1x @13.546 13.546
    7 items
    ${subtotalLabel} 236.835
    SC 7% : 16.578
    TAX : 25.341
    Grand Total : 278.755
    NOT PAID
  `;

  // "Subtotal" di struk ini pudar, OCR bisa membacanya macam-macam.
  it.each(["Subtotal :", "Subtc tal :", "Subtctal :", "Subt tal :", ":"])("label subtotal %p", (label) => {
    const r = parseReceiptRows(rows(struk(label)));
    expect(r.items).toHaveLength(7);
    expect(itemsTotal(struk(label))).toBe(236835);
    expect(r.items.some((it) => it.name.toLowerCase().includes("jawa"))).toBe(false);
    expect(r.receiptSubtotal).toBe(236835);
    expect(r.suggestedServicePercent).toBe(7);
    expect(r.suggestedTaxPercent).toBe(10);
    expect(r.taxOnService).toBe(true);
    expect(r.receiptTotal).toBe(278755);
  });
});

describe("header & diskon transaksi", () => {
  it("jam buka tidak terbaca sebagai item, PB1 dalam kurung", () => {
    const text = `
      SOTO BETAWI H. MAMAT
      Pluit Village Lt. 3
      Open 10.00 - 22.00
      Bill No: 00123  Tbl: 12
      Soto Betawi Daging   2   45.000   90.000
      Nasi Putih   2   6.000   12.000
      Sub Total   102.000
      PB1 (10%)   10.200
      Pembulatan   200
      Total   112.400
    `;
    expect(summary(text)).toEqual({
      "Soto Betawi Daging": [2, 45000],
      "Nasi Putih": [2, 6000],
    });
    expect(parseReceiptRows(rows(text)).suggestedTaxPercent).toBe(10);
  });

  it("diskon member persen dihitung dari seluruh transaksi", () => {
    const text = `
      Rendang 1 x 25.000 25.000
      Ayam Pop 1 x 22.000 22.000
      Nasi 2 x 6.000 12.000
      Teh Telor 1 x 15.000 15.000
      Disc Member 5% 3.700
      Total 70.300
    `;
    const r = parseReceiptRows(rows(text));
    expect(itemsTotal(text)).toBe(74000);
    expect(r.discount).toBe(3700);
    expect(r.receiptTotal).toBe(70300);
  });
});

// --- Struk-struk asli (Desember 2026). Teksnya ditulis seperti hasil OCR per baris. ---------
describe("struk asli Desember 2026", () => {
  it("AGPG: paket dengan isi Rp0, 'Rp' terbaca 'Kp', angka ,00", () => {
    const text = `
      AGPG Pademangan
      Tanggal: 07/12/2026 18:44
      Nomor Pesanan: POS-07/1226-125
      Tipe Penjualan: TAKE AWAY
      Pengguna: AGPG Pademangan .
      Kasir: AGPG Pademangan .
      ** PAYMENT BILL **
      Paket 001
      1x Kp 32.000,00 Rp 32.000,00
      + Es Teh Manis
      1x Rp 0,00 Rp 0,00
      + Paha Dada
      1x Rp 0,00 Rp 0,00
      + Sate Kulit
      1x Rp 0,00 Rp 0,00
      + Pedas
      1x Rp 0,00 Rp 0,00
      Sate Kulit
      2x Rp 4.000,00 Rp 8.000,00
      Total Items 3
      Total Rp 40.000,00
      Pembayaran
      Cash Rp 100.000,00
      Kembalian Rp 60.000,00
    `;
    expect(summary(text)).toEqual({
      Paket: [1, 32000],
      "Sate Kulit": [2, 4000],
    });
    expect(parseReceiptRows(rows(text)).receiptTotal).toBe(40000);
  });

  it("Shabu Shaburi: item Rp0 dilewati, SC + PB1, voucher setelah Grand Total = cara bayar", () => {
    const text = `
      Lippo Mall Puri
      Lt. GF 112 & 115, Jakarta Barat
      WA Center : +6281802002488
      Follow IG @shabu_shaburi @kintanbuffet
      for more info & promotions
      Sales No : SSKLP179765795359
      Date : 19-12-2026 13:48
      Loyalty Member : Fran Dello
      Info : delo
      Table : 6
      Pax : 2
      Cashier : NENI ISMIYATI
      SHABU REGULAR (ADULT)
      2x @219.000 438.000
      CHICKEN COLLAGEN PAITAN SOUP
      2x @0 0
      TASTY BEEF
      3x @0 0
      LOW FAT BEEF
      8x @0 0
      BEEF SAUSAGE SHABU
      2x @0 0
      17 items
      Subtotal : 438.000
      SC : 32.850
      PB1 : 47.085
      Grand Total : 517.935
      VOUCHER ONLINE : 50.000
      (BMIP3...E8D87) - 50.000
      VOUCHER ONLINE : 50.000
      (BMIP3...73228) - 50.000
      VOUCHER ONLINE : 50.000
      (BMIP3...4A5D1) - 50.000
      VOUCHER ONLINE : 50.000
      (BMIP3...909E4) - 50.000
      VOUCHER ONLINE : 50.000
      (BMIP3...D99F9) - 50.000
      QR BCA : 267.935
    `;
    expect(summary(text)).toEqual({ "SHABU REGULAR (ADULT)": [2, 219000] });
    const r = parseReceiptRows(rows(text));
    expect(r.discount).toBe(0);
    expect(r.suggestedServicePercent).toBe(7.5);
    expect(r.suggestedTaxPercent).toBe(10);
    expect(r.taxOnService).toBe(true);
    expect(r.receiptTotal).toBe(517935);
  });

  it("Ace Hardware: '1x149,000 NAMA', diskon item, harga akhir tidak jadi item baru", () => {
    const text = `
      Ace Hardware Sunter Mall
      Bill No: 001003-15122026-0019 [1762]
      3297 - PUTRI NABILA 21:14
      1x149,000 OTOPROJECT CAR CHARGER
      60W 2 PORT ULTRA
      Disc. 9,100
      OTOPROJECT
      4121000327 139,900
      Total Rp 139,900
      Total Qty. : 1
      1 voucher
      VCE - Voucher EGV Rp. 100,000
      POINT Rp. 39,900
      Fran,Dello
      Reff.No. 6b214b3e5abd496a2b0653a6
      OPENING BAL. : 127,979
      ISSUED : 0
      REDEEM : 39,900
      CLOSING BAL. : 88,079
      FREE SHIPPING* acehardware.co.id
      All Prices Include VAT
    `;
    expect(summary(text)).toEqual({ "OTOPROJECT CAR CHARGER": [1, 139900] });
    const r = parseReceiptRows(rows(text));
    expect(r.discount).toBe(0);
    expect(r.receiptTotal).toBe(139900);
    expect(r.taxIncluded).toBe(true);
  });

  it("FamilyMart: nomor struk panjang bukan item, nama terpotong 2 baris, '14,000 X 1'", () => {
    const text = `
      FamilyMart
      STORE : CENTRAL PARK APARTEMEN
      14/12/2026 12:24 POS ID : 001
      RCT NO : 9126121400190928
      CASHIER : Zahra Urba Ningrum
      *SALES RECEIPT*
      Egg Roll Ala Carte 3Pc
      14,000 X 1 14,000
      Chicken Karaage Spicy Buldak (is
      i 3Pcs)
      14,000 X 1 14,000
      TOTAL Rp 28,000
      BCA QRIS 28,000
      0179722579758821982 4
      TOTAL PAID Rp 28,000
      CHANGES 0
      # ITEM SOLD 2
      DPP Nilai Lain : 0
      DPP : 25,454 PPN : 0
      PB1 : 2,546
      Harga sudah termasuk pajak
    `;
    expect(summary(text)).toEqual({
      "Egg Roll Ala Carte 3Pc": [1, 14000],
      "Chicken Karaage Spicy Buldak (is i 3Pcs)": [1, 14000],
    });
    const r = parseReceiptRows(rows(text));
    expect(r.receiptTotal).toBe(28000);
    expect(r.taxIncluded).toBe(true);
    expect(r.suggestedTaxPercent).toBe(0);
  });

  it("nota tulisan tangan: harga ditulis dalam ribuan", () => {
    const text = `
      NOTA NO.
      Tuan 14 -
      BANYAKNYA NAMA BARANG HARGA JUMLAH
      1 Nasi ayam geprek LV2 25
      1 Indomie goreng telur asin LV1 20
      1 Es teh tawar 5
      2 Es teh manis 7 14
      1 Es jeruk nipis 15
      1 Yeast grilea 30
      109
      Tanda Terima Hormat kami,
    `;
    expect(summary(text)).toEqual({
      "Nasi ayam geprek LV2": [1, 25000],
      "Indomie goreng telur asin LV1": [1, 20000],
      "Es teh tawar": [1, 5000],
      "Es teh manis": [2, 7000],
      "Es jeruk nipis": [1, 15000],
      "Yeast grilea": [1, 30000],
    });
  });

  it("Chateraise: item Rp0 & voucher Rp0 dilewati, harga termasuk pajak", () => {
    const text = `
      CHATERAISE
      Patisserie from JAPAN
      Thank you for coming to Chateraise
      CENTRAL PARK
      Unit L2 - 74. Jl. S. Parman I No.Kav.28 Jakarta Barat
      DKI Jakarta 11470
      Tax Invoice
      RCT# 662416 PAX: 1
      STORE# 803 TERMINAL# 2 ONLINE
      10/12/2026 (THU) 17:11
      STAFF: DITA
      (M) Butter Cookie Almond Rp. 29.000
      BD Chocolate Plate Rp. 0
      Mango Princess Whole Cake 12cm Rp. 190.000
      50k Voucher Whole Cake Apr-Dec 2 Rp. 0
      SUB TOTAL Rp. 219.000
      TOTAL(4Qt) Rp. 219.000
      DEBIT MI Rp. 219.000
      TOTAL TENDERED Rp. 219.000
      CHANGE Rp. 0
      GST SUMMARY AMOUNT TAX
      (TAX INC. #2 (10.00%) Rp. 199.091 Rp. 19.909)
      Price Includes Tax
    `;
    expect(summary(text)).toEqual({
      "(M) Butter Cookie Almond": [1, 29000],
      "Mango Princess Whole Cake 12cm": [1, 190000],
    });
    const r = parseReceiptRows(rows(text));
    expect(r.discount).toBe(0);
    expect(r.receiptTotal).toBe(219000);
    expect(r.taxIncluded).toBe(true);
    expect(r.suggestedTaxPercent).toBe(0);
  });

  it("Uniqlo: kode pajak 'T' di belakang harga, barcode, kode pos bukan item", () => {
    const text = `
      UNIQLO
      WWW.UNIQLO.COM
      Uniqlo Emporium Pluit Mall
      Jl. Pluit Selatan Raya, RT.15/RW.8, Penjaringan,
      Kec. Penjaringan
      Jakarta 14440
      PT. Fast Retailing Indonesia
      Tel: 021-29752957
      00327551910120000000 32
      ** Receipt **
      14/11/2026
      <1532> [20:46]
      Celana lebar
      2000222564234 1 Rp 299,000 T
      Shopping Bag Rp 1,000 T
      Unit yang terjual 1
      Subtotal Rp 300,000
      TOTAL Rp 300,000
      Metode Pembayaran
      Online card payment Rp 300,000
      Debit_Others
      Tax inclusive:
      Total harga Rp 270,270
      DPP nilai lain Rp 247,748
      PPN Rp 29,730
    `;
    expect(summary(text)).toEqual({
      "Celana lebar": [1, 299000],
      "Shopping Bag": [1, 1000],
    });
    const r = parseReceiptRows(rows(text));
    expect(r.receiptTotal).toBe(300000);
    expect(r.taxIncluded).toBe(true);
  });

  it("Marugame: item Rp0 + catatan voucher tidak digabung ke item berikutnya, PB1 inclusive", () => {
    const text = `
      SOHO CENTRAL PARK
      Neo Soho, Letjen S. Parman St No.Kav. 28, RT.3/R
      W.5, South Tanjung Duren, Grogol petamburan, Wes
      t Jakarta City, Jakarta 11470
      08113466907
      No : M027202612170019
      Date : 17-12-2026 11:44
      Loyalty Member : fran
      Purpose : DINE IN
      Cashier : M027 KASIR 1
      Chicken Rice
      1x @0 0
      Spicy Tori Rice
      1x @0 0
      Chicken Rice - xxx366 - xxx366
      Chicken Katsu
      1x @21.000 21.000
      Chikuwa Cheese
      1x @16.000 16.000
      Gyoza
      1x @16.000 16.000
      Cold Ocha
      1x @17.000 17.000
      Total Food 53.000
      Total Beverage 17.000
      5 items
      Grand Total : 70.000
      QRIS DISPLAY : 70.000
      Price inclusive of PB1 : 6.364
    `;
    expect(summary(text)).toEqual({
      "Chicken Katsu": [1, 21000],
      "Chikuwa Cheese": [1, 16000],
      Gyoza: [1, 16000],
      "Cold Ocha": [1, 17000],
    });
    const r = parseReceiptRows(rows(text));
    expect(r.receiptTotal).toBe(70000);
    expect(r.taxIncluded).toBe(true);
  });
});

describe("receiptMismatch", () => {
  it("cocok dengan subtotal struk (atau subtotal - diskon) -> null", () => {
    expect(receiptMismatch({ subtotal: 50_000, total: null }, 50_000, 0, 55_000)).toBeNull();
    expect(receiptMismatch({ subtotal: 45_000, total: null }, 50_000, 5_000, 50_000)).toBeNull();
  });

  it("subtotal beda -> peringatan", () => {
    expect(receiptMismatch({ subtotal: 60_000, total: null }, 50_000, 0, 50_000)).toContain("Rp60.000");
  });

  it("tanpa subtotal: dibandingkan dengan total (toleransi Rp100)", () => {
    expect(receiptMismatch({ subtotal: null, total: 70_050 }, 70_000, 0, 70_000)).toBeNull();
    expect(receiptMismatch({ subtotal: null, total: 80_000 }, 70_000, 0, 70_000)).toContain("Rp80.000");
  });

  it("tanpa angka dari struk -> null", () => {
    expect(receiptMismatch({ subtotal: null, total: null }, 70_000, 0, 70_000)).toBeNull();
  });
});

describe("toOcrLine (hasil ML Kit -> OcrLine)", () => {
  it("dari sudut-sudut: tengah, lebar, tinggi, kemiringan", () => {
    // Baris lebar 100, tinggi 20, datar, kiri-atas di (10, 50).
    const line = toOcrLine({
      text: "Es Teh",
      corners: [10, 50, 110, 50, 110, 70, 10, 70],
      left: 10,
      top: 50,
      width: 100,
      height: 20,
    });
    expect(line).toEqual({ text: "Es Teh", centerX: 60, centerY: 60, width: 100, height: 20, angle: 0 });
  });

  it("baris miring ke bawah kanan -> sudut positif", () => {
    const line = toOcrLine({
      text: "x",
      corners: [0, 0, 100, 10, 98, 30, -2, 20],
      left: 0,
      top: 0,
      width: 0,
      height: 0,
    });
    expect(line.angle).toBeCloseTo(Math.atan2(10, 100));
  });

  it("tanpa sudut -> pakai kotak pembatas", () => {
    const line = toOcrLine({ text: "Total", corners: null, left: 0, top: 100, width: 60, height: 20 });
    expect(line).toEqual({ text: "Total", centerX: 30, centerY: 110, width: 60, height: 20 });
  });
});

describe("pengelompokan baris OCR", () => {
  it("kolom nama & harga terpisah + foto miring", () => {
    const skew = (4 * Math.PI) / 180;
    const at = (text: string, x: number, y: number, width: number): OcrLine => ({
      text,
      centerX: x * Math.cos(skew) - y * Math.sin(skew),
      centerY: x * Math.sin(skew) + y * Math.cos(skew),
      width,
      height: 20,
      angle: skew,
    });
    const result = groupLinesIntoRows([
      // ML Kit mengembalikan kolom kanan sebagai blok terpisah.
      at("Nasi Goreng", 80, 100, 120),
      at("Es Teh", 50, 130, 70),
      at("Total", 40, 170, 60),
      at("35.000", 400, 100, 70),
      at("8.000", 400, 130, 60),
      at("43.000", 400, 170, 70),
    ]);
    expect(result).toEqual(["Nasi Goreng 35.000", "Es Teh 8.000", "Total 43.000"]);
  });
});
