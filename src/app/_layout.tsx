import { router, Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { Pressable, Text } from "react-native";

import { BudgetsProvider } from "@/context/BudgetsContext";
import { CategoriesProvider } from "@/context/CategoriesContext";
import { DebtsProvider } from "@/context/DebtsContext";
import { RecurringBillsProvider } from "@/context/RecurringBillsContext";
import { SavingsGoalsProvider } from "@/context/SavingsGoalsContext";
import { TransactionsProvider } from "@/context/TransactionsContext";
import { WalletsProvider } from "@/context/WalletsContext";
import { migrateDbIfNeeded } from "@/db/migrations";
import { makeStyles } from "@/theme";

// Stack = tumpukan halaman. Buka halaman baru -> ditumpuk di atas; tombol back -> diambil dari atas.
// Setiap file di src/app/ otomatis jadi halaman; di sini kita hanya mengatur judul & tampilannya.
export default function RootLayout() {
  const styles = useStyles();
  return (
    // SQLiteProvider membuka file "dompetku.db" di HP, lalu menjalankan migrasi (onInit)
    // SEBELUM anak-anaknya tampil. Jadi di dalamnya, tabel dijamin sudah ada.
    <SQLiteProvider databaseName="dompetku.db" onInit={migrateDbIfNeeded}>
      {/* Urutan penting: WalletsProvider butuh database; TransactionsProvider butuh
          WalletsProvider (untuk memuat ulang saldo setelah transaksi berubah),
          RecurringBillsProvider (untuk memuat ulang status "sudah dibayar"),
          DebtsProvider (untuk memuat ulang sisa hutang, Tahap 9),
          BudgetsProvider (untuk memuat ulang "terpakai", Tahap 10a). BudgetsProvider sendiri
          butuh RecurringBillsProvider (tanggal gajian = awal periode budget).
          CategoriesProvider & SavingsGoalsProvider hanya butuh database, jadi boleh di luar
          semuanya (uang terkumpul target tabungan = saldo dompet, dibaca dari WalletsContext). */}
      <CategoriesProvider>
        <SavingsGoalsProvider>
          <WalletsProvider>
            <RecurringBillsProvider>
              <DebtsProvider>
                <BudgetsProvider>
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
                      <Stack.Screen name="budgets" options={{ title: "Budget" }} />
                      <Stack.Screen
                        name="add-budget"
                        options={{ title: "Tambah Budget", presentation: "modal" }}
                      />
                      <Stack.Screen
                        name="budget/[id]"
                        options={{ title: "Ubah Budget", presentation: "modal" }}
                      />
                      <Stack.Screen name="goals" options={{ title: "Target Tabungan" }} />
                      <Stack.Screen
                        name="add-goal"
                        options={{ title: "Tambah Target", presentation: "modal" }}
                      />
                      <Stack.Screen
                        name="goal/[id]"
                        options={{ title: "Ubah Target", presentation: "modal" }}
                      />
                      <Stack.Screen name="average-down" options={{ title: "Kalkulator Average Down" }} />
                      <Stack.Screen name="health" options={{ title: "Skor Kesehatan Keuangan" }} />
                    </Stack>
                  </TransactionsProvider>
                </BudgetsProvider>
              </DebtsProvider>
            </RecurringBillsProvider>
          </WalletsProvider>
        </SavingsGoalsProvider>
      </CategoriesProvider>
    </SQLiteProvider>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  headerButton: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.primary,
  },
}));
