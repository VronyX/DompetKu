// Daftar mata uang (kode ISO 4217 + nama) untuk pemilih valas (Tahap 14).
// Sengaja ditulis di kode (bukan diambil dari internet), supaya pemilihnya tetap jalan offline.
// Hanya mata uang negara; kripto dari API kurs diabaikan.

export type Currency = {
  code: string; // "SGD"
  name: string; // "Singapore Dollar"
};

// Mata uang yang paling sering dipegang orang Indonesia, tampil paling atas di pemilih.
// Urutan = urutan tampil.
export const POPULAR_CURRENCY_CODES = [
  "USD",
  "SGD",
  "MYR",
  "TWD",
  "EUR",
  "JPY",
  "AUD",
  "CNY",
  "HKD",
  "KRW",
  "THB",
  "SAR",
  "GBP",
] as const;

// Semua mata uang yang didukung, urut abjad kode.
export const CURRENCIES: Currency[] = [
  { code: "AED", name: "UAE Dirham" },
  { code: "AFN", name: "Afghan Afghani" },
  { code: "ALL", name: "Albanian Lek" },
  { code: "AMD", name: "Armenian Dram" },
  { code: "ANG", name: "Netherlands Antillean Guilder" },
  { code: "AOA", name: "Angolan Kwanza" },
  { code: "ARS", name: "Argentine Peso" },
  { code: "AUD", name: "Australian Dollar" },
  { code: "AWG", name: "Aruban Florin" },
  { code: "AZN", name: "Azerbaijani Manat" },
  { code: "BAM", name: "Bosnia-Herzegovina Convertible Mark" },
  { code: "BBD", name: "Barbadian Dollar" },
  { code: "BDT", name: "Bangladeshi Taka" },
  { code: "BGN", name: "Bulgarian Lev" },
  { code: "BHD", name: "Bahraini Dinar" },
  { code: "BIF", name: "Burundian Franc" },
  { code: "BMD", name: "Bermudian Dollar" },
  { code: "BND", name: "Brunei Dollar" },
  { code: "BOB", name: "Bolivian Boliviano" },
  { code: "BRL", name: "Brazilian Real" },
  { code: "BSD", name: "Bahamian Dollar" },
  { code: "BTN", name: "Bhutanese Ngultrum" },
  { code: "BWP", name: "Botswana Pula" },
  { code: "BYN", name: "Belarusian Ruble" },
  { code: "BZD", name: "Belize Dollar" },
  { code: "CAD", name: "Canadian Dollar" },
  { code: "CDF", name: "Congolese Franc" },
  { code: "CHF", name: "Swiss Franc" },
  { code: "CLP", name: "Chilean Peso" },
  { code: "CNY", name: "Chinese Yuan" },
  { code: "COP", name: "Colombian Peso" },
  { code: "CRC", name: "Costa Rican Colón" },
  { code: "CUP", name: "Cuban Peso" },
  { code: "CVE", name: "Cape Verdean Escudo" },
  { code: "CZK", name: "Czech Koruna" },
  { code: "DJF", name: "Djiboutian Franc" },
  { code: "DKK", name: "Danish Krone" },
  { code: "DOP", name: "Dominican Peso" },
  { code: "DZD", name: "Algerian Dinar" },
  { code: "EGP", name: "Egyptian Pound" },
  { code: "ERN", name: "Eritrean Nakfa" },
  { code: "ETB", name: "Ethiopian Birr" },
  { code: "EUR", name: "Euro" },
  { code: "FJD", name: "Fijian Dollar" },
  { code: "FKP", name: "Falkland Islands Pound" },
  { code: "GBP", name: "British Pound" },
  { code: "GEL", name: "Georgian Lari" },
  { code: "GHS", name: "Ghanaian Cedi" },
  { code: "GIP", name: "Gibraltar Pound" },
  { code: "GMD", name: "Gambian Dalasi" },
  { code: "GNF", name: "Guinean Franc" },
  { code: "GTQ", name: "Guatemalan Quetzal" },
  { code: "GYD", name: "Guyanese Dollar" },
  { code: "HKD", name: "Hong Kong Dollar" },
  { code: "HNL", name: "Honduran Lempira" },
  { code: "HTG", name: "Haitian Gourde" },
  { code: "HUF", name: "Hungarian Forint" },
  { code: "ILS", name: "Israeli New Shekel" },
  { code: "INR", name: "Indian Rupee" },
  { code: "IQD", name: "Iraqi Dinar" },
  { code: "IRR", name: "Iranian Rial" },
  { code: "ISK", name: "Icelandic Króna" },
  { code: "JMD", name: "Jamaican Dollar" },
  { code: "JOD", name: "Jordanian Dinar" },
  { code: "JPY", name: "Japanese Yen" },
  { code: "KES", name: "Kenyan Shilling" },
  { code: "KGS", name: "Kyrgyzstani Som" },
  { code: "KHR", name: "Cambodian Riel" },
  { code: "KMF", name: "Comorian Franc" },
  { code: "KRW", name: "South Korean Won" },
  { code: "KWD", name: "Kuwaiti Dinar" },
  { code: "KYD", name: "Cayman Islands Dollar" },
  { code: "KZT", name: "Kazakhstani Tenge" },
  { code: "LAK", name: "Lao Kip" },
  { code: "LBP", name: "Lebanese Pound" },
  { code: "LKR", name: "Sri Lankan Rupee" },
  { code: "LRD", name: "Liberian Dollar" },
  { code: "LSL", name: "Lesotho Loti" },
  { code: "LYD", name: "Libyan Dinar" },
  { code: "MAD", name: "Moroccan Dirham" },
  { code: "MDL", name: "Moldovan Leu" },
  { code: "MGA", name: "Malagasy Ariary" },
  { code: "MKD", name: "Macedonian Denar" },
  { code: "MMK", name: "Myanmar Kyat" },
  { code: "MNT", name: "Mongolian Tögrög" },
  { code: "MOP", name: "Macanese Pataca" },
  { code: "MRU", name: "Mauritanian Ouguiya" },
  { code: "MUR", name: "Mauritian Rupee" },
  { code: "MVR", name: "Maldivian Rufiyaa" },
  { code: "MWK", name: "Malawian Kwacha" },
  { code: "MXN", name: "Mexican Peso" },
  { code: "MYR", name: "Malaysian Ringgit" },
  { code: "MZN", name: "Mozambican Metical" },
  { code: "NAD", name: "Namibian Dollar" },
  { code: "NGN", name: "Nigerian Naira" },
  { code: "NIO", name: "Nicaraguan Córdoba" },
  { code: "NOK", name: "Norwegian Krone" },
  { code: "NPR", name: "Nepalese Rupee" },
  { code: "NZD", name: "New Zealand Dollar" },
  { code: "OMR", name: "Omani Rial" },
  { code: "PAB", name: "Panamanian Balboa" },
  { code: "PEN", name: "Peruvian Sol" },
  { code: "PGK", name: "Papua New Guinean Kina" },
  { code: "PHP", name: "Philippine Peso" },
  { code: "PKR", name: "Pakistani Rupee" },
  { code: "PLN", name: "Polish Złoty" },
  { code: "PYG", name: "Paraguayan Guaraní" },
  { code: "QAR", name: "Qatari Riyal" },
  { code: "RON", name: "Romanian Leu" },
  { code: "RSD", name: "Serbian Dinar" },
  { code: "RUB", name: "Russian Ruble" },
  { code: "RWF", name: "Rwandan Franc" },
  { code: "SAR", name: "Saudi Riyal" },
  { code: "SBD", name: "Solomon Islands Dollar" },
  { code: "SCR", name: "Seychellois Rupee" },
  { code: "SDG", name: "Sudanese Pound" },
  { code: "SEK", name: "Swedish Krona" },
  { code: "SGD", name: "Singapore Dollar" },
  { code: "SHP", name: "Saint Helena Pound" },
  { code: "SLE", name: "Sierra Leonean Leone" },
  { code: "SOS", name: "Somali Shilling" },
  { code: "SRD", name: "Surinamese Dollar" },
  { code: "SSP", name: "South Sudanese Pound" },
  { code: "STN", name: "São Tomé and Príncipe Dobra" },
  { code: "SYP", name: "Syrian Pound" },
  { code: "SZL", name: "Eswatini Lilangeni" },
  { code: "THB", name: "Thai Baht" },
  { code: "TJS", name: "Tajikistani Somoni" },
  { code: "TMT", name: "Turkmenistani Manat" },
  { code: "TND", name: "Tunisian Dinar" },
  { code: "TOP", name: "Tongan Paʻanga" },
  { code: "TRY", name: "Turkish Lira" },
  { code: "TTD", name: "Trinidad and Tobago Dollar" },
  { code: "TWD", name: "New Taiwan Dollar" },
  { code: "TZS", name: "Tanzanian Shilling" },
  { code: "UAH", name: "Ukrainian Hryvnia" },
  { code: "UGX", name: "Ugandan Shilling" },
  { code: "USD", name: "US Dollar" },
  { code: "UYU", name: "Uruguayan Peso" },
  { code: "UZS", name: "Uzbekistani Som" },
  { code: "VES", name: "Venezuelan Bolívar" },
  { code: "VND", name: "Vietnamese Dong" },
  { code: "VUV", name: "Vanuatu Vatu" },
  { code: "WST", name: "Samoan Tala" },
  { code: "XAF", name: "Central African CFA Franc" },
  { code: "XCD", name: "East Caribbean Dollar" },
  { code: "XOF", name: "West African CFA Franc" },
  { code: "XPF", name: "CFP Franc" },
  { code: "YER", name: "Yemeni Rial" },
  { code: "ZAR", name: "South African Rand" },
  { code: "ZMW", name: "Zambian Kwacha" },
];

// Mata uang tanpa pecahan (tidak ada "sen"): ditampilkan & diketik tanpa desimal.
const ZERO_DECIMAL_CODES = new Set([
  "BIF",
  "CLP",
  "DJF",
  "GNF",
  "ISK",
  "JPY",
  "KMF",
  "KRW",
  "PYG",
  "RWF",
  "UGX",
  "VND",
  "VUV",
  "XAF",
  "XOF",
  "XPF",
]);

// Map = kamus kode -> nama, supaya pencarian nama cepat (tidak perlu .find di setiap render).
const NAME_BY_CODE = new Map(CURRENCIES.map((currency) => [currency.code, currency.name]));

// Kode yang kita kenal (dipakai untuk membuang kripto dari jawaban API kurs).
export function isKnownCurrency(code: string): boolean {
  return NAME_BY_CODE.has(code);
}

// "SGD" -> "Singapore Dollar". Kode yang tidak dikenal -> kodenya sendiri.
export function currencyName(code: string): string {
  return NAME_BY_CODE.get(code) ?? code;
}

export function hasDecimals(code: string): boolean {
  return !ZERO_DECIMAL_CODES.has(code);
}

// Untuk pemilih: mata uang populer dulu (urutan POPULAR_CURRENCY_CODES), sisanya urut abjad.
// `query` mencari di kode DAN nama, huruf besar/kecil diabaikan ("ring" -> MYR, "sgd" -> SGD).
export function searchCurrencies(query: string): Currency[] {
  const q = query.trim().toLowerCase();
  const matches =
    q === ""
      ? CURRENCIES
      : CURRENCIES.filter(
          (currency) =>
            currency.code.toLowerCase().includes(q) || currency.name.toLowerCase().includes(q),
        );
  const popular: readonly string[] = POPULAR_CURRENCY_CODES;
  // Urutan populer: index di daftar populer; selain itu "tak terhingga" (di belakang).
  const rank = (code: string) => {
    const index = popular.indexOf(code);
    return index === -1 ? Number.POSITIVE_INFINITY : index;
  };
  return [...matches].sort((a, b) => rank(a.code) - rank(b.code) || a.code.localeCompare(b.code));
}

// Simbol mata uang untuk pemilih & kartu Dashboard. Hanya mata uang yang simbolnya umum dikenal
// DAN pasti tampil di font Android (simbol seperti ﷼ / ৳ / ៛ sering jadi kotak, jadi tidak dipakai).
// Mata uang lain cukup ditampilkan dengan kodenya.
const SYMBOL_BY_CODE: Record<string, string> = {
  USD: "$",
  SGD: "S$",
  MYR: "RM",
  TWD: "NT$",
  EUR: "€",
  JPY: "¥",
  AUD: "A$",
  CNY: "CN¥",
  HKD: "HK$",
  KRW: "₩",
  THB: "฿",
  SAR: "SR",
  GBP: "£",
  BND: "B$",
  BRL: "R$",
  CAD: "C$",
  CHF: "Fr",
  CZK: "Kč",
  DKK: "kr",
  EGP: "E£",
  HUF: "Ft",
  ILS: "₪",
  INR: "₹",
  KWD: "KD",
  KZT: "₸",
  LAK: "₭",
  LKR: "Rs",
  MOP: "MOP$",
  MXN: "Mex$",
  NGN: "₦",
  NOK: "kr",
  NZD: "NZ$",
  PHP: "₱",
  PKR: "Rs",
  PLN: "zł",
  QAR: "QR",
  RUB: "₽",
  SEK: "kr",
  TRY: "₺",
  UAH: "₴",
  VND: "₫",
  ZAR: "R",
};

// "SGD" -> "S$". Tidak punya simbol -> null (pemakai menampilkan kodenya saja).
export function currencySymbol(code: string): string | null {
  return SYMBOL_BY_CODE[code] ?? null;
}
