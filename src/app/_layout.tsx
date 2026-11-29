import { Stack } from "expo-router";

import { WalletsProvider } from "@/context/WalletsContext";

// Stack = tumpukan halaman. Buka halaman baru -> ditumpuk di atas; tombol back -> diambil dari atas.
// Setiap file di src/app/ otomatis jadi halaman; di sini kita hanya mengatur judul & tampilannya.
export default function RootLayout() {
  return (
    // Provider membungkus Stack, jadi SEMUA halaman bisa memakai useWallets().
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
      </Stack>
    </WalletsProvider>
  );
}
