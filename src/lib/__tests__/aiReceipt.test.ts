import { AiReceiptError, buildGroqRequest, parseAiReply, RECEIPT_SCHEMA } from "../aiReceipt";

const reply = (data: object) => JSON.stringify(data);

describe("buildGroqRequest", () => {
  it("gambar base64 + JSON Schema strict", () => {
    const body = buildGroqRequest("qwen/qwen3.8-27b", "AAAA", "schema");
    expect(body.model).toBe("qwen/qwen3.8-27b");
    expect(body.messages[0].content[1]).toEqual({
      type: "image_url",
      image_url: { url: "data:image/jpeg;base64,AAAA" },
    });
    expect(body.response_format).toEqual({
      type: "json_schema",
      json_schema: { name: "receipt", strict: true, schema: RECEIPT_SCHEMA },
    });
  });

  it("mode cadangan: JSON biasa", () => {
    expect(buildGroqRequest("m", "AAAA", "json").response_format).toEqual({ type: "json_object" });
  });
});

describe("parseAiReply", () => {
  it("Shabu Shaburi: service 7,5% dan PB1 10% dari subtotal + service", () => {
    const r = parseAiReply(
      reply({
        items: [{ name: "SHABU REGULAR (ADULT)", qty: 2, price: 219000 }],
        subtotal: 438000,
        discount: 0,
        service: 32850,
        tax: 47085,
        taxIncluded: false,
        total: 517935,
      }),
    );
    expect(r.items).toEqual([{ id: 1, name: "SHABU REGULAR (ADULT)", qty: 2, price: 219000 }]);
    expect(r.suggestedServicePercent).toBe(7.5);
    expect(r.suggestedTaxPercent).toBe(10);
    expect(r.taxOnService).toBe(true);
    expect(r.receiptTotal).toBe(517935);
  });

  it("harga sudah termasuk pajak -> pajak tidak ditambahkan", () => {
    const r = parseAiReply(
      reply({
        items: [{ name: "Chicken Katsu", qty: 1, price: 21000 }],
        subtotal: 0,
        discount: 0,
        service: 0,
        tax: 1909,
        taxIncluded: true,
        total: 21000,
      }),
    );
    expect(r.taxIncluded).toBe(true);
    expect(r.suggestedTaxPercent).toBe(0);
    expect(r.receiptSubtotal).toBeNull(); // 0 = tidak tertulis di struk
  });

  it("item kosong / Rp0 dibuang, angka teks & desimal dibereskan, qty minimal 1", () => {
    const r = parseAiReply(
      reply({
        items: [
          { name: "Es Teh", qty: 0, price: "7.000" },
          { name: "Telur (paket)", qty: 1, price: 0 },
          { name: "  ", qty: 1, price: 5000 },
          { name: "Kerupuk", qty: 2, price: 2500.4 },
        ],
        subtotal: 0,
        discount: 0,
        service: 0,
        tax: 0,
        taxIncluded: false,
        total: 0,
      }),
    );
    expect(r.items).toEqual([
      { id: 1, name: "Es Teh", qty: 1, price: 7000 },
      { id: 2, name: "Kerupuk", qty: 2, price: 2500 },
    ]);
    expect(r.suggestedTaxPercent).toBe(0);
  });

  it("bagian <think> dan teks di sekitar JSON diabaikan", () => {
    const r = parseAiReply(
      `<think>let me read</think>Here it is: ${reply({
        items: [{ name: "Gyoza", qty: 1, price: 16000 }],
        subtotal: 16000,
        discount: 0,
        service: 0,
        tax: 0,
        taxIncluded: false,
        total: 16000,
      })}`,
    );
    expect(r.items).toHaveLength(1);
  });

  it("diskon tagihan dibawa", () => {
    const r = parseAiReply(
      reply({
        items: [{ name: "Pizza", qty: 1, price: 100000 }],
        subtotal: 100000,
        discount: 10000,
        service: 0,
        tax: 0,
        taxIncluded: false,
        total: 90000,
      }),
    );
    expect(r.discount).toBe(10000);
  });

  it("bukan JSON / tanpa item -> AiReceiptError format", () => {
    expect(() => parseAiReply("sorry, I can't read this")).toThrow(AiReceiptError);
    expect(() =>
      parseAiReply(reply({ items: [], subtotal: 0, discount: 0, service: 0, tax: 0, taxIncluded: false, total: 0 })),
    ).toThrow("No items were found on this receipt.");
  });
});
