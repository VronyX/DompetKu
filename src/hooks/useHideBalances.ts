import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";

import { getSetting, setSetting } from "@/db/settings";

// Tombol "sembunyikan saldo" di Dashboard (UI2-4): berguna saat membuka aplikasi di tempat umum.
// Pilihannya disimpan di tabel settings (key "hide_balances"), jadi tetap diingat setelah
// aplikasi ditutup, dan ikut ter-backup.
//
// Hook kecil ini mirip custom hook di React web: state + efek untuk memuat + fungsi untuk mengubah.
// Hanya Dashboard yang memakainya, jadi tidak perlu Context.
export function useHideBalances() {
  const db = useSQLiteContext();
  const [hidden, setHidden] = useState(false);

  // Muat pilihan terakhir sekali saat Dashboard pertama tampil.
  useEffect(() => {
    let cancelled = false;
    getSetting(db, "hide_balances").then((value) => {
      if (!cancelled) setHidden(value === "1");
    });
    return () => {
      cancelled = true;
    };
  }, [db]);

  function toggle() {
    const next = !hidden;
    // Tampilan langsung berubah dulu (tidak menunggu database), baru disimpan di belakang.
    setHidden(next);
    setSetting(db, "hide_balances", next ? "1" : "0").catch((error) => console.error(error));
  }

  return { hidden, toggle };
}

// Teks pengganti nominal saat disembunyikan.
export const HIDDEN_AMOUNT = "Rp ••••••";
