import { useSQLiteContext } from "expo-sqlite";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import * as categoriesDb from "@/db/categories";
import { guessCategoryByKeyword } from "@/lib/categorize";
import type { Category, CategoryType } from "@/types/category";

type CategoriesContextValue = {
  categories: Category[];
  isLoading: boolean;
  // Tebak kategori untuk sebuah catatan. Urutan:
  //   1. riwayat (kategori terakhir untuk catatan yang sama persis)
  //   2. kamus kata kunci
  //   3. "Lainnya"  (catatan kosong -> null)
  suggestCategory: (note: string | null, type: CategoryType) => Promise<number | null>;
};

const CategoriesContext = createContext<CategoriesContextValue | null>(null);

// Tahap 6 hanya membaca kategori bawaan (belum ada tambah/ubah kategori),
// jadi provider ini cukup memuat sekali.
export function CategoriesProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    categoriesDb
      .getAllCategories(db)
      .then(setCategories)
      .finally(() => setIsLoading(false));
  }, [db]);

  async function suggestCategory(note: string | null, type: CategoryType) {
    const trimmed = note?.trim() ?? "";
    if (trimmed === "") return null;

    const fromHistory = await categoriesDb.findCategoryIdFromHistory(db, trimmed, type);
    if (fromHistory !== null) return fromHistory;

    return guessCategoryByKeyword(trimmed, type, categories);
  }

  return (
    <CategoriesContext.Provider value={{ categories, isLoading, suggestCategory }}>
      {children}
    </CategoriesContext.Provider>
  );
}

export function useCategories(): CategoriesContextValue {
  const context = useContext(CategoriesContext);
  if (context === null) {
    throw new Error("useCategories harus dipakai di dalam <CategoriesProvider>");
  }
  return context;
}
