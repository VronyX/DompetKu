import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { FlatList, Modal, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, useInputStyles } from "@/components/ui";
import {
  currencyName,
  currencySymbol,
  POPULAR_CURRENCY_CODES,
  searchCurrencies,
} from "@/lib/currencies";
import { makeStyles, useTheme } from "@/theme";

type CurrencyPickerProps = {
  value: string | null;
  onChange: (code: string) => void;
  error?: string;
};

// Kotak kecil berisi simbol ("S$"); mata uang tanpa simbol menampilkan kodenya.
// Di-export supaya kartu valas di Dashboard memakai tampilan yang sama.
export function CurrencyBadge({ code }: { code: string }) {
  const styles = useStyles();
  const symbol = currencySymbol(code) ?? code;
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText} numberOfLines={1}>
        {symbol}
      </Text>
    </View>
  );
}

// Pemilih mata uang berbentuk "dropdown": isian yang bisa ditekan, lalu muncul sheet dari bawah.
// Sheet berisi mata uang populer + "Other currency…" untuk mencari di semua mata uang.
export function CurrencyPicker({ value, onChange, error }: CurrencyPickerProps) {
  const styles = useStyles();
  const inputStyles = useInputStyles();
  const { colors } = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Field label="Currency" error={error}>
      <Pressable
        onPress={() => setIsOpen(true)}
        style={[inputStyles.input, styles.trigger, error ? inputStyles.inputError : null]}
        accessibilityRole="button"
        accessibilityLabel={value !== null ? `Currency ${value}` : "Choose currency"}
      >
        {value !== null ? (
          <>
            <CurrencyBadge code={value} />
            <Text style={styles.triggerText} numberOfLines={1}>
              <Text style={styles.code}>{value}</Text>
              <Text style={styles.name}> · {currencyName(value)}</Text>
            </Text>
          </>
        ) : (
          <Text style={[styles.triggerText, styles.placeholder]}>Choose currency</Text>
        )}
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>

      {/* Render hanya saat dibuka -> mode & kata kunci selalu mulai baru (pola DatePickerSheet). */}
      {isOpen && (
        <CurrencySheet
          value={value}
          onSelect={(code) => {
            onChange(code);
            setIsOpen(false);
          }}
          onClose={() => setIsOpen(false)}
        />
      )}
    </Field>
  );
}

type CurrencySheetProps = {
  value: string | null;
  onSelect: (code: string) => void;
  onClose: () => void;
};

function CurrencySheet({ value, onSelect, onClose }: CurrencySheetProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Mata uang terpilih yang BUKAN populer langsung membuka mode "Other", supaya kelihatan.
  const popular: readonly string[] = POPULAR_CURRENCY_CODES;
  const [mode, setMode] = useState<"popular" | "other">(
    value !== null && !popular.includes(value) ? "other" : "popular",
  );
  const [search, setSearch] = useState("");

  const codes =
    mode === "popular" ? [...POPULAR_CURRENCY_CODES] : searchCurrencies(search).map((c) => c.code);

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={mode === "other" ? () => setMode("popular") : onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />

      <View
        style={[
          styles.sheet,
          mode === "other" && styles.sheetTall,
          { paddingBottom: insets.bottom + 8 },
        ]}
      >
        <View style={styles.header}>
          {mode === "other" && (
            <Pressable
              onPress={() => setMode("popular")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <Ionicons name="chevron-back" size={22} color={colors.text} />
            </Pressable>
          )}
          <Text style={styles.title}>{mode === "popular" ? "Choose currency" : "Other currency"}</Text>
        </View>

        {mode === "other" && (
          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder="Search code or name, e.g. CHF, peso"
            placeholderTextColor={colors.textSubtle}
            cursorColor={colors.primary}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
          />
        )}

        <FlatList
          data={codes}
          keyExtractor={(code) => code}
          // Ketuk baris langsung memilih, walau keyboard masih terbuka.
          keyboardShouldPersistTaps="handled"
          renderItem={({ item: code }) => (
            <Pressable
              onPress={() => onSelect(code)}
              android_ripple={{ color: colors.primaryTint }}
              style={styles.row}
              accessibilityRole="button"
              accessibilityState={{ selected: code === value }}
            >
              <CurrencyBadge code={code} />
              <Text style={styles.rowCode}>{code}</Text>
              <Text style={styles.rowName} numberOfLines={1}>
                {currencyName(code)}
              </Text>
              {code === value && <Ionicons name="checkmark" size={20} color={colors.primary} />}
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>No currency matches &quot;{search.trim()}&quot;.</Text>
          }
          ListFooterComponent={
            mode === "popular" ? (
              <Pressable
                onPress={() => setMode("other")}
                android_ripple={{ color: colors.primaryTint }}
                style={styles.row}
                accessibilityRole="button"
              >
                <View style={styles.badge}>
                  <Ionicons name="search" size={15} color={colors.textSecondary} />
                </View>
                <Text style={[styles.rowName, styles.otherText]}>Other currency…</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>
            ) : undefined
          }
        />
      </View>
    </Modal>
  );
}

const useStyles = makeStyles(({ colors, spacing, radius, fontSize }) => ({
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
  },
  triggerText: {
    flex: 1,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  code: {
    fontWeight: "600",
    color: colors.text,
  },
  name: {
    color: colors.textMuted,
  },
  placeholder: {
    color: colors.textSubtle,
  },
  badge: {
    minWidth: 32,
    height: 32,
    paddingHorizontal: 6,
    borderRadius: radius.sm - 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
  },
  badgeText: {
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
  },
  sheet: {
    maxHeight: "75%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.lg,
  },
  // Mode Other: tinggi tetap & kotak cari di ATAS, supaya tidak tertutup keyboard.
  sheetTall: {
    height: "85%",
    maxHeight: "85%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.text,
  },
  search: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
    fontSize: fontSize.md,
    color: colors.text,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  rowCode: {
    width: 40,
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
  },
  rowName: {
    flex: 1,
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  otherText: {
    color: colors.text,
  },
  empty: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
}));
