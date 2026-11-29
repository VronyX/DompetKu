import type { SQLiteDatabase } from "expo-sqlite";

import {
  categoryColorKeys,
  type Category,
  type CategoryColor,
  type CategoryType,
} from "@/types/category";

// Semua query untuk tabel `categories`.

type CategoryRow = {
  id: number;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  is_archived: number;
};

// Teks dari database belum tentu kunci warna yang dikenal -> pastikan dulu, kalau tidak "gray".
// `value is CategoryColor` = type guard: setelah fungsi ini true, TypeScript tahu tipenya.
function isCategoryColor(value: string): value is CategoryColor {
  return (categoryColorKeys as readonly string[]).includes(value);
}

function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    icon: row.icon,
    color: isCategoryColor(row.color) ? row.color : "gray",
    isArchived: row.is_archived === 1,
  };
}

// READ: semua kategori (termasuk yang diarsipkan, supaya transaksi lama tetap bisa
// menampilkan nama kategorinya). Urut sesuai sort_order (migrasi 12; "Other" selalu terakhir), lalu id.
export async function getAllCategories(db: SQLiteDatabase): Promise<Category[]> {
  const rows = await db.getAllAsync<CategoryRow>(
    "SELECT id, name, type, icon, color, is_archived FROM categories ORDER BY sort_order, id",
  );
  return rows.map(toCategory);
}

// "Belajar dari riwayat": kategori yang terakhir kamu pakai untuk catatan yang SAMA PERSIS
// (huruf besar/kecil tidak dibedakan) dan jenis yang sama. Mengembalikan null kalau belum pernah.
// Contoh: dulu "kopi" kamu ubah manual jadi "Hiburan" -> berikutnya "kopi" langsung "Hiburan".
export async function findCategoryIdFromHistory(
  db: SQLiteDatabase,
  note: string,
  type: CategoryType,
): Promise<number | null> {
  const row = await db.getFirstAsync<{ category_id: number }>(
    `SELECT t.category_id
     FROM transactions t
     JOIN categories c ON c.id = t.category_id
     WHERE t.type = ?
       AND t.note = ? COLLATE NOCASE
       AND t.is_archived = 0
       AND c.is_archived = 0
     ORDER BY t.occurred_at DESC, t.id DESC
     LIMIT 1`,
    type,
    note.trim(),
  );
  return row?.category_id ?? null;
}
