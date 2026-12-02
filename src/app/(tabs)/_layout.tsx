import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Tabs } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { BrandGradient } from "@/components/BrandGradient";
import { LogoMark } from "@/components/LogoMark";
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
        tabBarLabelStyle: styles.tabLabel,
        headerStyle: styles.header,
        headerTintColor: colors.text,
        // UI2-3: tanpa bayangan di bawah header (lihat juga Stack di src/app/_layout.tsx).
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          // Judul header = logo kecil + nama app. headerTitle bisa berupa teks biasa ATAU
          // fungsi yang mengembalikan komponen; di sini dipakai bentuk fungsi.
          headerTitle: () => (
            <View style={styles.brand}>
              <LogoMark size={26} />
              <Text style={styles.brandTitle}>Dompetku</Text>
            </View>
          ),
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
            // UI2-3: tombol kecil berbentuk pil (latar aksen transparan), bukan sekadar teks,
            // supaya jelas bisa ditekan.
            <Pressable
              onPress={() => router.push("/add-wallet")}
              hitSlop={8}
              style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Add wallet"
            >
              <Ionicons name="add" size={18} color={colors.primary} />
              <Text style={styles.headerButtonText}>Wallet</Text>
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
                style={({ pressed }) => pressed && styles.pressed}
                onPress={() => router.push("/add-transaction")}
                accessibilityRole="button"
                accessibilityLabel="Add transaction"
              >
                {/* Latar tombol = gradasi diagonal warna logo (seperti badan dompet di logo).
                    BrandGradient adalah View, jadi ikon cukup diletakkan sebagai children. */}
                <BrandGradient direction="diagonal" style={styles.addButton}>
                  <Ionicons name="add" size={30} color={colors.onPrimary} />
                </BrandGradient>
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

const ADD_SIZE = 52;

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  // UI2-3: tab bar sewarna latar, tanpa bayangan, hanya garis tipis di atas.
  tabBar: {
    backgroundColor: colors.background,
    borderTopColor: colors.divider,
    elevation: 0,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  header: {
    backgroundColor: colors.background,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  brandTitle: {
    fontSize: fontSize.xl,
    fontWeight: "700",
    color: colors.text,
  },
  headerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    marginRight: spacing.lg,
    minHeight: 36,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryTint,
  },
  headerButtonText: {
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.primary,
  },
  addSlot: {
    alignItems: "center",
    justifyContent: "center",
  },
  // Tombol "+" sedikit naik di atas tab bar. UI2-3: kotak bersudut bulat (bukan lingkaran)
  // dan tanpa bayangan -> lebih kalem, tapi tetap satu-satunya benda berwarna penuh di bawah.
  // Warnanya dari BrandGradient (gradasi logo), bukan backgroundColor.
  addButton: {
    width: ADD_SIZE,
    height: ADD_SIZE,
    marginTop: -14,
    borderRadius: radius.lg - 2,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.8,
  },
}));
