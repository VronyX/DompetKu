import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";

import { useFormStyles } from "@/components/formStyles";
import { Button, Card, Chip, ChipRow, Screen } from "@/components/ui";
import { ME, useSplitScan } from "@/context/SplitScanContext";
import {
  isAssigned,
  itemTotal,
  splitUnassignedEvenly,
  toggleEveryone,
  togglePerson,
  type BillItem,
} from "@/lib/billSplit";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles, numeric, useTheme } from "@/theme";

const MAX_PORTIONS = 99;

// Langkah 3 dari 4: siapa makan apa. Ketuk nama di tiap item; beberapa nama = patungan rata.
// "Portions" untuk pembagian tidak rata (mis. Es Teh x3: saya 1, Andi 2).
export default function SplitAssign() {
  const formStyles = useFormStyles();
  const styles = useStyles();
  const { items, people, portions, setPortions } = useSplitScan();
  // Item yang bagian "Portions"-nya sedang terbuka (hanya satu sekaligus).
  const [openItemId, setOpenItemId] = useState<number | null>(null);

  const doneCount = items.filter((item) => isAssigned(portions, item.id)).length;
  const allDone = doneCount === items.length;

  function goToSummary() {
    router.push("/split-scan/summary");
  }

  function seeResult() {
    if (allDone) {
      goToSummary();
      return;
    }
    const left = items.length - doneCount;
    // Alert.alert = dialog bawaan Android dengan beberapa tombol (mirip window.confirm di web,
    // tapi tombolnya bisa diatur).
    Alert.alert(
      `${left} item${left > 1 ? "s" : ""} not assigned`,
      "Split them evenly between everyone?",
      [
        { text: "Pick myself", style: "cancel" },
        {
          text: "Split evenly",
          onPress: () => {
            setPortions(splitUnassignedEvenly(portions, items, people));
            goToSummary();
          },
        },
      ],
    );
  }

  function setPortion(itemId: number, name: string, count: number) {
    const current = { ...(portions[itemId] ?? {}) };
    if (count <= 0) delete current[name];
    else current[name] = Math.min(count, MAX_PORTIONS);
    setPortions({ ...portions, [itemId]: current });
  }

  return (
    <Screen footer={<Button title={allDone ? "See result" : `See result (${doneCount}/${items.length})`} onPress={seeResult} />}>
      <Text style={formStyles.hint}>Tap the names on each item. More than one name = shared evenly.</Text>

      <View style={styles.progressRow}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              allDone && styles.progressDone,
              { width: `${items.length === 0 ? 0 : (doneCount / items.length) * 100}%` },
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          {doneCount}/{items.length}
        </Text>
      </View>
      {!allDone && (
        <Pressable
          onPress={() => setPortions(splitUnassignedEvenly(portions, items, people))}
          hitSlop={8}
          style={styles.splitRest}
        >
          <Text style={formStyles.link}>Split the rest evenly</Text>
        </Pressable>
      )}

      <View style={styles.list}>
        {items.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            people={people}
            portions={portions[item.id] ?? {}}
            isOpen={openItemId === item.id}
            onToggleOpen={() => setOpenItemId(openItemId === item.id ? null : item.id)}
            onTogglePerson={(name) => setPortions(togglePerson(portions, item.id, name))}
            onToggleEveryone={() => setPortions(toggleEveryone(portions, item.id, people))}
            onSetPortion={(name, count) => setPortion(item.id, name, count)}
          />
        ))}
      </View>
    </Screen>
  );
}

type ItemCardProps = {
  item: BillItem;
  people: string[];
  portions: Record<string, number>;
  isOpen: boolean;
  onToggleOpen: () => void;
  onTogglePerson: (name: string) => void;
  onToggleEveryone: () => void;
  onSetPortion: (name: string, count: number) => void;
};

const displayName = (name: string) => (name === ME ? "Me" : name);

function ItemCard({
  item,
  people,
  portions,
  isOpen,
  onToggleOpen,
  onTogglePerson,
  onToggleEveryone,
  onSetPortion,
}: ItemCardProps) {
  const styles = useStyles();
  const formStyles = useFormStyles();
  const total = itemTotal(item);
  const selected = people.filter((name) => (portions[name] ?? 0) > 0);
  const totalPortions = selected.reduce((sum, name) => sum + portions[name], 0);
  const even = selected.every((name) => portions[name] === portions[selected[0]]);
  const everyone = selected.length === people.length;

  // Keterangan di bawah chip: siapa bayar berapa untuk item ini.
  let note = "Not assigned yet";
  if (selected.length === 1) {
    note = `${displayName(selected[0])} pays ${formatRupiah(total)}`;
  } else if (selected.length > 1 && even) {
    note = `${selected.length} people · ${formatRupiah(Math.round(total / selected.length))} each`;
  } else if (selected.length > 1) {
    note = selected
      .map((name) => `${displayName(name)} ${formatRupiah(Math.round((total * portions[name]) / totalPortions))}`)
      .join(" · ");
  }

  return (
    <Card style={[styles.card, selected.length > 0 && styles.cardDone]}>
      <View style={styles.cardHeader}>
        <Text style={styles.itemName}>
          {item.name}
          {item.qty > 1 ? ` ×${item.qty}` : ""}
        </Text>
        <Text style={styles.itemTotal}>{formatRupiah(total)}</Text>
      </View>

      <ChipRow>
        {people.map((name) => {
          const count = portions[name] ?? 0;
          // Porsi tidak rata -> tampilkan jumlah porsi di chip, mis. "Andi ×2".
          const label = count > 0 && !even ? `${displayName(name)} ×${count}` : displayName(name);
          return <Chip key={name} label={label} selected={count > 0} onPress={() => onTogglePerson(name)} />;
        })}
        {people.length > 2 && <Chip label={everyone ? "Clear" : "All"} onPress={onToggleEveryone} />}
      </ChipRow>

      <View style={styles.noteRow}>
        <Text style={[styles.note, selected.length === 0 && styles.noteEmpty]}>{note}</Text>
        {selected.length > 0 && (
          <Pressable onPress={onToggleOpen} hitSlop={8}>
            <Text style={[formStyles.link, styles.portionsLink]}>{isOpen ? "Done" : "Portions"}</Text>
          </Pressable>
        )}
      </View>

      {isOpen && (
        <View style={styles.portions}>
          {people.map((name) => (
            <View key={name} style={styles.portionRow}>
              <Text style={styles.portionName}>{displayName(name)}</Text>
              <Stepper value={portions[name] ?? 0} onChange={(count) => onSetPortion(name, count)} />
            </View>
          ))}
          <Text style={formStyles.hint}>The price is split by the number of portions.</Text>
        </View>
      )}
    </Card>
  );
}

// Tombol − angka + (tanpa keyboard).
function Stepper({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.stepper}>
      <Pressable
        onPress={() => onChange(value - 1)}
        disabled={value === 0}
        style={styles.stepButton}
        android_ripple={{ color: colors.primaryTint, borderless: true }}
        accessibilityLabel="Fewer portions"
      >
        <Text style={[styles.stepText, value === 0 && styles.stepDisabled]}>−</Text>
      </Pressable>
      <Text style={styles.stepValue}>{value}</Text>
      <Pressable
        onPress={() => onChange(value + 1)}
        style={styles.stepButton}
        android_ripple={{ color: colors.primaryTint, borderless: true }}
        accessibilityLabel="More portions"
      >
        <Text style={styles.stepText}>+</Text>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize, radius, touch }) => ({
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginTop: spacing.md,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.primary,
  },
  progressDone: {
    backgroundColor: colors.success,
  },
  progressText: {
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.textSecondary,
    ...numeric,
  },
  splitRest: {
    marginTop: spacing.sm,
    alignSelf: "flex-start",
  },
  list: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  card: {
    gap: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: "transparent",
  },
  // Item yang sudah dipilih: garis tipis hijau di kiri, supaya mudah melihat mana yang belum.
  cardDone: {
    borderLeftColor: colors.success,
  },
  cardHeader: {
    flexDirection: "row",
    gap: spacing.md,
  },
  itemName: {
    flex: 1,
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
  },
  itemTotal: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
    ...numeric,
  },
  noteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  note: {
    flex: 1,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  noteEmpty: {
    color: colors.textMuted,
  },
  portionsLink: {
    fontSize: fontSize.sm,
  },
  portions: {
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    paddingTop: spacing.sm,
  },
  portionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  portionName: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
  },
  stepButton: {
    width: touch,
    height: touch,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: {
    fontSize: 22,
    color: colors.primary,
  },
  stepDisabled: {
    color: colors.textSubtle,
  },
  stepValue: {
    minWidth: 24,
    textAlign: "center",
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
    ...numeric,
  },
}));
