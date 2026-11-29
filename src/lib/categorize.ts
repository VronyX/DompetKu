// Tebak kategori dari catatan transaksi memakai kamus kata kunci.
// Fungsi murni, jadi mudah dites. Tebakan dari RIWAYAT ada di src/db/categories.ts
// dan dicoba lebih dulu (lihat suggestCategory di CategoriesContext).

import type { Category, CategoryType } from "@/types/category";

// Nama kategori (harus sama dengan nama bawaan sejak migrasi 11) -> kata kunci (huruf kecil).
// Nama kategorinya bahasa Inggris, tetapi kata kuncinya tetap bahasa Indonesia (+ sedikit Inggris),
// karena catatan yang diketik tetap gaya sehari-hari ("kopi 25rb").
// Dicocokkan per KATA: "kopi susu" cocok dengan "kopi", tapi "kopiah" tidak.
// Catatan: kalau nanti ada fitur ganti nama kategori, kamus ini sebaiknya pindah ke database.
// Di-export hanya supaya bisa dites (lihat tes "tidak ada kata kunci kembar").
export const KEYWORDS: Record<CategoryType, Record<string, string[]>> = {
  // Satu kata hanya boleh ada di SATU kategori per jenis (kalau kembar, yang ditulis lebih dulu
  // yang menang, dan itu membingungkan). Migrasi 12 memindahkan beberapa kata ke kategori baru,
  // mis. "kos" Bills -> Housing, "netflix" Entertainment -> Subscriptions.
  expense: {
    "Food & Drink": [
      "makan", "minum", "kopi", "sarapan", "nasi", "bakso", "mie", "mi", "ayam", "sate",
      "gofood", "grabfood", "shopeefood", "jajan", "snack", "teh", "boba", "warteg",
      "padang", "martabak", "roti", "gorengan", "seblak", "starbucks", "kfc", "mcd",
    ],
    Groceries: [
      "indomaret", "alfamart", "supermarket", "pasar", "sayur", "beras", "telur", "minyak",
      "gula", "galon", "sabun", "sampo", "deterjen", "groceries",
    ],
    Transport: [
      "bensin", "pertalite", "pertamax", "grab", "gojek", "gocar", "goride", "ojek",
      "ojol", "parkir", "tol", "krl", "mrt", "lrt", "transjakarta", "busway", "kereta",
      "bus", "taksi", "maxim", "servis", "travel",
    ],
    Shopping: [
      "belanja", "shopee", "tokopedia", "tokped", "lazada", "baju", "celana", "sepatu",
      "tas", "jaket",
    ],
    Housing: ["kos", "kost", "sewa", "kontrakan", "ipl", "rumah"],
    Bills: ["listrik", "pln", "token", "pdam", "bpjs", "cicilan", "asuransi", "tagihan"],
    "Phone & Internet": ["pulsa", "kuota", "internet", "wifi", "indihome", "paket"],
    Subscriptions: [
      "netflix", "spotify", "youtube", "icloud", "disney", "langganan", "subscription",
    ],
    Entertainment: ["nonton", "bioskop", "game", "steam", "karaoke", "konser"],
    Health: ["obat", "apotek", "dokter", "klinik", "rs", "vitamin", "periksa"],
    "Personal Care": ["rambut", "barbershop", "pangkas", "salon", "skincare", "laundry"],
    Education: ["buku", "kursus", "kuliah", "sekolah", "spp", "udemy", "bootcamp"],
    Family: ["kiriman", "ortu", "ibu", "bapak", "adik", "keluarga"],
    "Gifts & Donations": [
      "zakat", "sedekah", "infaq", "infak", "donasi", "kondangan", "kado", "sumbangan",
    ],
    Travel: ["liburan", "pesawat", "hotel", "tiket", "traveloka", "tiketcom", "villa"],
    Sports: ["gym", "futsal", "badminton", "renang", "olahraga", "fitness"],
  },
  income: {
    Salary: ["gaji", "salary", "upah"],
    Bonus: ["bonus", "thr", "insentif", "komisi"],
    Freelance: ["freelance", "project", "proyek", "honor", "fee", "jasa"],
    Investment: ["dividen", "bunga", "kupon", "profit", "investasi"],
    Gift: ["hadiah", "angpao", "kado"],
    Refund: ["refund", "cashback", "pengembalian", "reimburse"],
  },
};

const FALLBACK_NAME = "Other";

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
// - tidak ada yang cocok        -> id "Other" (atau null kalau "Other" tidak ada)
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
