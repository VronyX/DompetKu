import type { Category } from "@/types/category";

import { guessCategoryByKeyword, KEYWORDS } from "../categorize";

// Sama dengan kategori bawaan (migrasi 3 + nama baru di migrasi 11; id-nya contoh saja).
// Ikon & warna tidak dipakai untuk menebak, jadi diisi sama semua.
const categories: Category[] = [
  { id: 1, name: "Food & Drink", type: "expense", icon: "pricetag", color: "gray", isArchived: false },
  { id: 2, name: "Transport", type: "expense", icon: "pricetag", color: "gray", isArchived: false },
  { id: 3, name: "Shopping", type: "expense", icon: "pricetag", color: "gray", isArchived: false },
  { id: 8, name: "Other", type: "expense", icon: "pricetag", color: "gray", isArchived: false },
  // Kategori baru dari migrasi 12.
  { id: 13, name: "Housing", type: "expense", icon: "pricetag", color: "gray", isArchived: false },
  { id: 15, name: "Subscriptions", type: "expense", icon: "pricetag", color: "gray", isArchived: false },
  { id: 18, name: "Gifts & Donations", type: "expense", icon: "pricetag", color: "gray", isArchived: false },
  { id: 23, name: "Refund", type: "income", icon: "pricetag", color: "gray", isArchived: false },
  { id: 9, name: "Salary", type: "income", icon: "pricetag", color: "gray", isArchived: false },
  { id: 11, name: "Other", type: "income", icon: "pricetag", color: "gray", isArchived: false },
];

describe("guessCategoryByKeyword", () => {
  it("kata kunci cocok", () => {
    expect(guessCategoryByKeyword("kopi", "expense", categories)).toBe(1);
    expect(guessCategoryByKeyword("bensin motor", "expense", categories)).toBe(2);
    expect(guessCategoryByKeyword("gaji november", "income", categories)).toBe(9);
  });

  it("huruf besar/kecil tidak dibedakan", () => {
    expect(guessCategoryByKeyword("Kopi Kenangan", "expense", categories)).toBe(1);
  });

  it("dicocokkan per kata utuh", () => {
    // "kopiah" bukan "kopi"
    expect(guessCategoryByKeyword("kopiah", "expense", categories)).toBe(8);
  });

  it("kata paling depan yang menang", () => {
    expect(guessCategoryByKeyword("grab ke indomaret", "expense", categories)).toBe(2);
  });

  it("kata kunci hanya berlaku untuk jenisnya sendiri", () => {
    // "gaji" adalah kata kunci pemasukan; di pengeluaran jatuh ke "Other".
    expect(guessCategoryByKeyword("gaji", "expense", categories)).toBe(8);
  });

  it("tidak cocok -> Other", () => {
    expect(guessCategoryByKeyword("fotokopi", "expense", categories)).toBe(8);
    expect(guessCategoryByKeyword("jual barang", "income", categories)).toBe(11);
  });

  it("kategori baru (migrasi 12), termasuk kata yang pindah dari kategori lama", () => {
    expect(guessCategoryByKeyword("bayar kos", "expense", categories)).toBe(13); // dulu Bills
    expect(guessCategoryByKeyword("netflix", "expense", categories)).toBe(15); // dulu Entertainment
    expect(guessCategoryByKeyword("zakat fitrah", "expense", categories)).toBe(18);
    expect(guessCategoryByKeyword("cashback shopee", "income", categories)).toBe(23); // dulu Bonus
  });

  it("tidak ada kata kunci kembar di dalam satu jenis", () => {
    // Kalau satu kata ada di dua kategori, hanya yang pertama yang pernah terpakai.
    for (const byCategory of Object.values(KEYWORDS)) {
      const all = Object.values(byCategory).flat();
      const duplicates = all.filter((word, index) => all.indexOf(word) !== index);
      expect(duplicates).toEqual([]);
    }
  });

  it("catatan kosong -> null", () => {
    expect(guessCategoryByKeyword(null, "expense", categories)).toBeNull();
    expect(guessCategoryByKeyword("  ", "expense", categories)).toBeNull();
  });

  it("kategori yang diarsipkan dilewati", () => {
    const withArchived = categories.map((c) => (c.id === 1 ? { ...c, isArchived: true } : c));
    expect(guessCategoryByKeyword("kopi", "expense", withArchived)).toBe(8);
  });
});
