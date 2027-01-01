import { Stack, ThemeProvider } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { useMemo } from "react";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { AppLock } from "@/components/AppLock";
import { AutoBackup } from "@/components/AutoBackup";
import { BillReminders } from "@/components/BillReminders";
import { BudgetsProvider } from "@/context/BudgetsContext";
import { CategoriesProvider } from "@/context/CategoriesContext";
import { DebtsProvider } from "@/context/DebtsContext";
import { ForeignHoldingsProvider } from "@/context/ForeignHoldingsContext";
import { QuickAddInboxProvider } from "@/context/QuickAddInboxContext";
import { RecurringBillsProvider } from "@/context/RecurringBillsContext";
import { SavingsGoalsProvider } from "@/context/SavingsGoalsContext";
import { TransactionsProvider } from "@/context/TransactionsContext";
import { WalletsProvider } from "@/context/WalletsContext";
import { migrateDbIfNeeded } from "@/db/migrations";
import { useTheme } from "@/theme";
import { toNavigationTheme } from "@/theme/navigation";

// Stack = tumpukan halaman. Buka halaman baru -> ditumpuk di atas; tombol back -> diambil dari atas.
// Setiap file di src/app/ otomatis jadi halaman; di sini kita hanya mengatur judul & tampilannya.
export default function RootLayout() {
  // UI-5: tema aktif (terang/gelap mengikuti HP) diterjemahkan ke format tema navigasi.
  // useMemo: objek tema navigasi hanya dibuat ulang kalau mode berganti.
  const theme = useTheme();
  const navigationTheme = useMemo(() => toNavigationTheme(theme), [theme]);

  return (
    // ThemeProvider: semua header, modal, dan tab bar di dalamnya memakai warna dari tema ini,
    // tanpa perlu mengatur headerStyle di setiap halaman. Mirip ThemeProvider di MUI/styled-components.
    // KeyboardProvider: "pemancar" info keyboard (muncul/tinggi/animasi) untuk seluruh aplikasi.
    // Wajib ada sekali di paling luar supaya KeyboardAwareScrollView di komponen Screen bisa
    // tahu kapan keyboard muncul. Mirip Context Provider di React web.
    <KeyboardProvider>
      <ThemeProvider value={navigationTheme}>
        {/* style="auto": ikon jam/baterai di status bar gelap saat tema terang, putih saat tema gelap. */}
        <StatusBar style="auto" />
        {/* SQLiteProvider membuka file "dompetku.db" di HP, lalu menjalankan migrasi (onInit)
        SEBELUM anak-anaknya tampil. Jadi di dalamnya, tabel dijamin sudah ada. */}
        <SQLiteProvider databaseName="dompetku.db" onInit={migrateDbIfNeeded}>
          {/* Backup otomatis saat aplikasi dibuka (kalau sudah waktunya). Tidak menampilkan apa-apa. */}
          <AutoBackup />
          {/* Urutan penting: WalletsProvider butuh database; TransactionsProvider butuh
          WalletsProvider (untuk memuat ulang saldo setelah transaksi berubah),
          RecurringBillsProvider (untuk memuat ulang status "sudah dibayar"),
          DebtsProvider (untuk memuat ulang sisa hutang, Tahap 9),
          BudgetsProvider (untuk memuat ulang "terpakai", Tahap 10a). BudgetsProvider sendiri
          butuh RecurringBillsProvider (tanggal gajian = awal periode budget).
          CategoriesProvider & SavingsGoalsProvider hanya butuh database, jadi boleh di luar
          semuanya (uang terkumpul target tabungan = saldo dompet, dibaca dari WalletsContext). */}
          <CategoriesProvider>
            {/* Tahap 14: valas + kurs. Hanya butuh database; dipakai Dashboard & net worth. */}
            <ForeignHoldingsProvider>
            <SavingsGoalsProvider>
              <WalletsProvider>
                <RecurringBillsProvider>
                  <DebtsProvider>
                    <BudgetsProvider>
                      <TransactionsProvider>
                        {/* Tahap 18b: catatan dari widget -> transaksi, saat aplikasi dibuka. */}
                        <QuickAddInboxProvider>
                        {/* S-1: layar kunci (sidik jari / PIN HP) ditumpuk di atas semua halaman
                        kalau "App lock" dinyalakan di Settings. */}
                        <AppLock>
                          {/* S-2: jadwalkan ulang pengingat tagihan saat data berubah + buka
                          halaman Bills saat notifikasi diketuk. Tidak menampilkan apa-apa. */}
                          <BillReminders />
                          {/* UI2-3: semua header tanpa bayangan/garis bawah, judul sedikit tebal. */}
                          <Stack
                            screenOptions={{
                              headerShadowVisible: false,
                              headerTitleStyle: { fontWeight: "600" },
                            }}
                          >
                            {/* UI-2: halaman utama sekarang grup tab (Dashboard | + | Transactions).
                            Header-nya diatur oleh Tabs sendiri, jadi header Stack disembunyikan. */}
                            <Stack.Screen
                              name="(tabs)"
                              options={{ headerShown: false }}
                            />
                            <Stack.Screen
                              name="add-wallet"
                              options={{
                                title: "Add Wallet",
                                // "modal" = halaman muncul dari bawah, cocok untuk form singkat.
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="wallet/[id]"
                              options={{
                                title: "Edit Wallet",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="reorder-wallets"
                              options={{
                                title: "Reorder Wallets",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="add-transaction"
                              options={{
                                title: "Add Transaction",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="transaction/[id]"
                              options={{
                                title: "Edit Transaction",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="bills"
                              options={{ title: "Payday & Bills" }}
                            />
                            <Stack.Screen
                              name="add-bill"
                              options={{
                                title: "Add Bill",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="bill/[id]"
                              options={{
                                title: "Edit Bill",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="debts"
                              options={{ title: "Debts" }}
                            />
                            <Stack.Screen
                              name="add-debt"
                              options={{
                                title: "Record Debt",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="debt/[id]"
                              options={{ title: "Debt Details" }}
                            />
                            <Stack.Screen
                              name="split-bill"
                              options={{
                                title: "Split Bill",
                                presentation: "modal",
                              }}
                            />
                            {/* Tahap 13B: split per item (4 langkah). Header diatur oleh
                            Stack di dalam folder split-scan/, jadi header di sini disembunyikan. */}
                            <Stack.Screen
                              name="split-scan"
                              options={{
                                headerShown: false,
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="budgets"
                              options={{ title: "Budgets" }}
                            />
                            <Stack.Screen
                              name="add-budget"
                              options={{
                                title: "Add Budget",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="budget/[id]"
                              options={{
                                title: "Edit Budget",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="goals"
                              options={{ title: "Savings Goals" }}
                            />
                            <Stack.Screen
                              name="add-goal"
                              options={{
                                title: "Add Goal",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="goal/[id]"
                              options={{
                                title: "Edit Goal",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="foreign-currency"
                              options={{ title: "Foreign Currency" }}
                            />
                            <Stack.Screen
                              name="add-holding"
                              options={{
                                title: "Add Foreign Currency",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="holding/[id]"
                              options={{
                                title: "Edit Foreign Currency",
                                presentation: "modal",
                              }}
                            />
                            <Stack.Screen
                              name="average-down"
                              options={{ title: "Average Down Calculator" }}
                            />
                            <Stack.Screen
                              name="health"
                              options={{ title: "Financial Health" }}
                            />
                            <Stack.Screen
                              name="backup"
                              options={{ title: "Backup" }}
                            />
                            <Stack.Screen
                              name="settings"
                              options={{ title: "Settings" }}
                            />
                          </Stack>
                        </AppLock>
                        </QuickAddInboxProvider>
                      </TransactionsProvider>
                    </BudgetsProvider>
                  </DebtsProvider>
                </RecurringBillsProvider>
              </WalletsProvider>
            </SavingsGoalsProvider>
            </ForeignHoldingsProvider>
          </CategoriesProvider>
        </SQLiteProvider>
      </ThemeProvider>
    </KeyboardProvider>
  );
}
