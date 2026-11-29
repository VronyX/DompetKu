import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

// Halaman "Tambah Dompet".
// Nama file = alamat (route): src/app/add-wallet.tsx -> "/add-wallet".
// Tahap 2 baru isi kerangka; form-nya dibuat di Tahap 3.
export default function AddWallet() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Form tambah dompet</Text>
      <Text style={styles.subtitle}>Akan dibuat di Tahap 3.</Text>

      {/* router.back() = kembali ke halaman sebelumnya (seperti navigate(-1) di React Router). */}
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
        onPress={() => router.back()}
      >
        <Text style={styles.buttonText}>Kembali</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#F3F4F6",
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    color: "#6B7280",
  },
  button: {
    marginTop: 24,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: "#208AEF",
  },
  buttonPressed: {
    opacity: 0.7,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
