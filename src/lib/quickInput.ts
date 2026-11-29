// Parser "input cepat": teks seperti "kopi 25rb bca" -> { nominal, dompet, catatan, jenis }.
// Fungsi murni (tanpa database / React), jadi mudah dites dengan Jest.

export type QuickInputType = "expense" | "income";

export type QuickInputResult = {
  type: QuickInputType;
  amount: number | null; // null = nominal tidak ditemukan
  walletId: number | null; // null = dompet tidak disebut
  note: string | null; // sisa kata setelah nominal & dompet diambil
};

// Cukup id + nama; tidak perlu seluruh objek Wallet.
export type WalletOption = { id: number; name: string };

// Akhiran nominal -> jumlah nol di belakangnya. "rb" = 3 nol (ribu), "jt" = 6 nol (juta).
const SUFFIX_ZEROS: Record<string, number> = {
  rb: 3,
  ribu: 3,
  k: 3,
  jt: 6,
  juta: 6,
};

// Regex (mirip Regex di C#):
//   ^(\d+)          angka bulat di depan, mis. "1"
//   (?:[.,](\d+))?  opsional: koma/titik + angka di belakangnya, mis. ",5"
//   (rb|ribu|...)$  akhiran wajib
const WITH_SUFFIX = /^(\d+)(?:[.,](\d+))?(rb|ribu|k|jt|juta)$/;
// Tanpa akhiran: angka polos "25000" atau berpemisah ribuan "25.000" / "1.250.000".
const PLAIN_NUMBER = /^(?:\d+|\d{1,3}(?:[.,]\d{3})+)$/;

// Satu kata -> nominal integer rupiah, atau null kalau kata itu bukan nominal.
// Contoh: "25rb" -> 25000, "1,5jt" -> 1500000, "25.000" -> 25000, "kopi" -> null.
export function parseAmount(word: string): number | null {
  // Buang awalan "rp" / "rp." kalau ada: "rp25rb" -> "25rb".
  const text = word.toLowerCase().replace(/^rp\.?/, "");

  let amount: number;
  const match = WITH_SUFFIX.exec(text);
  if (match) {
    const [, wholePart, fractionPart = "", suffix] = match;
    const zeros = SUFFIX_ZEROS[suffix];
    // Angka di belakang koma tidak boleh lebih banyak dari jumlah nol:
    // "1,5jt" boleh (1.500.000), "1,5rb" boleh (1.500), "1,5555rb" tidak (pecahan rupiah).
    if (fractionPart.length > zeros) return null;

    // SENGAJA tanpa float (1.5 * 1000000). Kita gabungkan teksnya:
    // "1" + "5" + "00000" = "1500000". Hasilnya pasti integer yang tepat.
    const digits = wholePart + fractionPart.padEnd(zeros, "0");
    amount = parseInt(digits, 10);
  } else if (PLAIN_NUMBER.test(text)) {
    amount = parseInt(text.replace(/[.,]/g, ""), 10);
  } else {
    return null;
  }

  // 0 bukan nominal yang valid; angka raksasa juga ditolak (batas aman integer JavaScript).
  if (amount <= 0 || !Number.isSafeInteger(amount)) return null;
  return amount;
}

// Cari posisi `needle` (daftar kata) di dalam `haystack` (daftar kata), -1 kalau tidak ada.
// Mirip string.indexOf, tapi per kata, supaya "bca" tidak cocok dengan "bcarita".
function indexOfWords(haystack: string[], needle: string[]): number {
  for (let start = 0; start + needle.length <= haystack.length; start++) {
    if (needle.every((word, offset) => haystack[start + offset] === word)) return start;
  }
  return -1;
}

function splitWords(text: string): string[] {
  return text.trim().split(/\s+/).filter((word) => word !== "");
}

export function parseQuickInput(text: string, wallets: WalletOption[]): QuickInputResult {
  let input = text.trim();

  // Awalan "+" = pemasukan. Contoh: "+gaji 8jt bca".
  let type: QuickInputType = "expense";
  if (input.startsWith("+")) {
    type = "income";
    input = input.slice(1);
  }

  // Satukan nominal yang terpisah spasi: "25 rb" -> "25rb", "rp 25.000" -> "rp25.000".
  input = input
    .replace(/(\d)\s+(rb|ribu|k|jt|juta)\b/gi, "$1$2")
    .replace(/\brp\.?\s+(?=\d)/gi, "rp");

  const words = splitWords(input);
  const lowerWords = words.map((word) => word.toLowerCase());
  // Tanda kata mana yang sudah "dipakai" (jadi nominal / nama dompet). Sisanya = catatan.
  const used = words.map(() => false);

  // 1. Nominal: kata yang bisa dibaca sebagai nominal, ambil yang TERBESAR.
  // Alasannya: "beli 2 kopi 50rb" -> yang dimaksud 50.000, bukan 2. Angka kecil lain ikut catatan.
  let amount: number | null = null;
  let amountIndex = -1;
  for (let i = 0; i < words.length; i++) {
    const parsed = parseAmount(words[i]);
    if (parsed !== null && (amount === null || parsed > amount)) {
      amount = parsed;
      amountIndex = i;
    }
  }
  if (amountIndex !== -1) used[amountIndex] = true;

  // 2. Dompet: nama dompet yang muncul utuh di teks (huruf besar/kecil tidak dibedakan).
  // Nama terpanjang dicek dulu, supaya "BCA Syariah" menang atas "BCA" kalau dua-duanya ada.
  const sortedWallets = [...wallets].sort((a, b) => b.name.length - a.name.length);
  let walletId: number | null = null;
  for (const wallet of sortedWallets) {
    const nameWords = splitWords(wallet.name.toLowerCase());
    if (nameWords.length === 0) continue;
    const start = indexOfWords(lowerWords, nameWords);
    // Kata yang sudah dipakai sebagai nominal tidak boleh dipakai lagi.
    if (start === -1 || used.slice(start, start + nameWords.length).some(Boolean)) continue;

    walletId = wallet.id;
    for (let i = start; i < start + nameWords.length; i++) used[i] = true;
    break;
  }

  // 3. Catatan: kata yang tersisa, dengan huruf aslinya.
  const note = words.filter((_, i) => !used[i]).join(" ");

  return { type, amount, walletId, note: note === "" ? null : note };
}
