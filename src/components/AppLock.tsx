import * as LocalAuthentication from "expo-local-authentication";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";

import { LogoMark } from "@/components/LogoMark";
import { Button } from "@/components/ui";
import { getSetting } from "@/db/settings";
import { isScreenLockMissing, shouldRelock } from "@/lib/appLock";
import { makeStyles } from "@/theme";

// "checking" = masih membaca setting dari database (layar ditutup polos dulu, supaya saldo
// tidak sempat terlihat sekejap sebelum terkunci).
type LockState = "checking" | "locked" | "unlocked";

// Kunci aplikasi (S-1): sidik jari / PIN HP saat aplikasi dibuka, dan saat kembali setelah
// ditinggal lebih dari 1 menit. Aktif hanya kalau setting "app_lock" = "1" (diatur di Settings).
//
// Cara kerjanya: anak-anaknya (semua halaman) SELALU dirender, lalu layar kunci ditumpuk di
// atasnya (position absolute). Kenapa tidak "kalau terkunci, jangan render halaman"? Karena
// halaman akan di-unmount, jadi posisi navigasi & isi form yang belum disimpan hilang setiap
// kali terkunci. Mirip overlay/modal penuh layar di React web.
export function AppLock({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const styles = useStyles();
  const [state, setState] = useState<LockState>("checking");
  // useRef = nilai yang diingat antar-render tapi TIDAK memicu render ulang saat berubah.
  // Cocok untuk catatan internal seperti "kapan masuk background".
  const backgroundAt = useRef<number | null>(null);
  // Mencegah prompt sidik jari muncul dua kali bersamaan.
  const authenticating = useRef(false);

  const unlock = useCallback(async () => {
    if (authenticating.current) return;
    authenticating.current = true;
    try {
      // Prompt bawaan Android (BiometricPrompt). Kalau sidik jari gagal / tidak ada,
      // pengguna bisa memakai PIN/pola HP (device fallback, aktif secara default).
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock Dompetku",
        cancelLabel: "Cancel",
      });
      if (result.success || isScreenLockMissing(result.error)) {
        setState("unlocked");
      }
      // Gagal/batal: tetap terkunci; tombol "Unlock" di layar kunci untuk mencoba lagi.
    } finally {
      authenticating.current = false;
    }
  }, []);

  // Terapkan setting: kalau kunci aktif -> kunci & langsung tampilkan prompt.
  // Setting dibaca ulang setiap kali (bukan disimpan di state), jadi perubahan di halaman
  // Settings langsung berlaku tanpa perlu Context.
  const applySetting = useCallback(
    (value: string | null) => {
      if (value !== "1") {
        setState("unlocked");
        return;
      }
      setState("locked");
      unlock().catch((error: unknown) => console.error(error));
    },
    [unlock],
  );

  const lockIfEnabled = useCallback(() => {
    getSetting(db, "app_lock")
      .then(applySetting)
      .catch((error: unknown) => {
        console.error(error);
        // Jangan sampai error database membuat aplikasi tertutup selamanya.
        setState("unlocked");
      });
  }, [db, applySetting]);

  // Saat aplikasi pertama dibuka. setState hanya dipanggil di dalam .then (setelah database
  // menjawab), bukan langsung di badan effect.
  useEffect(() => {
    lockIfEnabled();
  }, [lockIfEnabled]);

  // AppState = status aplikasi: "active" (di layar), "background" (ditinggal ke home/aplikasi lain).
  // Mirip event visibilitychange di browser.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "background") {
        // Prompt sidik jari sendiri tidak dihitung sebagai "pergi".
        if (!authenticating.current) backgroundAt.current = Date.now();
        return;
      }
      if (next === "active") {
        const leftAt = backgroundAt.current;
        backgroundAt.current = null;
        if (shouldRelock(leftAt, Date.now())) lockIfEnabled();
      }
    });
    // Fungsi cleanup: lepas listener saat komponen hilang (mirip removeEventListener).
    return () => subscription.remove();
  }, [lockIfEnabled]);

  return (
    <View style={styles.root}>
      {children}
      {state !== "unlocked" && (
        <View style={[StyleSheet.absoluteFill, styles.overlay]}>
          {state === "locked" && (
            <>
              <LogoMark size={56} />
              <Text style={styles.title}>Dompetku is locked</Text>
              <Text style={styles.detail}>Use your fingerprint or screen lock to continue.</Text>
              <Button title="Unlock" onPress={unlock} style={styles.button} />
            </>
          )}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  root: {
    flex: 1,
  },
  overlay: {
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  title: {
    marginTop: spacing.lg,
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.text,
  },
  detail: {
    marginTop: spacing.xs,
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: "center",
  },
  button: {
    marginTop: spacing.xl,
    alignSelf: "stretch",
  },
}));
