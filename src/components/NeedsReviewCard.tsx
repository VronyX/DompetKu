import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Alert, Pressable, Text, View } from "react-native";

import { Card } from "@/components/ui";
import { useQuickAddInbox } from "@/context/QuickAddInboxContext";
import { formatDateLabel, formatTime, toDbDateTime } from "@/lib/dates";
import { reviewReasonLabels, type ReviewQuickAdd } from "@/lib/quickAddQueue";
import { makeStyles, useTheme } from "@/theme";

// Tahap 18b: catatan dari widget yang belum bisa jadi transaksi. Tidak ada -> kartu tidak tampil.
export function NeedsReviewCard() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { reviewItems, removeQuickAdd } = useQuickAddInbox();

  if (reviewItems.length === 0) return null;

  // Buka form dengan isian yang sudah terbaca. Catatan baru dihapus dari antrean oleh halaman
  // add-transaction setelah tersimpan, jadi aman kalau formnya ditutup.
  function openForm({ item, parsed }: ReviewQuickAdd) {
    router.push({
      pathname: "/add-transaction",
      params: {
        type: parsed.type,
        amount: parsed.amount?.toString() ?? "",
        walletId: parsed.walletId?.toString() ?? "",
        note: parsed.note ?? "",
        occurredAt: toDbDateTime(new Date(item.createdAt)),
        quickAddId: item.id,
      },
    });
  }

  function confirmDiscard({ item }: ReviewQuickAdd) {
    Alert.alert("Discard this note?", `"${item.text}" won't be recorded.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => removeQuickAdd(item.id) },
    ]);
  }

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="alert-circle-outline" size={20} color={colors.warning} />
        <Text style={styles.title}>Needs review</Text>
        <Text style={styles.detail}>{reviewItems.length}</Text>
      </View>

      {reviewItems.map((entry) => {
        const createdAt = new Date(entry.item.createdAt);
        return (
          <View key={entry.item.id} style={styles.row}>
            <View style={styles.text}>
              <Text style={styles.note} numberOfLines={2}>
                {entry.item.text}
              </Text>
              <Text style={styles.reason}>{reviewReasonLabels[entry.reason]}</Text>
              <Text style={styles.detail}>
                {formatDateLabel(createdAt)}, {formatTime(createdAt)}
              </Text>
            </View>
            <Pressable
              android_ripple={{ color: colors.primaryTint, borderless: true }}
              style={styles.discard}
              onPress={() => confirmDiscard(entry)}
              accessibilityRole="button"
              accessibilityLabel={`Discard ${entry.item.text}`}
            >
              <Ionicons name="trash-outline" size={20} color={colors.textMuted} />
            </Pressable>
            <Pressable
              android_ripple={{ color: colors.primaryTint }}
              style={styles.fix}
              onPress={() => openForm(entry)}
              accessibilityRole="button"
              accessibilityLabel={`Fix ${entry.item.text}`}
            >
              <Text style={styles.fixText}>Fix</Text>
            </Pressable>
          </View>
        );
      })}
    </Card>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius, fontSize, touch }) => ({
  card: {
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  note: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  reason: {
    fontSize: fontSize.xs,
    color: colors.warning,
  },
  detail: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  discard: {
    width: touch,
    height: touch,
    alignItems: "center",
    justifyContent: "center",
  },
  fix: {
    minHeight: touch,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryTint,
    overflow: "hidden",
  },
  fixText: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.primary,
  },
}));
