// Tahap 13D: membaca foto struk dengan AI (Groq, model yang bisa melihat gambar).
// Foto dikirim ke API Groq bersama instruksi + format JSON yang kita tentukan; balasannya
// divalidasi lalu diubah ke bentuk yang sama dengan hasil parser (ReceiptParseResult), jadi layar
// Items, peringatan selisih, dan hitungan persen pajak/service tidak perlu tahu dari mana hasilnya.
//
// Fungsi murni (buildGroqRequest, parseAiReply) dites di Jest. readReceiptWithAi memanggil internet.

import type { BillItem } from "./billSplit";
import { summarize, type ReceiptParseResult } from "./receiptParser";

export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
// Model Groq yang bisa membaca gambar (Desember 2026). Bisa diganti di Settings kalau Groq
// menggantinya, tanpa build ulang.
export const DEFAULT_AI_MODEL = "qwen/qwen3.8-27b";

const TIMEOUT_MS = 45_000;
const MAX_NAME_LENGTH = 60;

const PROMPT = `You read photos of receipts from Indonesia (restaurants, cafes, shops, handwritten notes) and return their contents as JSON.

Rules:
- All amounts are whole rupiah integers. On Indonesian receipts "." or "," separate thousands: "25.000" and "25,000" both mean 25000. A trailing ",00" or ".00" is cents: drop it.
- Handwritten notes often write prices in thousands: "25" means 25000, "7" means 7000.
- items: every purchased line. name = the item name as printed (short, no codes or barcodes). qty = quantity. price = price PER UNIT after any discount printed for that item.
- Add-ons with their own price (e.g. "+ Extra Cheese 5.000") may be merged into the item above them.
- Skip lines with price 0 (package contents, free items, notes, vouchers worth 0).
- subtotal: the printed subtotal before service and tax. 0 if not printed.
- discount: a discount on the whole bill (NOT per-item discounts, those are already in price). 0 if none.
- service: the service charge amount (Service, SC, S/C). 0 if none.
- tax: the tax amount (PB1, PBJT, PPN, Tax). 0 if none.
- taxIncluded: true if the receipt says prices already include tax ("harga sudah termasuk pajak", "price includes tax", "tax inclusive", DPP lines). Then tax is only information, not added on top.
- total: the grand total to pay. 0 if not printed.
- Not items: payment lines (cash/tunai, change/kembali, QRIS, debit, card), vouchers or points used to pay after the total, store name and address, date, cashier, table, order numbers.

Reply with only this JSON object:
{"items":[{"name":"Nasi Goreng","qty":2,"price":25000}],"subtotal":50000,"discount":0,"service":2500,"tax":5250,"taxIncluded":false,"total":57750}`;

// Format jawaban yang WAJIB diikuti AI (JSON Schema). Dengan strict: true, Groq memaksa model
// mengikuti schema ini persis (semua field wajib ada, tidak boleh ada field lain).
export const RECEIPT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items", "subtotal", "discount", "service", "tax", "taxIncluded", "total"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "qty", "price"],
        properties: {
          name: { type: "string" },
          qty: { type: "integer" },
          price: { type: "integer" },
        },
      },
    },
    subtotal: { type: "integer" },
    discount: { type: "integer" },
    service: { type: "integer" },
    tax: { type: "integer" },
    taxIncluded: { type: "boolean" },
    total: { type: "integer" },
  },
} as const;

// "schema" = format dipaksa lewat JSON Schema (utama). "json" = hanya minta JSON (cadangan kalau
// model tidak mendukung schema); bentuknya tetap dijelaskan di PROMPT.
export type ReplyMode = "schema" | "json";

export function buildGroqRequest(model: string, imageBase64: string, mode: ReplyMode) {
  return {
    model,
    temperature: 0, // jawaban paling "pasti", tidak kreatif
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: PROMPT },
          { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
        ],
      },
    ],
    response_format:
      mode === "schema"
        ? { type: "json_schema", json_schema: { name: "receipt", strict: true, schema: RECEIPT_SCHEMA } }
        : { type: "json_object" },
  };
}

// Jenis kegagalan, supaya halaman bisa memberi pesan yang tepat.
export type AiErrorReason = "key" | "limit" | "network" | "format" | "other";

export class AiReceiptError extends Error {
  reason: AiErrorReason;
  constructor(reason: AiErrorReason, message: string) {
    super(message);
    this.reason = reason;
  }
}

// Angka dari AI -> rupiah bulat >= 0. AI kadang membalas "25.000" (teks) atau 25000.5.
function toRupiah(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(Math.round(value), 0);
  if (typeof value === "string") {
    const digits = value.replace(/[.,]\d{2}$/, "").replace(/\D/g, "");
    return digits === "" ? 0 : Number(digits);
  }
  return 0;
}

// Balasan AI (teks) -> hasil yang sudah divalidasi. Melempar AiReceiptError("format") kalau
// balasannya bukan JSON yang bisa dipakai, atau tidak ada item sama sekali.
export function parseAiReply(content: string): ReceiptParseResult {
  // Model yang "berpikir" bisa menulis <think>...</think> dulu; ambil objek JSON-nya saja.
  const text = content.replace(/<think>[\s\S]*?<\/think>/g, "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  let data: unknown;
  try {
    data = JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new AiReceiptError("format", "The AI reply couldn't be read.");
  }
  if (typeof data !== "object" || data === null) {
    throw new AiReceiptError("format", "The AI reply couldn't be read.");
  }
  const reply = data as Record<string, unknown>;

  const items: BillItem[] = [];
  for (const raw of Array.isArray(reply.items) ? reply.items : []) {
    if (typeof raw !== "object" || raw === null) continue;
    const entry = raw as Record<string, unknown>;
    const name = typeof entry.name === "string" ? entry.name.trim().slice(0, MAX_NAME_LENGTH) : "";
    const price = toRupiah(entry.price);
    const qty = Math.min(Math.max(toRupiah(entry.qty), 1), 999);
    if (name === "" || price <= 0) continue; // item kosong / gratis tidak dipakai
    items.push({ id: items.length + 1, name, qty, price });
  }
  if (items.length === 0) {
    throw new AiReceiptError("format", "No items were found on this receipt.");
  }

  const subtotal = toRupiah(reply.subtotal);
  const total = toRupiah(reply.total);
  const tax = toRupiah(reply.tax);
  const service = toRupiah(reply.service);
  const taxIncluded = reply.taxIncluded === true;

  // Persen pajak & service dihitung dari nominalnya dengan logika parser yang sudah dites.
  return summarize({
    items,
    rows: [],
    subtotal: subtotal > 0 ? subtotal : null,
    total: total > 0 ? total : null,
    taxAmount: tax > 0 ? tax : null,
    taxPercent: null,
    serviceAmount: service > 0 ? service : null,
    servicePercent: null,
    itemDiscount: 0,
    globalDiscount: toRupiah(reply.discount),
    globalDiscountPercent: null,
    hasTaxLine: tax > 0 || taxIncluded,
    taxIncluded,
  });
}

// Kirim foto (JPEG base64) ke Groq dan kembalikan hasil yang sudah divalidasi.
export async function readReceiptWithAi(
  imageBase64: string,
  apiKey: string,
  model: string,
): Promise<ReceiptParseResult> {
  let response = await post(buildGroqRequest(model, imageBase64, "schema"), apiKey);
  // Model tidak mendukung JSON Schema -> ulangi sekali dengan mode JSON biasa.
  if (response.status === 400) {
    const body = await response.text();
    if (/response_format|json_schema|schema/i.test(body)) {
      response = await post(buildGroqRequest(model, imageBase64, "json"), apiKey);
    } else {
      console.error("Groq 400", body);
      throw new AiReceiptError("other", "Groq couldn't read this photo.");
    }
  }

  if (response.status === 401 || response.status === 403) {
    throw new AiReceiptError("key", "The Groq API key isn't valid. Check it in Settings.");
  }
  if (response.status === 429) {
    throw new AiReceiptError("limit", "Groq's free limit is used up for now.");
  }
  if (response.status === 404) {
    throw new AiReceiptError("other", `The AI model "${model}" isn't available. Check it in Settings.`);
  }
  if (!response.ok) {
    console.error("Groq error", response.status, await response.text());
    throw new AiReceiptError("other", `Groq returned an error (${response.status}).`);
  }

  const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = json.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new AiReceiptError("format", "The AI reply was empty.");
  return parseAiReply(content);
}

// POST dengan batas waktu: AbortController membatalkan fetch kalau lebih dari TIMEOUT_MS
// (fetch bawaan tidak punya opsi timeout).
async function post(body: object, apiKey: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(GROQ_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new AiReceiptError("network", "Couldn't reach Groq. Check your internet connection.");
  } finally {
    clearTimeout(timer);
  }
}
