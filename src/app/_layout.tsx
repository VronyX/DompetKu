import { router, Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { Pressable, StyleSheet, Text } from "react-native";

import { CategoriesProvider } from "@/context/CategoriesContext";
import { DebtsProvider } from "@/context/DebtsContext";
import { RecurringBillsProvider } from "@/context/RecurringBillsContext";
import { TransactionsProvider } from "@/context/TransactionsContext";
import { WalletsProvider } from "@/context/WalletsContext";
import { migrateDbIfNeeded } from "@/db/migrations";

// Stack = tumpukan halaman. Buka halaman baru -> ditumpuk di atas; tombol back -> diambil dari atas.
// Setiap file di src/app/ otomatis jadi halaman; di sini kita hanya mengatur judul & tampilannya.
export default function RootLayout() {
  return (
    // SQLiteProvider membuka file "dompetku.db" di HP, lalu menjalankan migrasi (onInit)
    // SEBELUM anak-anaknya tampil. Jadi di dalamnya, tabel dijamin sudah ada.
    <SQLiteProvider databaseName="dompetku.db" onInit={migrateDbIfNeeded}>
      {/* Urutan penting: WalletsProvider butuh database; TransactionsProvider butuh
          WalletsProvider (untuk memuat ulang saldo setelah transaksi berubah),
          RecurringBillsProvider (untuk memuat ulang status "sudah dibayar"), dan
          DebtsProvider (untuk memuat ulang sisa hutang, Tahap 9).
          CategoriesProvider hanya butuh database, jadi boleh di luar semuanya. */}
      <CategoriesProvider>
        <WalletsProvider>
          <RecurringBillsProvider>
            <DebtsProvider>
              <TransactionsProvider>
                <Stack>
                  <Stack.Screen
                    name="index"
                    options={{
                      title: "Dompetku",
                      // Tombol di kanan header. headerRight = fungsi yang mengembalikan komponen.
                      headerRight: () => (
                        <Pressable onPress={() => router.push("/add-wallet")} hitSlop={8}>
                          <Text style={styles.headerButton}>+ Dompet</Text>
                        </Pressable>
                      ),
                    }}
                  />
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
                  <Stack.Screen
                    name="add-transaction"
                    options={{ title: "Tambah Transaksi", presentation: "modal" }}
                  />
                  <Stack.Screen
                    name="transaction/[id]"
                    options={{ title: "Ubah Transaksi", presentation: "modal" }}
                  />
                  <Stack.Screen name="bills" options={{ title: "Gajian & Tagihan Rutin" }} />
                  <Stack.Screen
                    name="add-bill"
                    options={{ title: "Tambah Tagihan", presentation: "modal" }}
                  />
                  <Stack.Screen
                    name="bill/[id]"
                    options={{ title: "Ubah Tagihan", presentation: "modal" }}
                  />
                  <Stack.Screen name="debts" options={{ title: "Hutang & Piutang" }} />
                  <Stack.Screen
                    name="add-debt"
                    options={{ title: "Catat Hutang / Piutang", presentation: "modal" }}
                  />
                  <Stack.Screen name="debt/[id]" options={{ title: "Detail Hutang" }} />
                  <Stack.Screen
                    name="split-bill"
                    options={{ title: "Split Bill", presentation: "modal" }}
                  />
                </Stack>
              </TransactionsProvider>
            </DebtsProvider>
          </RecurringBillsProvider>
        </WalletsProvider>
      </CategoriesProvider>
    </SQLiteProvider>
  );
}

const styles = StyleSheet.create({
  headerButton: {
    fontSize: 16,
    fontWeight: "600",
    color: "#208AEF",
  },
});
