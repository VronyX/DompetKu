import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Tabs } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { makeStyles, useTheme } from "@/theme";

// Tab bar bawah (UI-2): Dashboard | + | Transactions.
// Folder "(tabs)" = route group: tanda kurung membuat nama folder TIDAK masuk URL
// (Dashboard tetap "/", bukan "/(tabs)"). Mirip "Area" di ASP.NET: hanya untuk mengelompokkan
// halaman yang memakai layout yang sama, di sini layout Tabs.
//
// Tabs ini berada DI DALAM Stack root (src/app/_layout.tsx). Akibatnya form/modal yang dibuka
// dari sini ditumpuk di atas seluruh tab, sehingga tab bar ikut tertutup saat mengisi form.
export default function TabsLayout() {
  const { colors } = useTheme();
  const styles = useStyles();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: styles.tabBar,
        headerStyle: styles.header,
        headerTintColor: colors.text,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          headerTitle: "Dompetku",
          // tabBarIcon dipanggil ulang setiap kali tab aktif/tidak aktif berubah.
          // Warna dipilih sendiri dari tema (aktif = biru, tidak aktif = abu-abu), sama dengan
          // tabBarActiveTintColor di atas. (`color` bawaan Tabs bertipe ColorValue yang lebih luas
          // daripada yang diterima Ionicons, jadi lebih rapi memakai warna tema langsung.)
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={size}
              color={focused ? colors.primary : colors.textMuted}
            />
          ),
          headerRight: () => (
            <Pressable
              onPress={() => router.push("/add-wallet")}
              hitSlop={8}
              style={styles.headerButton}
            >
              <Text style={styles.headerButtonText}>+ Wallet</Text>
            </Pressable>
          ),
        }}
      />

      {/* Tab tengah "+": BUKAN halaman sungguhan. tabBarButton mengganti tombol bawaan dengan
          tombol bulat kita sendiri yang langsung membuka modal tambah transaksi, jadi isi
          add.tsx tidak pernah tampil. (File-nya tetap wajib ada, karena di Expo Router
          setiap Tabs.Screen harus punya file route dengan nama yang sama.) */}
      <Tabs.Screen
        name="add"
        options={{
          title: "Add",
          tabBarButton: (props) => (
            <View style={[props.style, styles.addSlot]}>
              <Pressable
                style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
                onPress={() => router.push("/add-transaction")}
                accessibilityRole="button"
                accessibilityLabel="Add transaction"
              >
                <Ionicons name="add" size={32} color={colors.onPrimary} />
              </Pressable>
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="transactions"
        options={{
          title: "Transactions",
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? "list" : "list-outline"}
              size={size}
              color={focused ? colors.primary : colors.textMuted}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
  },
  header: {
    backgroundColor: colors.surface,
  },
  headerButton: {
    marginRight: spacing.lg,
  },
  headerButtonText: {
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.primary,
  },
  addSlot: {
    alignItems: "center",
    justifyContent: "center",
  },
  // Tombol bulat yang sedikit "naik" di atas tab bar (marginTop negatif).
  addButton: {
    width: 56,
    height: 56,
    marginTop: -20,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    elevation: 4, // bayangan di Android
  },
  pressed: {
    opacity: 0.7,
  },
}));
