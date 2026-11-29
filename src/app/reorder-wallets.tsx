import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";

import { FormActions, Screen } from "@/components/ui";
import { typeLabels } from "@/components/WalletCard";
import { useWallets } from "@/context/WalletsContext";
import { makeStyles, useTheme } from "@/theme";
import type { Wallet } from "@/types/wallet";

// Tukar posisi dua item di array, TANPA mengubah array aslinya (immutable).
// Sama seperti di React web: state tidak boleh diubah langsung, harus salinan baru,
// supaya React tahu ada perubahan dan menggambar ulang.
function swap<T>(items: T[], a: number, b: number): T[] {
  const copy = [...items];
  [copy[a], copy[b]] = [copy[b], copy[a]];
  return copy;
}

// Halaman "Reorder wallets": geser dompet naik/turun dengan tombol ▲/▼, lalu Save.
// Urutan disimpan di kolom wallets.sort_order (migrasi 14) dan dipakai di semua halaman.
export default function ReorderWallets() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { wallets, reorderWallets } = useWallets();

  // Salinan lokal: perubahan baru masuk database saat Save. Kalau Cancel, tidak ada yang berubah.
  // useState(() => ...) = nilai awal dihitung sekali saja saat halaman dibuka.
  const [ordered, setOrdered] = useState<Wallet[]>(() =>
    wallets.filter((wallet) => !wallet.isArchived),
  );
  const [isSaving, setIsSaving] = useState(false);

  // direction: -1 = naik, +1 = turun.
  function move(index: number, direction: -1 | 1) {
    setOrdered((current) => swap(current, index, index + direction));
  }

  async function handleSave() {
    setIsSaving(true);
    try {
      // Yang dikirim ke database cukup daftar id dari atas ke bawah.
      await reorderWallets(ordered.map((wallet) => wallet.id));
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert("Couldn't save", "The new order couldn't be saved. Please try again.");
      setIsSaving(false);
    }
  }

  return (
    <Screen>
      <Text style={styles.hint}>Use the arrows to move a wallet up or down.</Text>

      <View style={styles.list}>
        {ordered.map((wallet, index) => {
          const isFirst = index === 0;
          const isLast = index === ordered.length - 1;
          return (
            <View key={wallet.id}>
              {index > 0 && <View style={styles.separator} />}
              <View style={styles.row}>
                <View style={styles.nameColumn}>
                  <Text style={styles.name} numberOfLines={1}>
                    {wallet.name}
                  </Text>
                  <Text style={styles.type}>{typeLabels[wallet.type]}</Text>
                </View>

                {/* Dompet paling atas tidak bisa naik, paling bawah tidak bisa turun. */}
                <Pressable
                  style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
                  onPress={() => move(index, -1)}
                  disabled={isFirst}
                  hitSlop={4}
                  accessibilityLabel={`Move ${wallet.name} up`}
                >
                  <Ionicons
                    name="chevron-up"
                    size={22}
                    color={isFirst ? colors.border : colors.primary}
                  />
                </Pressable>
                <Pressable
                  style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
                  onPress={() => move(index, 1)}
                  disabled={isLast}
                  hitSlop={4}
                  accessibilityLabel={`Move ${wallet.name} down`}
                >
                  <Ionicons
                    name="chevron-down"
                    size={22}
                    color={isLast ? colors.border : colors.primary}
                  />
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>

      <FormActions onSave={handleSave} isSaving={isSaving} />
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  hint: {
    marginBottom: spacing.md,
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  list: {
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  separator: {
    height: 1,
    backgroundColor: colors.surfaceMuted,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    gap: spacing.xs,
  },
  nameColumn: {
    flex: 1,
  },
  name: {
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.text,
  },
  type: {
    marginTop: 2,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  arrow: {
    padding: spacing.sm,
    borderRadius: radius.pill,
  },
  pressed: {
    opacity: 0.5,
  },
}));
