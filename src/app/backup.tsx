import { useEffect, useState } from "react";
import { ActivityIndicator, Text } from "react-native";

import { Button, Card, Screen } from "@/components/ui";
import {
  describeSignInError,
  getSignedInAccount,
  signIn,
  signOut,
  type GoogleAccount,
} from "@/lib/googleAuth";
import { makeStyles, useTheme } from "@/theme";

// Halaman "Backup" (Tahap 12a): login Google dulu. Tombol backup & restore menyusul di 12b/12c.
export default function Backup() {
  const { colors } = useTheme();
  const styles = useStyles();
  // undefined = masih mengecek apakah sudah login; null = belum login.
  const [account, setAccount] = useState<GoogleAccount | null | undefined>(undefined);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Saat halaman dibuka: cek apakah sudah pernah login (tanpa menampilkan layar login).
  useEffect(() => {
    getSignedInAccount()
      .then(setAccount)
      .catch((err: unknown) => {
        setAccount(null);
        setError(describeSignInError(err));
      });
  }, []);

  async function handleSignIn() {
    setIsBusy(true);
    setError(null);
    try {
      const signedIn = await signIn();
      // null = pengguna menutup layar pilih akun; tidak dianggap error.
      if (signedIn) setAccount(signedIn);
    } catch (err) {
      setError(describeSignInError(err));
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSignOut() {
    setIsBusy(true);
    setError(null);
    try {
      await signOut();
      setAccount(null);
    } catch (err) {
      setError(describeSignInError(err));
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <Screen>
      <Card>
        <Text style={styles.title}>Google Drive</Text>
        <Text style={styles.detail}>
          Backups are stored in a hidden app folder in your Google Drive. The app cannot see your other
          Drive files.
        </Text>

        {account === undefined ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : account === null ? (
          <Button
            title={isBusy ? "Signing in..." : "Sign in with Google"}
            onPress={handleSignIn}
            disabled={isBusy}
            style={styles.button}
          />
        ) : (
          <>
            <Text style={styles.label}>Signed in as</Text>
            <Text style={styles.email}>{account.email}</Text>
            <Button
              title="Sign out"
              variant="danger"
              onPress={handleSignOut}
              disabled={isBusy}
              style={styles.button}
            />
          </>
        )}

        {error && <Text style={styles.error}>{error}</Text>}
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize }) => ({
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
  label: {
    marginTop: spacing.lg,
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  email: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.text,
  },
  button: {
    marginTop: spacing.lg,
  },
  loader: {
    marginTop: spacing.lg,
  },
  error: {
    marginTop: spacing.md,
    fontSize: fontSize.xs,
    color: colors.danger,
  },
}));
