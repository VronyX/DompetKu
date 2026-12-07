import * as LocalAuthentication from "expo-local-authentication";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, Text } from "react-native";

import { Card, Screen, ToggleField } from "@/components/ui";
import { getSetting, setSetting } from "@/db/settings";
import { makeStyles } from "@/theme";

// Halaman "Settings" (S-1): pengaturan aplikasi yang disimpan di tabel settings.
// Untuk sekarang: kunci aplikasi. Pengingat tagihan menyusul di S-2.
export default function Settings() {
  const db = useSQLiteContext();
  const styles = useStyles();
  // null = setting belum dimuat dari database (sakelar belum ditampilkan).
  const [appLock, setAppLock] = useState<boolean | null>(null);

  useEffect(() => {
    getSetting(db, "app_lock").then((value) => setAppLock(value === "1"));
  }, [db]);

  // Simpan langsung saat sakelar diketuk (tanpa tombol Save), seperti Settings Android.
  async function handleAppLockChange(value: boolean) {
    if (!value) {
      setAppLock(false);
      await setSetting(db, "app_lock", "0");
      return;
    }

    // Menyalakan kunci: pastikan HP punya kunci layar (sidik jari ATAU PIN/pola).
    // getEnrolledLevelAsync dipakai (bukan hanya cek sidik jari) supaya HP yang hanya pakai PIN
    // juga bisa. NONE = tidak ada kunci layar sama sekali.
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) {
      Alert.alert(
        "No screen lock",
        "Set up a fingerprint, PIN, or pattern in your phone settings first.",
      );
      return;
    }

    // Wajib berhasil sekali dulu, supaya pengguna tahu cara membukanya dan tidak terkunci di luar.
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Turn on app lock",
      cancelLabel: "Cancel",
    });
    if (!result.success) return;

    setAppLock(true);
    await setSetting(db, "app_lock", "1");
  }

  return (
    <Screen>
      <Card>
        <Text style={styles.title}>Security</Text>
        {appLock !== null && (
          <ToggleField
            label="App lock"
            hint="Ask for your fingerprint or screen lock when opening the app, and after leaving it for more than 1 minute."
            value={appLock}
            onChange={handleAppLockChange}
          />
        )}
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, fontSize }) => ({
  title: {
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.text,
  },
}));
