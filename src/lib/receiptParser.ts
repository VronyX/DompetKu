// Parser struk (dari aplikasi SplitYuk). Fungsi murni: tanpa kamera / OCR, jadi bisa dites di Jest.
// Input = baris-baris teks hasil OCR, output = daftar item + ringkasan pajak/service/diskon.
//
// Dirancang untuk variasi struk yang umum di Indonesia:
//  - Minimarket: "INDOMIE GRG 2 3,100 6,200" (nama qty harga total), "14,000 X 1 14,000",
//    "HARGA JUAL", "TOTAL BELANJA", "TUNAI", "KEMBALI", "PPN", "DPP"
//  - Restoran / kafe (Moka, Majoo, ESB, dll): "Nasi Goreng" lalu baris "2 x 25.000 50.000",
//    "2x @25.000 50.000", "1x149,000 NAMA BARANG", modifier "+ Extra Keju 5.000"
//    Ringkasan: Subtotal, Diskon/Promo, Service/SC, PB1 / PBJT / PPN / Tax, Total
//  - Nota tulisan tangan dengan angka ribuan singkat: "Es teh manis 7 14" = 7.000 & 14.000
//  - Format angka: 25.000 | 25,000 | 25.000,00 | 25,000.00 | Rp25.000 | 25.000,- | 25K | 25rb
//    Negatif: -5.000 | (5.000) | 5.000-

import type { BillItem } from "./billSplit";
import { formatRupiah } from "./formatRupiah";

// Satu baris teks hasil OCR beserta posisinya (dari ML Kit).
export type OcrLine = {
  text: string;
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  angle?: number; // kemiringan dalam radian (0 = datar)
};

export type ReceiptParseResult = {
  items: BillItem[];
  receiptSubtotal: number | null;
  receiptTotal: number | null;
  taxAmount: number | null;
  serviceAmount: number | null;
  discount: number; // diskon level tagihan (diskon per item sudah dipotong ke harga item)
  taxIncluded: boolean; // harga di struk sudah termasuk pajak
  suggestedTaxPercent: number; // saran untuk layar review
  suggestedServicePercent: number;
  taxOnService: boolean; // pajak dihitung dari subtotal + service
  rows: string[]; // baris setelah dinormalisasi (untuk debug)
};

// Satu baris dari ML Kit: sudut-sudut (kalau ada) + kotak pembatas.
export type RawOcrLine = {
  text: string;
  corners: number[] | null; // [x0, y0, x1, y1, x2, y2, x3, y3]: kiri-atas, kanan-atas, kanan-bawah, kiri-bawah
  left: number;
  top: number;
  width: number;
  height: number;
};

// Sudut-sudut -> posisi tengah, lebar, tinggi, dan kemiringan baris. Sudut lebih akurat dari
// kotak pembatas untuk foto miring: kotak pembatas ikut melebar kalau barisnya miring.
export function toOcrLine(raw: RawOcrLine): OcrLine {
  const c = raw.corners;
  if (c !== null && c.length >= 8) {
    const dxTop = c[2] - c[0];
    const dyTop = c[3] - c[1];
    const dxSide = c[6] - c[0];
    const dySide = c[7] - c[1];
    return {
      text: raw.text,
      centerX: (c[0] + c[2] + c[4] + c[6]) / 4,
      centerY: (c[1] + c[3] + c[5] + c[7]) / 4,
      width: Math.hypot(dxTop, dyTop),
      height: Math.max(Math.hypot(dxSide, dySide), 1),
      angle: Math.atan2(dyTop, dxTop),
    };
  }
  return {
    text: raw.text,
    centerX: raw.left + raw.width / 2,
    centerY: raw.top + raw.height / 2,
    width: raw.width,
    height: Math.max(raw.height, 1),
  };
}

// ---------------------------------------------------------------------------
// 1. Pengelompokan baris OCR menjadi baris struk
// ---------------------------------------------------------------------------

type ProjectedLine = { text: string; x: number; y: number; width: number };

type Row = { lines: ProjectedLine[]; sumY: number };

const meanY = (row: Row) => row.sumY / row.lines.length;

function overlapsHorizontally(row: Row, other: ProjectedLine): boolean {
  return row.lines.some((l) => {
    const overlap =
      Math.min(l.x + l.width / 2, other.x + other.width / 2) -
      Math.max(l.x - l.width / 2, other.x - other.width / 2);
    return overlap > Math.min(l.width, other.width) * 0.5;
  });
}

// ML Kit sering memecah struk jadi kolom (nama di kiri, harga di kanan) sebagai blok terpisah.
// Di sini potongan teks dikelompokkan lagi per baris berdasarkan posisi vertikal,
// setelah mengoreksi kemiringan foto.
export function groupLinesIntoRows(lines: OcrLine[]): string[] {
  const valid = lines.filter((l) => l.text.trim() !== "");
  if (valid.length === 0) return [];

  // Kemiringan foto = median sudut baris yang cukup panjang.
  const angles = valid
    .filter((l) => l.width > l.height * 3)
    .map((l) => l.angle ?? 0)
    .sort((a, b) => a - b);
  let skew = angles.length === 0 ? 0 : angles[Math.floor(angles.length / 2)];
  if (Math.abs(skew) > (20 * Math.PI) / 180) skew = 0;
  const cos = Math.cos(skew);
  const sin = Math.sin(skew);

  const heights = valid.map((l) => l.height).sort((a, b) => a - b);
  const medianHeight = Math.max(heights[Math.floor(heights.length / 2)], 1);

  // Putar balik sebesar -skew supaya baris struk jadi horizontal.
  const projected: ProjectedLine[] = valid
    .map((l) => ({
      text: l.text.trim(),
      x: l.centerX * cos + l.centerY * sin,
      y: -l.centerX * sin + l.centerY * cos,
      width: l.width,
    }))
    .sort((a, b) => a.y - b.y);

  const rows: Row[] = [];
  for (const line of projected) {
    let target: Row | null = null;
    // Cek beberapa baris terakhir (bukan cuma satu): urutan y bisa sedikit acak antar kolom.
    for (let i = rows.length - 1; i >= 0 && i >= rows.length - 3; i--) {
      const row = rows[i];
      if (Math.abs(line.y - meanY(row)) < medianHeight * 0.55 && !overlapsHorizontally(row, line)) {
        target = row;
        break;
      }
    }
    if (target === null) {
      rows.push({ lines: [line], sumY: line.y });
    } else {
      target.lines.push(line);
      target.sumY += line.y;
    }
  }

  return rows
    .sort((a, b) => meanY(a) - meanY(b))
    .map((row) =>
      row.lines
        .sort((a, b) => a.x - b.x)
        .map((l) => l.text)
        .join(" ")
        .trim(),
    )
    .filter((text) => text !== "");
}

// ---------------------------------------------------------------------------
// 2. Kata kunci
// ---------------------------------------------------------------------------

const SUBTOTAL_RE =
  /^(sub\s*-?\s*total|sub\s*ttl|harga\s*jual|jumlah(?!\s*(item|barang|qty|bayar|tagihan|pembayaran))|total\s*sebelum)\b/i;

const TOTAL_RE =
  /^(grand\s*-?\s*total|g\.?\s*total|total(?!\s*(item|qty|jenis|disc|diskon|potongan|hemat|ppn|pajak|tax|service|barang|kuantitas|pcs))|jumlah\s*(bayar|tagihan)|tagihan|amount\s*due|net\s*total|balance\s*due|harus\s*dibayar|yang\s*harus\s*dibayar)\b/i;

const GRAND_RE = /^(grand|g\.?\s*total|net\s*total)/i;

const TAX_RE =
  /(\bpb\s*-?\s*1\b|\bpbjt\b|\bppn\b|\bpajak\b|\btax\b|\bvat\b|\bpph\b|\bp\.?\s*b\.?\s*1\b|\bresto\s*tax\b)/i;

const TAX_INCLUSIVE_RE =
  /(\bdpp\b|\bincl\w*|\binclusive\b|termasuk\s*(ppn|pajak|pb1|tax)|sudah\s*termasuk|\bnett?\s*price\b|harga\s*sudah)/i;

const SERVICE_RE = /(\bservice\b|\bservis\b|\bsvc\b|\bserv\.?\s*ch|\bs\.\s*c\.?\b|\bsc\b|biaya\s*layanan)/i;

const DPP_RE = /\bdpp\b/i;
const INLINE_TAX_RE = /\b(ppn|pajak|tax|pb\s*1)\b[^\d]*([\d.,]+)/i;

const DISCOUNT_RE =
  /(\bdisc\w*|\bdiskon\b|\bpotongan\b|\bpromo\w*|\bvoucher\b|\bhemat\b|\bcashback\b|\bpot\.|\bdiscount\b|\bmember\s*disc|\bpotong\b)/i;

const GLOBAL_DISCOUNT_RE =
  /(\bmember\b|\bbill\b|\btransaksi\b|\bvoucher\b|\bkupon\b|\bcoupon\b|\bsubtotal\b|\bspecial\s*day|\bhappy\s*hour)/i;

const DISCOUNT_SUMMARY_RE =
  /(total\s*(disc\w*|diskon|potongan|hemat)|anda\s*hemat|you\s*save|hemat\s*anda|total\s*promo)/i;

const PAYMENT_RE =
  /(\btunai\b|\bcash\b|\bkembali\w*|\bchange\b|\bdebit\b|\bkredit\b|\bcredit\b|\bqris\b|\bgo-?pay\b|\bovo\b|\bdana\b|\bshopee\s*pay\b|\blink\s*aja\b|\bedc\b|\bkartu\b|\bcard\b|\bvisa\b|\bmaster\w*\b|\bflazz\b|\be-?money\b|\btransfer\b|\bbayar\b|\bdibayar\b|\bpayment\b|\bpaid\b|\bpembayaran\b|\bdeposit\b|\buang\b|\bpembulatan\b|\brounding\b|\bdonasi\b)/i;

// Baris header / info toko / footer yang bukan item.
const NOISE_RE = new RegExp(
  [
    String.raw`\bnpwp\b|\btelp?\b\.?|\btlp\b|\bphone\b|\bhp\b\s*[:.]|\bfax\b|\bwa\b\s*[:.]|whatsapp`,
    String.raw`www\.|https?:|\.com\b|\.co\.id\b|\.id\b|@[a-z][\w.]*\.[a-z]|instagram|\big\s*:`,
    String.raw`\bkabupaten\b|\bkecamatan\b|\bkelurahan\b|\bprovinsi\b|\bdesa\b|\bdki\b|\bindonesia\b|\binfo\b\s*:|,.*\b\d{5}\s*$`,
    String.raw`\b(jawa|sumatera|sumatra|kalimantan|sulawesi|papua|nusa\s*tenggara)\s+(barat|timur|tengah|utara|selatan)\b`,
    // Nama kota + kode pos, mis. "Jakarta 14440".
    String.raw`\b(jakarta|bandung|surabaya|bogor|depok|tangerang|bekasi|medan|semarang|yogyakarta|jogja|denpasar|malang|makassar|palembang|batam|solo)\b.*\b\d{5}\b`,
    String.raw`\bjl\b\.?|\bjln\b|\bjalan\b|\bkel\b\.|\bkec\b\.|\bkab\b\.|\bkota\b|\bprov\b|\bruko\b|\blantai\b|\blt\b\.|\bblok\b|\brt\b\s*\d|\brw\b\s*\d|\bkode\s*pos\b`,
    String.raw`\bkasir\b|\bcashier\b|\bwaiter\b|\bwaitress\b|\bserver\b|\bpelayan\b|\boperator\b|\bshift\b|\bcs\b\s*:|\bcust\w*\b|\bpelanggan\b|\bnama\s*:`,
    String.raw`\bmeja\b|\btable\b|\btbl\b|\bpax\b|\bguest\w*\b|\btamu\b|\bcovers?\b|\btuan\b|\bnota\b`,
    String.raw`\btgl\b|\btanggal\b|\bdate\b|\bjam\b|\btime\b|\bwaktu\b|\bhari\b`,
    String.raw`\bno\.?\s*(struk|nota|bill|meja|trx|transaksi|order|ref|invoice|faktur|antrian|kartu)|\bbill\s*(no|#)|\border\s*(no|#|id|type)|\breceipt\b|\binvoice\b|\bfaktur\b|\btrx\b|\bref\b\s*[:#.]|\bid\s*transaksi|\bantrian\b|\bqueue\b|#\s*\d{3,}`,
    String.raw`\b(open|buka|tutup|close[ds]?)\b\s*:?\s*\d|\d{1,2}[.:]\d{2}\s*-\s*\d{1,2}[.:]\d{2}|terima\s*kasih|thank|selamat\s*datang|\bwelcome\b|kritik|saran|layanan\s*konsumen|\bcall\s*center|\bhubungi\b|\bpassword\b|\bwifi\b|\bwi-fi\b|barang\s*yang\s*sudah|tidak\s*dapat\s*(ditukar|dikembalikan)|\bfollow\b|\bscan\b`,
    String.raw`\bdine\s*-?\s*in\b|\btake\s*-?\s*away\b|\btakeaway\b|\bdelivery\b|\bgo-?food\b|\bgrab\s*-?food\b|\bshopee\s*food\b|\bpick\s*up\b|\bbungkus\b`,
    String.raw`\bpoin\b|\bpoint\w*\b|\bmember\b|\bstamp\b`,
    String.raw`\btotal\s*(item|qty|jenis|barang|kuantitas|pcs)\b|\bjumlah\s*(item|barang|qty)\b|\bitems?\s*[:=]\s*\d|\bqty\s*[:=]\s*\d|^\d+\s*items?$`,
    String.raw`\bnote\w*\b|\bcatatan\b|\bket\b\s*[:.]|\bketerangan\b`,
    String.raw`\b(item|nama\s*barang|description|deskripsi|menu|produk)\b.*\b(qty|jml|harga|price|total|jumlah|amount)\b`,
    String.raw`\bcopy\b|\bcetak\b|\bprinted\b|\breprint\b|\bduplicate\b|\bpos\s*\d|\bterminal\b|\bstation\b|\boutlet\b|\bcabang\b|\bstore\b\s*[:#]`,
  ].join("|"),
  "i",
);

const DATE_TIME_RE =
  /(\b\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}\b|\b\d{4}[/\-.]\d{1,2}[/\-.]\d{1,2}\b|\b\d{1,2}:\d{2}(:\d{2})?\b|\b\d{1,2}\s+(jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)\w*\s+\d{2,4}\b)/i;

const SEPARATOR_ONLY_RE = /^[\s\-=_*#~.:|+]*$/;
const MODIFIER_RE = /^[+\-*>•·~]\s*[A-Za-z]/;
const PERCENT_RE = /(\d{1,2}(?:[.,]\d{1,2})?)\s*%/;
const LETTER_RE = /[A-Za-z]/g;

// ---------------------------------------------------------------------------
// 3. Normalisasi teks & angka
// ---------------------------------------------------------------------------

export function normalizeRow(raw: string): string {
  let s = raw.replace(/[‐-―−]/g, "-").replace(/×/g, "x").replace(/\t/g, " ");

  // Hapus "Rp", "Rp.", "IDR" di depan angka. "Kp" = "Rp" yang salah baca OCR.
  s = s.replace(/\b(rp|kp|idr)\s*\.?\s*:?\s*(?=[\d(-])/gi, " ");
  // "Rp" nempel setelah angka, mis. "25.000Rp" (jarang).
  s = s.replace(/(?<=\d)\s*(rp|idr)\b/gi, "");

  // Perbaiki salah baca OCR di token yang jelas-jelas angka: O->0, l/I->1, dll.
  s = s.split(/\s+/).map(fixOcrDigits).join(" ");

  // Satukan angka yang terpotong spasi: "25. 000" / "25 .000" -> "25.000".
  s = s.replace(/(\d)\s*([.,])\s+(\d{3})(?!\d)/g, "$1$2$3");
  s = s.replace(/(\d)\s+([.,])(\d{3})(?!\d)/g, "$1$2$3");

  // Akhiran ",-" atau ".-": "25.000,-" -> "25.000".
  s = s.replace(/(\d)[.,]-(?=\s|$)/g, "$1");

  // Kode pajak satu huruf di belakang harga, mis. Uniqlo "299,000 T" -> "299,000".
  s = s.replace(/(\d[.,]\d{3}(?:[.,]\d{1,2})?)\s+[A-Z*]$/, "$1");

  // Pisahkan penanda qty/harga satuan: "2x" "x2" "@25.000".
  s = s.replace(/(?<![A-Za-z\d])(\d{1,3})\s*[xX](?![A-Za-z])/g, "$1 x ");
  s = s.replace(/(?<![A-Za-z\d])[xX]\s*(\d)/g, "x $1");
  s = s.replace(/@\s*/g, " @");
  s = s.replace(/=/g, " ");

  return s.replace(/\s+/g, " ").trim();
}

const OCR_DIGIT_CANDIDATE = /^[(-]?[\dOoIl|SB]+(?:[.,][\dOoIl|SB]+)*[)-]?$/;

function fixOcrDigits(token: string): string {
  if (!OCR_DIGIT_CANDIDATE.test(token)) return token;
  const digitCount = (token.match(/\d/g) ?? []).length;
  if (digitCount === 0) return token;
  const hasSeparator = token.includes(".") || token.includes(",");
  if (!hasSeparator && token.length < 4) return token;
  const letterCount = token.replace(/[^OoIl|SB]/g, "").length;
  // Tanpa pemisah ribuan, minta mayoritas karakter sudah berupa digit
  // supaya kata seperti "BOSS" tidak ikut diubah.
  if (!hasSeparator && digitCount <= letterCount) return token;
  return token.replace(/[Oo]/g, "0").replace(/[Il|]/g, "1").replace(/S/g, "5").replace(/B/g, "8");
}

// Token angka yang sudah diparse.
type Num = {
  value: number;
  negative: boolean;
  moneyLike: boolean; // punya pemisah ribuan / akhiran K -> hampir pasti nominal uang
};

const isQtyLike = (n: Num) => !n.moneyLike && !n.negative && n.value > 0 && n.value <= 999;
const isPlausibleMoney = (n: Num) => n.moneyLike || n.value >= 1000;

const AMOUNT_RE = /^(-)?(\()?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)(\))?(-)?$/;
const K_RE = /^(\d+(?:[.,]\d{1,3})?)\s*(k|rb|ribu)$/i;

function parseNum(token: string): Num | null {
  const t = token.replace(/^:+|:+$/g, "");
  if (t === "") return null;

  const k = K_RE.exec(t);
  if (k) {
    const v = Number(k[1].replace(",", "."));
    if (Number.isNaN(v)) return null;
    return { value: Math.round(v * 1000), negative: false, moneyLike: true };
  }

  const m = AMOUNT_RE.exec(t);
  if (!m) return null;
  if ((m[2] !== undefined) !== (m[4] !== undefined)) return null; // kurung tidak seimbang
  const parens = m[2] !== undefined;
  let body = m[3];
  const moneyLike = /\d[.,]\d{3}/.test(body);
  if (parens && !moneyLike) return null; // "(021)" dsb -> bukan nominal
  // Angka panjang tanpa pemisah = nomor struk / barcode / telepon, bukan harga.
  if (!moneyLike && /^\d{8,}$/.test(body)) return null;

  // Buang bagian desimal (",00" / ".00") kalau ada.
  body = body.replace(/[.,]\d{1,2}$/, "");
  const value = Number(body.replace(/[.,]/g, ""));
  if (!Number.isInteger(value)) return null;
  return { value, negative: m[1] !== undefined || m[5] !== undefined || parens, moneyLike };
}

// ---------------------------------------------------------------------------
// 4. Interpretasi baris item
// ---------------------------------------------------------------------------

type Tok = { raw: string; num: Num | null; isX: boolean; isAt: boolean };

const isNumericTok = (t: Tok) => t.num !== null || t.isX || t.isAt;

type ParsedRow = { name: string; qty: number | null; total: number | null };

const hasName = (p: ParsedRow) => (p.name.match(LETTER_RE) ?? []).length >= 2;

function tokenize(row: string): Tok[] {
  const out: Tok[] = [];
  for (const raw of row.split(" ")) {
    if (raw === "" || raw === "|") continue;
    if (raw.toLowerCase() === "x") {
      out.push({ raw, num: null, isX: true, isAt: false });
    } else if (raw.startsWith("@")) {
      const n = raw.length > 1 ? parseNum(raw.slice(1)) : null;
      out.push({ raw: "@", num: null, isX: false, isAt: true });
      if (n) out.push({ raw: raw.slice(1), num: n, isX: false, isAt: false });
    } else if (raw === ":" || raw === "-") {
      out.push({ raw, num: null, isX: false, isAt: false }); // tanda baca, dibuang nanti
    } else {
      out.push({ raw, num: parseNum(raw), isX: false, isAt: false });
    }
  }
  return out;
}

function parseItemRow(row: string): ParsedRow {
  let toks = tokenize(row);
  const nameOf = (ts: Tok[]) => cleanName(ts.map((t) => t.raw).join(" "));

  // "1x149,000 OTOPROJECT CAR CHARGER": qty x harga di depan, nama di belakang.
  if (
    toks.length >= 4 &&
    toks[0].num &&
    isQtyLike(toks[0].num) &&
    toks[1].isX &&
    toks[2].num &&
    isPlausibleMoney(toks[2].num) &&
    !isNumericTok(toks[3]) &&
    /[A-Za-z]/.test(toks[3].raw) &&
    !toks.slice(3).some((t) => t.num !== null)
  ) {
    const qty = toks[0].num.value;
    return { name: nameOf(toks.slice(3)), qty, total: qty * toks[2].num.value };
  }

  // Qty di depan: "2 Nasi Goreng ..." / "2 x Nasi Goreng ...".
  let prefixQty: number | null = null;
  if (toks.length >= 2 && toks[0].num && isQtyLike(toks[0].num) && toks[0].num.value <= 99) {
    let next = 1;
    if (toks[next].isX && toks.length > 2) next++;
    if (!isNumericTok(toks[next]) && /[A-Za-z]/.test(toks[next].raw)) {
      prefixQty = toks[0].num.value;
      toks = toks.slice(next);
    }
  }

  // Ekor numerik dari kanan.
  let tailStart = toks.length;
  while (tailStart > 0) {
    const t = toks[tailStart - 1];
    if (isNumericTok(t) || t.raw === ":" || t.raw === "-") tailStart--;
    else break;
  }
  let nameToks = toks.slice(0, tailStart);
  let tail = toks.slice(tailStart).filter(isNumericTok);

  // Coba interpretasi; kalau gagal, geser angka terdepan ke nama
  // (mis. "TEH PUCUK 350 1 4.000 4.000" -> nama "TEH PUCUK 350").
  while (tail.length > 0) {
    const result = interpretTail(tail, prefixQty);
    if (result) return { name: nameOf(nameToks), qty: result.qty, total: result.total };
    nameToks = [...nameToks, tail[0]];
    tail = tail.slice(1);
  }
  return { name: nameOf(nameToks), qty: prefixQty, total: null };
}

// Mengembalikan qty + total. `total` boleh null (baris hanya berisi qty).
function interpretTail(
  tail: Tok[],
  prefixQty: number | null,
): { qty: number; total: number | null } | null {
  const xIdx = tail.findIndex((t) => t.isX);
  const atIdx = tail.findIndex((t) => t.isAt);
  const nums = tail.filter((t) => t.num !== null).map((t) => t.num!);
  if (nums.length === 0) return null;
  if (nums.some((n) => n.negative)) return null;

  const numAt = (i: number) => (i >= 0 && i < tail.length ? tail[i].num : null);

  if (xIdx >= 0) {
    const left = numAt(xIdx - 1);
    let rightIdx = xIdx + 1;
    let rightIsAt = false;
    if (rightIdx < tail.length && tail[rightIdx].isAt) {
      rightIdx++;
      rightIsAt = true;
    }
    const right = numAt(rightIdx);
    const leftIsAt = xIdx - 2 >= 0 && tail[xIdx - 2].isAt;

    let qty: number;
    let price: number | null = null;
    const used = new Set<Num>();
    if (left && right) {
      if (rightIsAt || (isQtyLike(left) && !isQtyLike(right) && !leftIsAt)) {
        qty = left.value;
        price = right.value;
      } else if (leftIsAt || (isQtyLike(right) && !isQtyLike(left))) {
        qty = right.value;
        price = left.value;
      } else {
        qty = left.value;
        price = right.value;
      }
      used.add(left).add(right);
    } else if (right && isQtyLike(right)) {
      qty = right.value;
      used.add(right);
    } else if (left && isQtyLike(left)) {
      qty = left.value;
      used.add(left);
    } else {
      return null;
    }
    const rest = nums.filter((n) => !used.has(n));
    if (rest.length > 1) return null; // terlalu banyak angka, biar digeser ke nama
    let total: number | null = rest.length > 0 ? rest[rest.length - 1].value : null;
    total ??= price !== null ? qty * price : null;
    if (qty <= 0 || qty > 999) return null;
    if (total !== null && price === null && total < 1000) return null;
    return { qty, total };
  }

  if (atIdx >= 0) {
    const p = numAt(atIdx + 1);
    if (!p) return null;
    const price = p.value;
    const indexOf = (n: Num) => tail.findIndex((t) => t.num === n);
    const before = nums.filter((n) => indexOf(n) < atIdx);
    const after = nums.filter((n) => indexOf(n) > atIdx + 1);
    if (before.length > 1 || after.length > 1) return null;
    let qty: number | null = before.length > 0 && isQtyLike(before[0]) ? before[0].value : null;
    let total: number | null = null;
    if (after.length > 0) {
      total = after[0].value;
      if (qty === null && price > 0 && total % price === 0) qty = total / price;
    }
    qty ??= prefixQty ?? 1;
    total ??= qty * price;
    return { qty, total };
  }

  if (nums.length === 1) {
    const n = nums[0];
    if (!isPlausibleMoney(n)) {
      // "Nasi Goreng 2" -> qty saja, harga di baris berikutnya.
      if (prefixQty === null && isQtyLike(n) && n.value <= 99 && tail.length === 1) {
        return { qty: n.value, total: null };
      }
      return null;
    }
    return { qty: prefixQty ?? 1, total: n.value };
  }

  if (nums.length === 2) {
    const [a, b] = nums;
    if (isQtyLike(a) && a.value <= 99 && isPlausibleMoney(b)) return { qty: a.value, total: b.value };
    if (isPlausibleMoney(a) && isPlausibleMoney(b)) {
      // "Mie Ayam 18.000 36.000" -> qty = 36.000 / 18.000.
      if (a.value > 0 && b.value >= a.value && b.value % a.value === 0 && b.value / a.value <= 99) {
        return { qty: b.value / a.value, total: b.value };
      }
      return null; // tidak konsisten -> angka pertama mungkin bagian nama
    }
    if (isPlausibleMoney(a) && isQtyLike(b) && b.value <= 99) return { qty: b.value, total: a.value * b.value };
    return null; // angka kecil semua, mis. "PLASTIK 1 200" -> tidak bisa dipastikan
  }

  if (nums.length === 3) {
    const [a, b, c] = nums;
    const approx = (x: number, y: number) => Math.abs(x - y) <= Math.max(y * 0.02, 2);
    if (isQtyLike(a) && approx(a.value * b.value, c.value)) return { qty: a.value, total: c.value };
    if (isQtyLike(b) && approx(a.value * b.value, c.value)) return { qty: b.value, total: c.value };
  }
  return null;
}

function cleanName(raw: string): string {
  return raw
    .trim()
    .replace(/^\d{5,}\s+/, "") // kode barang / barcode di depan
    .replace(/\s+\d{5,}$/, "") // ... atau di belakang
    .replace(/^\d{1,2}[.)]\s+/, "") // penomoran "1." / "01)"
    .replace(/^[\s\-+*•·>:#|.~]+/, "")
    .replace(/[\s\-*:@|=.xX]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// 5. Parser utama
// ---------------------------------------------------------------------------

function amountsIn(row: string): Num[] {
  const out: Num[] = [];
  for (const raw of row.split(" ")) {
    if (raw.includes("%")) continue;
    let token = raw.replace(/@/g, "");
    // Kurung yang tidak berpasangan, mis. "19.909)" di akhir baris.
    if (token.endsWith(")") && !token.includes("(")) token = token.slice(0, -1);
    if (token.startsWith("(") && !token.includes(")")) token = token.slice(1);
    const n = parseNum(token);
    if (n) out.push(n);
  }
  return out;
}

function percentIn(row: string): number | null {
  const m = PERCENT_RE.exec(row);
  return m ? Number(m[1].replace(",", ".")) : null;
}

// Nominal terakhir di baris ringkasan (biasanya rata kanan).
function lastAmount(row: string): number | null {
  const nums = amountsIn(row);
  return nums.length > 0 ? nums[nums.length - 1].value : null;
}

const sumItems = (items: BillItem[]) => items.reduce((sum, it) => sum + it.qty * it.price, 0);

export function parseReceiptRows(rawRows: string[]): ReceiptParseResult {
  const rows = rawRows.map(normalizeRow);
  const result = parseNormalizedRows(rows);
  if (result.items.length > 0) return result;

  // Tidak ada item sama sekali: coba baca sebagai nota tulisan tangan yang menulis harga
  // dalam ribuan ("Es teh 5" = Rp5.000).
  const thousands = toThousandsRows(rows);
  if (thousands === null) return result;
  return parseNormalizedRows(thousands);
}

// Nota tulisan tangan: angka kecil (1–999) setelah nama barang dianggap ribuan.
// Hanya dipakai kalau minimal 2 baris cocok polanya, supaya struk biasa tidak ikut berubah.
function toThousandsRows(rows: string[]): string[] | null {
  let candidates = 0;
  const converted = rows.map((row) => {
    if (NOISE_RE.test(row)) return row;
    // Angka 1 tulisan tangan sering terbaca "I", "l", atau "|".
    const tokens = row.split(" ").map((t, i) => (i === 0 && /^[Il|]$/.test(t) ? "1" : t));
    const firstWord = tokens.findIndex((t) => /[A-Za-z]{2,}/.test(t));
    if (firstWord < 0) return row;
    let changed = false;
    const out = tokens.map((t, i) => {
      if (i > firstWord && /^\d{1,3}$/.test(t) && Number(t) > 0) {
        changed = true;
        return `${t}rb`;
      }
      return t;
    });
    if (changed) candidates++;
    return out.join(" ");
  });
  return candidates >= 2 ? converted : null;
}

function parseNormalizedRows(rows: string[]): ReceiptParseResult {
  const items: BillItem[] = [];
  let nextId = 1;

  let pendingName: string | null = null; // nama item yang harganya ada di baris berikutnya
  let pendingQty: number | null = null;
  let pendingRow = -1;
  // `as`: nilainya diubah dari dalam addItem(); tanpa ini TypeScript mengira selalu null.
  let lastItem = null as BillItem | null;
  let lastDiscountedItem = null as BillItem | null;
  let rowsSinceLastItem = 999;

  let inFooter = false;
  let hasTaxLine = false;
  let taxIncluded = false;

  let subtotal: number | null = null;
  let total: number | null = null;
  let totalIsGrand = false;
  let taxAmount: number | null = null;
  let taxPercent: number | null = null;
  let serviceAmount: number | null = null;
  let servicePercent: number | null = null;
  let itemDiscount = 0;
  let globalDiscount = 0;
  let globalDiscountPercent: number | null = null;

  function addItem(name: string, qty: number, totalPrice: number) {
    const safeQty = qty > 0 ? qty : 1;
    const item: BillItem = { id: nextId++, name, qty: safeQty, price: Math.round(totalPrice / safeQty) };
    items.push(item);
    lastItem = item;
    rowsSinceLastItem = 0;
  }

  function clearPending() {
    pendingName = null;
    pendingQty = null;
  }

  // Ada baris ringkasan (pajak/service/total/diskon) dalam 3 baris berikutnya?
  function summaryAhead(from: number, onlyTotal = false): boolean {
    let seen = 0;
    for (let j = from + 1; j < rows.length && seen < 3; j++) {
      const r = rows[j];
      if (r === "" || SEPARATOR_ONLY_RE.test(r)) continue;
      seen++;
      const l = canonicalLabel(r.toLowerCase());
      if (TOTAL_RE.test(l)) return true;
      if (onlyTotal) continue;
      if (TAX_RE.test(l) || SERVICE_RE.test(l) || SUBTOTAL_RE.test(l) || DISCOUNT_RE.test(l)) return true;
    }
    return false;
  }

  // Baris "nama + nominal" yang nominalnya sama dengan jumlah semua item sebelumnya dan diikuti
  // baris pajak/service/total -> itu subtotal yang labelnya salah terbaca OCR (mis. "Subtc tal").
  function looksLikeHiddenSubtotal(index: number, labelText: string, qty: number, amount: number) {
    if (items.length < 2 || qty !== 1) return false;
    const sum = sumItems(items);
    if (Math.abs(amount - sum) > Math.max(2, sum * 0.002)) return false;
    return labelText.trimEnd().endsWith(":") || summaryAhead(index);
  }

  for (let ri = 0; ri < rows.length; ri++) {
    const row = rows[ri];
    rowsSinceLastItem++;
    if (row === "" || SEPARATOR_ONLY_RE.test(row)) continue;
    const lower = canonicalLabel(row.toLowerCase());

    if (TAX_INCLUSIVE_RE.test(lower)) {
      taxIncluded = true;
      hasTaxLine = true;
    }
    if (DPP_RE.test(lower)) {
      // "DPP : 45.455" (dasar pengenaan pajak) -> info saja. Kalau satu baris dengan
      // "PPN 4.545", ambil nominal PPN-nya.
      const ppn = INLINE_TAX_RE.exec(row);
      if (ppn) taxAmount ??= parseNum(ppn[2])?.value ?? null;
      if (items.length > 0) inFooter = true;
      continue;
    }

    // --- Ringkasan / footer ----------------------------------------------------
    if (DISCOUNT_SUMMARY_RE.test(lower)) {
      // "Total Diskon" / "Anda Hemat": hanya dipakai kalau diskon per item tidak terbaca.
      const amount = lastAmount(row);
      if (itemDiscount === 0 && globalDiscount === 0 && amount !== null && amount > 0) {
        globalDiscount = amount;
      }
      inFooter = inFooter || items.length > 0;
      continue;
    }

    if (SUBTOTAL_RE.test(lower)) {
      const amount = lastAmount(row);
      if (amount !== null && amount > 0) subtotal ??= amount;
      if (items.length > 0) inFooter = true;
      continue;
    }

    if (TOTAL_RE.test(lower)) {
      const amount = lastAmount(row);
      const grand = GRAND_RE.test(lower);
      if (amount !== null && amount > 0 && (total === null || (grand && !totalIsGrand))) {
        total = amount;
        totalIsGrand = grand;
      }
      if (items.length > 0) inFooter = true;
      continue;
    }

    const isTax = TAX_RE.test(lower);
    const isService = SERVICE_RE.test(lower);
    if (isTax || (isService && (items.length > 0 || PERCENT_RE.test(lower)))) {
      hasTaxLine = true;
      const pct = percentIn(row);
      const amount = lastAmount(row);
      if (isTax && isService) {
        // "Tax & Service" satu baris -> anggap pajak.
        taxAmount ??= amount;
        taxPercent ??= pct;
      } else if (isTax) {
        if (amount !== null && amount > 0) taxAmount = (taxAmount ?? 0) + amount;
        taxPercent ??= pct;
      } else {
        if (amount !== null && amount > 0) serviceAmount = (serviceAmount ?? 0) + amount;
        servicePercent ??= pct;
      }
      if (items.length > 0) inFooter = true;
      continue;
    }

    const amounts = amountsIn(row);
    const isDiscount =
      DISCOUNT_RE.test(lower) ||
      (amounts.length > 0 && amounts[amounts.length - 1].negative && amounts[amounts.length - 1].value > 0);
    if (isDiscount) {
      // Voucher / poin SETELAH total = cara bayar, bukan diskon (mis. "VOUCHER ONLINE : 50.000"
      // di bawah Grand Total). Kecuali masih ada baris total lagi sesudahnya.
      if (total !== null && !summaryAhead(ri, true)) continue;

      const amount = amounts.length > 0 ? amounts[amounts.length - 1].value : null;
      const pct = percentIn(row);
      const li: BillItem | null = lastItem;
      const itemsSoFar = sumItems(items);
      // Diskon persen yang nominalnya cocok dengan total transaksi (mis. "Disc Member 5% 3.700")
      // -> diskon transaksi, bukan per item.
      const looksGlobal =
        GLOBAL_DISCOUNT_RE.test(lower) ||
        (li !== null &&
          pct !== null &&
          amount !== null &&
          items.length > 1 &&
          Math.abs(amount - (itemsSoFar * pct) / 100) <
            Math.abs(amount - (li.qty * li.price * pct) / 100));
      const liTotal = li === null ? 0 : li.qty * li.price;
      const perItemDiscount =
        li === null
          ? 0
          : amount !== null && amount > 0
            ? amount
            : pct !== null
              ? Math.round((liTotal * pct) / 100)
              : 0;
      if (
        !inFooter &&
        li !== null &&
        rowsSinceLastItem <= 2 &&
        !looksGlobal &&
        perItemDiscount > 0 &&
        perItemDiscount <= liTotal
      ) {
        // Diskon per item -> potong langsung ke harga item sebelumnya.
        li.price = Math.round((liTotal - perItemDiscount) / li.qty);
        itemDiscount += perItemDiscount;
        lastDiscountedItem = li;
        rowsSinceLastItem = 0; // modifier/diskon berikutnya masih nempel ke item ini
      } else if (amount !== null && amount > 0) {
        globalDiscount += amount;
      } else if (pct !== null) {
        globalDiscountPercent ??= pct;
      }
      continue;
    }

    if (PAYMENT_RE.test(lower)) {
      if (items.length > 0) inFooter = true;
      continue;
    }

    if (inFooter) continue;

    // --- Header / info toko ------------------------------------------------------
    if (NOISE_RE.test(lower) || DATE_TIME_RE.test(lower)) {
      clearPending();
      continue;
    }

    // --- Modifier / add-on: "+ Extra Keju 5.000", "- Less Sugar" -----------------
    if (MODIFIER_RE.test(row)) {
      const li: BillItem | null = lastItem;
      const parsed = parseItemRow(row);
      if (li !== null && rowsSinceLastItem <= 3) {
        if (parsed.total !== null && parsed.total > 0) {
          // Harga add-on biasanya sudah total untuk qty item induk.
          const newTotal = li.qty * li.price + parsed.total;
          li.name = `${li.name} + ${parsed.name}`;
          li.price = Math.round(newTotal / li.qty);
        }
        rowsSinceLastItem = 0;
      }
      continue;
    }

    // --- Baris item ---------------------------------------------------------------
    const parsed = parseItemRow(row);

    if (
      parsed.total !== null &&
      parsed.total > 0 &&
      looksLikeHiddenSubtotal(
        ri,
        hasName(parsed) ? row.split(/\d/)[0] : (pendingName ?? ""),
        parsed.qty ?? 1,
        parsed.total,
      )
    ) {
      subtotal ??= parsed.total;
      inFooter = true;
      clearPending();
      continue;
    }

    if (hasName(parsed)) {
      if (parsed.total !== null && parsed.total > 0) {
        addItem(parsed.name, parsed.qty ?? 1, parsed.total);
        clearPending();
      } else if (
        pendingName !== null &&
        pendingQty === null &&
        parsed.qty === null &&
        pendingRow === ri - 1 &&
        isWrappedName(pendingName, parsed.name)
      ) {
        // Nama panjang yang terpotong ke baris berikutnya, mis.
        // "Chicken Karaage Spicy Buldak (is" + "i 3Pcs)".
        pendingName = `${pendingName} ${parsed.name}`;
        pendingRow = ri;
      } else {
        // Nama saja (harga di baris berikutnya), mungkin dengan qty.
        pendingName = parsed.name;
        pendingQty = parsed.qty;
        pendingRow = ri;
      }
      continue;
    }

    // Baris angka saja: "2 x 25.000 50.000", "50.000", "@25.000".
    if (parsed.total === 0) {
      // Item gratis / isi paket ("1x @0 0"): tidak dicatat, namanya juga dibuang.
      clearPending();
      continue;
    }
    if (parsed.total === null) continue;
    const qty = parsed.qty ?? 1;
    const li: BillItem | null = lastItem;
    if (
      li !== null &&
      li === lastDiscountedItem &&
      rowsSinceLastItem <= 4 &&
      Math.abs(li.qty * li.price - parsed.total) <= 2
    ) {
      // Harga akhir setelah diskon item, ditulis ulang di bawahnya (mis. Ace Hardware:
      // "Disc. 9,100" ... "139,900"). Bukan item baru.
      clearPending();
      continue;
    }
    if (pendingName !== null) {
      addItem(pendingName, qty === 1 && pendingQty !== null ? pendingQty : qty, parsed.total);
      clearPending();
    } else if (li !== null && rowsSinceLastItem <= 2 && qty > 1 && Math.abs(li.qty * li.price - parsed.total) <= 2) {
      // Rincian "2 x 25.000" di bawah item yang sudah ada harganya.
      li.qty = qty;
      li.price = Math.round(parsed.total / qty);
      rowsSinceLastItem = 0;
    }
  }

  return summarize({
    items,
    rows,
    subtotal,
    total,
    taxAmount,
    taxPercent,
    serviceAmount,
    servicePercent,
    itemDiscount,
    globalDiscount,
    globalDiscountPercent,
    hasTaxLine,
    taxIncluded,
  });
}

// Baris nama berikutnya adalah sambungan nama sebelumnya kalau kurung belum ditutup
// atau sambungannya diawali huruf kecil / kurung tutup.
function isWrappedName(previous: string, next: string): boolean {
  const open = (previous.match(/\(/g) ?? []).length;
  const close = (previous.match(/\)/g) ?? []).length;
  return open > close || /^[a-z)]/.test(next);
}

// Angka-angka yang terkumpul dari struk (oleh parser, atau oleh AI di aiReceipt.ts).
export type ReceiptTotals = {
  items: BillItem[];
  rows: string[];
  subtotal: number | null;
  total: number | null;
  taxAmount: number | null;
  taxPercent: number | null;
  serviceAmount: number | null;
  servicePercent: number | null;
  itemDiscount: number;
  globalDiscount: number;
  globalDiscountPercent: number | null;
  hasTaxLine: boolean;
  taxIncluded: boolean;
};

// Rekonsiliasi ringkasan: hitung saran persen pajak & service dari nominal di struk.
export function summarize(c: ReceiptTotals): ReceiptParseResult {
  const itemsSum = sumItems(c.items);
  let globalDiscount = c.globalDiscount;
  if (globalDiscount === 0 && c.globalDiscountPercent !== null) {
    globalDiscount = Math.round(((c.subtotal ?? itemsSum) * c.globalDiscountPercent) / 100);
  }
  // Kalau "subtotal" ternyata sama dengan total item SEBELUM diskon per item, jangan potong dua kali.
  const baseSubtotal =
    c.subtotal !== null &&
    Math.abs(c.subtotal - itemsSum) > 2 &&
    Math.abs(c.subtotal - (itemsSum + c.itemDiscount)) <= 2
      ? itemsSum
      : (c.subtotal ?? itemsSum);
  const base = Math.max(baseSubtotal - globalDiscount, 0);

  const service =
    (c.serviceAmount ?? 0) > 0
      ? c.serviceAmount!
      : c.servicePercent !== null
        ? Math.round((base * c.servicePercent) / 100)
        : 0;
  const suggestedServicePercent =
    service > 0 && base > 0 ? niceRate((service / base) * 100, c.servicePercent) : 0;

  // Harga sudah termasuk pajak? Cocokkan dengan total struk.
  let taxIncluded = c.taxIncluded;
  if (!taxIncluded && c.total !== null && (c.taxAmount ?? 0) > 0) {
    const withoutTax = base + service;
    const withTax = withoutTax + c.taxAmount!;
    if (
      Math.abs(c.total - withoutTax) < Math.abs(c.total - withTax) &&
      Math.abs(c.total - withoutTax) <= Math.max(c.total * 0.01, 100)
    ) {
      taxIncluded = true;
    }
  }

  // Dasar pajak: subtotal saja, atau subtotal + service. Pilih yang menghasilkan tarif wajar
  // (10%, 11%, ...) atau yang cocok dengan total.
  let suggestedTaxPercent = 0;
  let taxOnService = false;
  if (taxIncluded) {
    suggestedTaxPercent = 0;
  } else if ((c.taxAmount ?? 0) > 0 && base > 0) {
    const r1 = (c.taxAmount! / base) * 100;
    const r2 = service > 0 ? (c.taxAmount! / (base + service)) * 100 : Infinity;
    taxOnService = service > 0 && rateScore(r2, c.taxPercent) < rateScore(r1, c.taxPercent);
    suggestedTaxPercent = niceRate(taxOnService ? r2 : r1, c.taxPercent);
  } else if (c.taxPercent !== null) {
    suggestedTaxPercent = c.taxPercent;
    if (service > 0) {
      taxOnService = true; // kebiasaan umum restoran di Indonesia
      if (c.total !== null) {
        const without = base + service + (base * c.taxPercent) / 100;
        const withService = base + service + ((base + service) * c.taxPercent) / 100;
        taxOnService = Math.abs(c.total - withService) <= Math.abs(c.total - without);
      }
    }
  } else if (c.hasTaxLine && c.taxAmount === null && c.serviceAmount === null && c.servicePercent === null) {
    suggestedTaxPercent = 10;
  }
  if (suggestedTaxPercent > 30) suggestedTaxPercent = c.taxPercent ?? 10; // salah baca, fallback

  return {
    items: c.items,
    receiptSubtotal: c.subtotal,
    receiptTotal: c.total,
    taxAmount: c.taxAmount,
    serviceAmount: c.serviceAmount,
    discount: globalDiscount,
    taxIncluded,
    suggestedTaxPercent,
    suggestedServicePercent,
    taxOnService,
    rows: c.rows,
  };
}

// Peringatan di layar Items kalau angka hasil scan tidak cocok dengan angka di struk
// (tanda ada item yang terlewat atau salah baca). null = cocok / tidak bisa dicek.
export function receiptMismatch(
  receipt: { subtotal: number | null; total: number | null },
  itemsSubtotal: number,
  discount: number,
  billTotal: number,
): string | null {
  if (receipt.subtotal !== null) {
    const matches =
      Math.abs(receipt.subtotal - itemsSubtotal) <= 2 ||
      Math.abs(receipt.subtotal - (itemsSubtotal - discount)) <= 2;
    if (matches) return null;
    return (
      `The receipt says subtotal ${formatRupiah(receipt.subtotal)}, the items here add up to ` +
      `${formatRupiah(itemsSubtotal)}. An item may be missing or misread.`
    );
  }
  if (receipt.total !== null && Math.abs(receipt.total - billTotal) > 100) {
    return (
      `The receipt total is ${formatRupiah(receipt.total)}, here it's ${formatRupiah(Math.round(billTotal))}. ` +
      "Check the items, tax and service."
    );
  }
  return null;
}

const COMMON_RATES = [10, 11, 12, 5, 2.5, 7.5, 8, 7, 6, 15];

// Seberapa jauh tarif dari tarif yang lazim (makin kecil makin wajar).
function rateScore(rate: number, printed: number | null): number {
  if (!Number.isFinite(rate)) return Infinity;
  if (printed !== null) return Math.abs(rate - printed);
  return Math.min(...COMMON_RATES.map((t) => Math.abs(rate - t)));
}

// Bulatkan tarif kalau dekat angka bulat/setengah (selisih karena pembulatan rupiah di struk);
// kalau tidak, simpan 2 desimal supaya nominalnya pas.
function niceRate(rate: number, printed: number | null): number {
  if (printed !== null && Math.abs(rate - printed) <= 0.1) return printed;
  if (Math.abs(rate - Math.round(rate)) <= 0.05) return Math.round(rate);
  const half = Math.round(rate * 2) / 2;
  if (Math.abs(rate - half) <= 0.03) return half;
  return Math.round(rate * 100) / 100;
}

// Kata kunci label ringkasan + toleransi salah huruf (edit distance).
const LABEL_KEYWORDS: Record<string, number> = {
  subtotal: 2,
  grandtotal: 2,
  total: 1,
  service: 1,
  discount: 1,
  diskon: 1,
  pajak: 1,
};

// Perbaiki label ringkasan yang salah baca OCR di awal baris, mis.
// "subtc tal :" -> "subtotal :", "grand tota1" -> "grand total", "servlce" -> "service".
export function canonicalLabel(lower: string): string {
  const m = /^([a-z0-9]+)(\s+[a-z0-9]+)?/.exec(lower);
  if (!m) return lower;
  const w1 = m[1];
  const w2 = m[2]?.trim();
  if (w1 in LABEL_KEYWORDS) return lower; // sudah benar
  for (const useTwo of [true, false]) {
    if (useTwo && w2 === undefined) continue;
    const candidate = useTwo ? `${w1}${w2}` : w1;
    if (candidate.length < 5 || !/[a-z]/.test(candidate)) continue;
    for (const [keyword, tolerance] of Object.entries(LABEL_KEYWORDS)) {
      if (Math.abs(candidate.length - keyword.length) > tolerance) continue;
      const d = levenshtein(candidate, keyword);
      if (d <= tolerance && d < keyword.length / 3) {
        const label = keyword === "grandtotal" ? "grand total" : keyword;
        const consumed = useTwo ? m[0].length : w1.length;
        return label + lower.slice(consumed);
      }
    }
  }
  return lower;
}

function levenshtein(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
}
