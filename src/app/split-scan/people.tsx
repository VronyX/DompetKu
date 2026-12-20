import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { useFormStyles } from "@/components/formStyles";
import { Button, Card, Chip, ChipRow, Screen, useInputStyles } from "@/components/ui";
import { useDebts } from "@/context/DebtsContext";
import { ME, useSplitScan } from "@/context/SplitScanContext";
import { keepPeople, nameProblem } from "@/lib/billSplit";
import { makeStyles, useTheme } from "@/theme";

const MAX_NAME_LENGTH = 30;
const MAX_SUGGESTIONS = 8;

// Langkah 2 dari 4: siapa saja yang ikut. "Me" (saya) selalu ada di urutan pertama.
export default function SplitPeople() {
  const formStyles = useFormStyles();
  const inputStyles = useInputStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const { people, setPeople, portions, setPortions } = useSplitScan();
  const { debts } = useDebts();

  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Saran nama = orang yang pernah tercatat di Debts (hutang/piutang), belum ada di daftar.
  // Set dipakai untuk membuang nama dobel (huruf besar-kecil dianggap sama).
  const seen = new Set(people.map((person) => person.toLowerCase()));
  const suggestions: string[] = [];
  for (const debt of debts) {
    const key = debt.personName.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    suggestions.push(debt.personName);
    if (suggestions.length === MAX_SUGGESTIONS) break;
  }

  function addPerson(newName: string) {
    const problem = nameProblem(newName, people);
    setError(problem);
    if (problem !== null) return;
    setPeople([...people, newName.trim()]);
    setName("");
  }

  function removePerson(index: number) {
    const next = people.filter((_, i) => i !== index);
    setPeople(next);
    // Porsi milik orang yang dihapus ikut dibuang, supaya tidak "nyangkut" di langkah berikutnya.
    setPortions(keepPeople(portions, next));
  }

  function goNext() {
    if (people.length < 2) {
      setError("Add at least one other person.");
      return;
    }
    router.push("/split-scan/assign");
  }

  return (
    <Screen footer={<Button title="Next" onPress={goNext} />}>
      <Text style={formStyles.hint}>Who shared this bill? You&apos;re already in.</Text>

      <Card style={styles.list}>
        {people.map((person, index) => (
          <View key={person} style={[styles.personRow, index > 0 && styles.divider]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{person.charAt(0).toUpperCase()}</Text>
            </View>
            <Text style={styles.personName}>{person === ME ? "Me (you)" : person}</Text>
            {index > 0 && (
              <Pressable onPress={() => removePerson(index)} hitSlop={8} accessibilityLabel={`Remove ${person}`}>
                <Text style={styles.remove}>✕</Text>
              </Pressable>
            )}
          </View>
        ))}
      </Card>

      <Text style={formStyles.label}>Add a person</Text>
      <View style={styles.addRow}>
        <TextInput
          style={[inputStyles.input, styles.flex]}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setError(null);
          }}
          placeholder="Name"
          placeholderTextColor={colors.textSubtle}
          maxLength={MAX_NAME_LENGTH}
          // Enter di keyboard = tambahkan, dan keyboard tetap terbuka untuk nama berikutnya.
          onSubmitEditing={() => addPerson(name)}
          submitBehavior="submit"
          returnKeyType="done"
        />
        <Button title="Add" variant="outline" onPress={() => addPerson(name)} />
      </View>
      {error !== null && <Text style={formStyles.errorText}>{error}</Text>}

      {suggestions.length > 0 && (
        <>
          <Text style={formStyles.label}>From your debts</Text>
          <ChipRow>
            {suggestions.map((suggestion) => (
              <Chip key={suggestion} label={`+ ${suggestion}`} onPress={() => addPerson(suggestion)} />
            ))}
          </ChipRow>
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize, radius }) => ({
  flex: {
    flex: 1,
  },
  list: {
    marginTop: spacing.lg,
    paddingVertical: 0,
  },
  personRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 52,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryTint,
  },
  avatarText: {
    fontSize: fontSize.sm,
    fontWeight: "700",
    color: colors.primary,
  },
  personName: {
    flex: 1,
    fontSize: fontSize.md,
    color: colors.text,
  },
  remove: {
    paddingHorizontal: 4,
    fontSize: 18,
    color: colors.textSubtle,
  },
  addRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
}));
