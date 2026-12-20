// Bagian "Receipt scanning" di halaman Settings (Tahap 13D).
//
// API key Groq disimpan lewat aiSettings.ts ke SecureStore (terenkripsi, tidak ikut backup Drive).
// Key yang sudah tersimpan TIDAK pernah ditampilkan lagi: layar hanya tahu "ada / tidak ada".

import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Alert, Linking, Text } from "react-native";

import { Button, Card, TextField } from "@/components/ui";
import { DEFAULT_AI_MODEL } from "@/lib/aiReceipt";
import { getAiModel, hasAiKey, removeAiKey, saveAiKey, saveAiModel } from "@/lib/aiSettings";
import { makeStyles } from "@/theme";

const GROQ_KEYS_URL = "https://console.groq.com/keys";

export function AiScanSettings() {
  const db = useSQLiteContext();
  const styles = useStyles();
  // null = belum dimuat dari SecureStore.
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const [model, setModel] = useState("");
  const [savedModel, setSavedModel] = useState("");

  useEffect(() => {
    hasAiKey().then(setHasKey);
    getAiModel(db).then((value) => {
      setModel(value);
      setSavedModel(value);
    });
  }, [db]);

  async function handleSaveKey() {
    const key = keyInput.trim();
    if (key === "") return;
    await saveAiKey(key);
    setKeyInput("");
    setHasKey(true);
  }

  function handleRemoveKey() {
    Alert.alert("Remove API key?", "Receipts will be read on this phone instead.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removeAiKey();
          setHasKey(false);
        },
      },
    ]);
  }

  async function handleSaveModel() {
    await saveAiModel(db, model);
    const next = model.trim() === "" ? DEFAULT_AI_MODEL : model.trim();
    setModel(next);
    setSavedModel(next);
  }

  if (hasKey === null) return null;

  return (
    <Card style={styles.section}>
      <Text style={styles.title}>Receipt scanning</Text>
      <Text style={styles.detail}>
        Split by item can read receipt photos with AI (Groq, free). Without a key, receipts are read
        on this phone, which is less accurate. The photo is sent to Groq only when you scan.
      </Text>

      {hasKey ? (
        <>
          <Text style={styles.status}>Groq API key saved</Text>
          <Button
            title="Remove API key"
            variant="danger"
            onPress={handleRemoveKey}
            style={styles.button}
          />
        </>
      ) : (
        <>
          <TextField
            label="Groq API key"
            hint="Create a free key at console.groq.com/keys and paste it here. It is stored encrypted on this phone and is not included in backups."
            value={keyInput}
            onChangeText={setKeyInput}
            placeholder="gsk_..."
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Button
            title="Save API key"
            onPress={handleSaveKey}
            disabled={keyInput.trim() === ""}
            style={styles.button}
          />
          <Button
            title="Open console.groq.com"
            variant="outline"
            onPress={() => Linking.openURL(GROQ_KEYS_URL)}
            style={styles.buttonSmallGap}
          />
        </>
      )}

      <TextField
        label="AI model"
        hint={`Change this only if Groq retires the model. Leave empty for the default (${DEFAULT_AI_MODEL}).`}
        value={model}
        onChangeText={setModel}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {model.trim() !== savedModel && (
        <Button title="Save model" variant="outline" onPress={handleSaveModel} style={styles.button} />
      )}
    </Card>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  section: {
    marginTop: spacing.md,
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.text,
  },
  detail: {
    marginTop: spacing.xs,
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  status: {
    marginTop: spacing.lg,
    fontSize: fontSize.md,
    color: colors.income,
  },
  button: {
    marginTop: spacing.lg,
  },
  buttonSmallGap: {
    marginTop: spacing.sm,
  },
}));
