import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";

import { WalletsProvider } from "@/context/WalletsContext";
import { migrateDbIfNeeded } from "@/db/migrations";

// Stack = tumpukan halaman. Buka halaman baru -> ditumpuk di atas; tombol back -> diambil dari atas.
// Setiap file di src/app/ otomatis jadi halaman; di sini kita hanya mengatur judul & tampilannya.
export default function RootLayout() {
  return (
    // SQLiteProvider membuka file "dompetku.db" di HP, lalu menjalankan migrasi (onInit)
    // SEBELUM anak-anaknya tampil. Jadi di dalamnya, tabel dijamin sudah ada.
    <SQLiteProvider databaseName="dompetku.db" onInit={migrateDbIfNeeded}>
      {/* WalletsProvider di DALAM SQLiteProvider, karena ia butuh database (useSQLiteContext). */}
      <WalletsProvider>
        <Stack>
          <Stack.Screen name="index" options={{ title: "Dompetku" }} />
          <Stack.Screen
            name="add-wallet"
            options={{
              title: "Tambah Dompet",
              // "modal" = halaman muncul dari bawah, cocok untuk form singkat.
              presentation: "modal",
            }}
          />
          <Stack.Screen
            name="wallet/[id]"
            options={{ title: "Ubah Dompet", presentation: "modal" }}
          />
        </Stack>
      </WalletsProvider>
    </SQLiteProvider>
  );
}
