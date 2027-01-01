import { planQuickAdds } from "../quickAddQueue";

const bca = {
  id: 1,
  name: "BCA",
  type: "bank" as const,
  balance: 100_000,
  isArchived: false,
  excludeFromTotal: false,
};
const gopay = { ...bca, id: 2, name: "GoPay", type: "ewallet" as const, balance: 50_000 };
const card = { ...bca, id: 3, name: "BNI CC", type: "credit_card" as const, balance: 0 };

const note = (text: string, id = text) => ({ id, text, createdAt: 1_798_784_460_465 });

describe("planQuickAdds", () => {
  it("accepts a complete note", () => {
    const { ready, review } = planQuickAdds([note("kopi 25rb bca")], [bca, gopay]);
    expect(review).toEqual([]);
    expect(ready).toHaveLength(1);
    expect(ready[0].wallet.id).toBe(1);
    expect(ready[0].parsed).toMatchObject({ type: "expense", amount: 25_000, note: "kopi" });
  });

  it("sends a note without an amount or a wallet to review", () => {
    const { ready, review } = planQuickAdds([note("kopi bca"), note("kopi 25rb")], [bca, gopay]);
    expect(ready).toEqual([]);
    expect(review.map((entry) => entry.reason)).toEqual(["amount", "wallet"]);
  });

  it("uses the only active wallet when none is named", () => {
    const archived = { ...gopay, isArchived: true };
    const { ready } = planQuickAdds([note("kopi 25rb")], [bca, archived]);
    expect(ready[0].wallet.id).toBe(1);
  });

  it("does not match an archived wallet", () => {
    const { review } = planQuickAdds(
      [note("kopi 25rb gopay")],
      [bca, card, { ...gopay, isArchived: true }],
    );
    expect(review[0].reason).toBe("wallet");
  });

  it("keeps a running balance between notes", () => {
    const { ready, review } = planQuickAdds(
      [note("makan 80rb bca"), note("bensin 30rb bca"), note("parkir 20rb bca")],
      [bca, gopay],
    );
    // 100rb - 80rb = 20rb left: 30rb doesn't fit, 20rb does.
    expect(ready.map((entry) => entry.item.text)).toEqual(["makan 80rb bca", "parkir 20rb bca"]);
    expect(review[0]).toMatchObject({ reason: "balance", item: { text: "bensin 30rb bca" } });
  });

  it("counts income from an earlier note", () => {
    const { ready } = planQuickAdds(
      [note("+gaji 1jt bca"), note("sewa 900rb bca")],
      [bca, gopay],
    );
    expect(ready).toHaveLength(2);
  });

  it("lets a credit card go below zero", () => {
    const { ready } = planQuickAdds([note("tiket 2jt bni cc")], [bca, card]);
    expect(ready).toHaveLength(1);
  });
});
