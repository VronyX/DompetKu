// Tebak kategori dari catatan transaksi memakai kamus kata kunci.
// Fungsi murni, jadi mudah dites. Tebakan dari RIWAYAT ada di src/db/categories.ts
// dan dicoba lebih dulu (lihat suggestCategory di CategoriesContext).

import type { Category, CategoryType } from "@/types/category";

// Nama kategori (harus sama dengan seed di migrasi 3) -> kata kunci (huruf kecil).
// Dicocokkan per KATA: "kopi susu" cocok dengan "kopi", tapi "kopiah" tidak.
// Catatan: kalau nanti ada fitur ganti nama kategori, kamus ini sebaiknya pindah ke database.
const KEYWORDS: Record<CategoryType, Record<string, string[]>> = {
  expense: {
    "Makan & Minum": [
      "makan", "minum", "kopi", "sarapan", "nasi", "bakso", "mie", "mi", "ayam", "sate",
      "gofood", "grabfood", "shopeefood", "jajan", "snack", "teh", "boba", "warteg",
      "padang", "martabak", "roti", "gorengan", "seblak", "starbucks", "kfc", "mcd",
    ],
    Transportasi: [
      "bensin", "pertalite", "pertamax", "grab", "gojek", "gocar", "goride", "ojek",
      "ojol", "parkir", "tol", "krl", "mrt", "lrt", "transjakarta", "busway", "kereta",
      "bus", "taksi", "maxim", "servis", "travel", "pesawat",
    ],
    Belanja: [
      "belanja", "indomaret", "alfamart", "supermarket", "pasar", "shopee", "tokopedia",
      "tokped", "lazada", "baju", "celana", "sepatu", "sabun", "sampo", "galon",
    ],
    Tagihan: [
      "listrik", "pln", "token", "pdam", "internet", "wifi", "indihome", "pulsa",
      "kuota", "bpjs", "kos", "kost", "sewa", "cicilan", "asuransi",
    ],
    Hiburan: [
      "nonton", "bioskop", "netflix", "spotify", "youtube", "game", "steam", "liburan",
      "karaoke", "konser",
    ],
    Kesehatan: ["obat", "apotek", "dokter", "klinik", "rs", "vitamin", "periksa"],
    Pendidikan: ["buku", "kursus", "kuliah", "sekolah", "spp", "udemy", "bootcamp"],
  },
  income: {
    Gaji: ["gaji", "salary", "upah"],
    Bonus: ["bonus", "thr", "insentif", "komisi", "cashback", "hadiah"],
  },
};

const FALLBACK_NAME = "Lainnya";

// Cari kategori aktif berdasarkan jenis + nama (huruf besar/kecil tidak dibedakan).
function findActive(categories: Category[], type: CategoryType, name: string): Category | undefined {
  return categories.find(
    (category) =>
      !category.isArchived &&
      category.type === type &&
      category.name.toLowerCase() === name.toLowerCase(),
  );
}

// Hasil:
// - catatan kosong              -> null (tanpa kategori; tidak ada yang bisa ditebak)
// - ada kata kunci yang cocok   -> id kategori itu (kata paling depan yang menang)
// - tidak ada yang cocok        -> id "Lainnya" (atau null kalau "Lainnya" tidak ada)
export function guessCategoryByKeyword(
  note: string | null,
  type: CategoryType,
  categories: Category[],
): number | null {
  const words = (note ?? "").toLowerCase().split(/\s+/).filter((word) => word !== "");
  if (words.length === 0) return null;

  for (const word of words) {
    for (const [categoryName, keywords] of Object.entries(KEYWORDS[type])) {
      if (!keywords.includes(word)) continue;
      const category = findActive(categories, type, categoryName);
      if (category) return category.id;
    }
  }

  return findActive(categories, type, FALLBACK_NAME)?.id ?? null;
}
