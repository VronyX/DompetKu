import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack } from "expo-router";
import { Pressable } from "react-native";

import { SplitScanProvider } from "@/context/SplitScanContext";
import { useTheme } from "@/theme";

// Tahap 13B: layout untuk folder split-scan/. Folder dengan _layout.tsx = "navigator di dalam
// navigator": 4 halaman di folder ini punya tumpukan (Stack) sendiri, jadi tombol back pindah
// antar langkah. Seluruh alurnya dibuka sebagai satu modal dari halaman Split Bill.
// SplitScanProvider membungkus Stack, jadi keempat halaman membaca data yang sama.
export default function SplitScanLayout() {
  const { colors } = useTheme();

  return (
    <SplitScanProvider>
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTitleStyle: { fontWeight: "600" },
        }}
      >
        <Stack.Screen
          name="items"
          options={{
            title: "Items",
            // Halaman pertama di Stack ini tidak punya tombol back otomatis, jadi diberi ✕
            // untuk menutup alur (kembali ke form Split Bill).
            headerLeft: () => (
              <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Close">
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            ),
          }}
        />
        <Stack.Screen name="people" options={{ title: "Who's in?" }} />
        <Stack.Screen name="assign" options={{ title: "Who had what?" }} />
        <Stack.Screen name="summary" options={{ title: "Summary" }} />
      </Stack>
    </SplitScanProvider>
  );
}
