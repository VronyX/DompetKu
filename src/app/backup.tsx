import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";

import { Button, Card, Screen } from "@/components/ui";
import { createBackup, exportBackup, listBackups, restoreBackup } from "@/lib/backup";
import { formatBackupTime, formatFileSize, MAX_BACKUPS } from "@/lib/backupFiles";
import type { DriveFile } from "@/lib/driveApi";
import {
  describeSignInError,
  getSignedInAccount,
  signIn,
  signOut,
  type GoogleAccount,
} from "@/lib/googleAuth";
import { makeStyles, useTheme } from "@/theme";

// Halaman "Backup":
// - 12a: login Google
// - 12b: "Back up now" + daftar backup di Drive (maksimal MAX_BACKUPS terbaru)
// - 12c: restore salah satu backup (mengganti semua data di HP)
// - Export: kirim salah satu backup lewat menu share (data di HP tidak berubah)
export default function Backup() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const styles = useStyles();
  // undefined = masih mengecek apakah sudah login; null = belum login.
  const [account, setAccount] = useState<GoogleAccount | null | undefined>(undefined);
  // null = daftar backup belum dimuat.
  const [backups, setBackups] = useState<DriveFile[] | null>(null);
  // Satu state untuk "sedang sibuk apa", supaya tombol lain tidak bisa ditekan bersamaan.
  const [busy, setBusy] = useState<"signIn" | "signOut" | "backup" | "restore" | "export" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Saat halaman dibuka: cek apakah sudah pernah login (tanpa menampilkan layar login),
  // lalu muat daftar backup kalau sudah login.
  // setState dipanggil di dalam .then (setelah jawaban datang), bukan langsung di badan effect.
  useEffect(() => {
    getSignedInAccount()
      .then(async (signedIn) => {
        setAccount(signedIn);
        if (signedIn) setBackups(await listBackups());
      })
      .catch((err: unknown) => {
        setAccount((current) => current ?? null);
        setError(describeSignInError(err));
      });
  }, []);

  // Pola yang sama untuk semua tombol: tandai sibuk, bersihkan pesan, jalankan, tangkap error.
  async function run(kind: NonNullable<typeof busy>, action: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    setMessage(null);
    try {
      await action();
    } catch (err) {
      setError(describeSignInError(err));
    } finally {
      setBusy(null);
    }
  }

  const handleSignIn = () =>
    run("signIn", async () => {
      const signedIn = await signIn();
      // null = pengguna menutup layar pilih akun; tidak dianggap error.
      if (!signedIn) return;
      setAccount(signedIn);
      setBackups(await listBackups());
    });

  const handleSignOut = () =>
    run("signOut", async () => {
      await signOut();
      setAccount(null);
      setBackups(null);
    });

  const handleBackup = () =>
    run("backup", async () => {
      const created = await createBackup(db);
      setMessage(`Backup saved (${formatFileSize(created.size)}).`);
      setBackups(await listBackups());
    });

  // Restore mengganti SEMUA data di HP, jadi wajib konfirmasi dulu.
  function confirmRestore(backup: DriveFile) {
    Alert.alert(
      "Restore this backup?",
      `All data on this phone will be replaced with the backup from ${formatBackupTime(backup.createdTime)}. ` +
        "Anything recorded after that will be lost. Tap \"Back up now\" first if you want to keep it.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Restore",
          style: "destructive",
          // Kalau berhasil, aplikasi dimuat ulang (halaman ini hilang), jadi tidak perlu pesan sukses.
          onPress: () => run("restore", () => restoreBackup(db, backup)),
        },
      ],
    );
  }

  const handleExport = (backup: DriveFile) => run("export", () => exportBackup(backup));

  const isBusy = busy !== null;

  return (
    <Screen>
      {/* --- Akun Google --- */}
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
            title={busy === "signIn" ? "Signing in..." : "Sign in with Google"}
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
      </Card>

      {/* --- Backup (hanya kalau sudah login) --- */}
      {account && (
        <Card style={styles.section}>
          <Text style={styles.title}>Backups</Text>
          <Text style={styles.detail}>
            {backups && backups.length > 0
              ? `Last backup: ${formatBackupTime(backups[0].createdTime)}`
              : "No backup yet."}
          </Text>
          <Text style={styles.detail}>Only the {MAX_BACKUPS} newest backups are kept.</Text>

          <Button
            title={busy === "backup" ? "Backing up..." : "Back up now"}
            onPress={handleBackup}
            disabled={isBusy}
            style={styles.button}
          />

          {busy === "restore" && <Text style={styles.detail}>Restoring... the app will reload.</Text>}
          {busy === "export" && <Text style={styles.detail}>Downloading backup...</Text>}

          {backups === null ? (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          ) : (
            backups.map((backup) => (
              <View key={backup.id} style={styles.row}>
                <View>
                  <Text style={styles.rowText}>{formatBackupTime(backup.createdTime)}</Text>
                  <Text style={styles.rowSize}>{formatFileSize(backup.size)}</Text>
                </View>
                <View style={styles.actions}>
                  <Pressable
                    onPress={() => handleExport(backup)}
                    disabled={isBusy}
                    hitSlop={8}
                    style={({ pressed }) => (pressed || isBusy) && styles.pressed}
                  >
                    <Text style={styles.action}>Export</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => confirmRestore(backup)}
                    disabled={isBusy}
                    hitSlop={8}
                    style={({ pressed }) => (pressed || isBusy) && styles.pressed}
                  >
                    <Text style={styles.action}>Restore</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </Card>
      )}

      {message && <Text style={styles.message}>{message}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}
    </Screen>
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
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    marginTop: spacing.sm,
  },
  rowText: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  rowSize: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.lg,
  },
  action: {
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.primary,
  },
  pressed: {
    opacity: 0.5,
  },
  message: {
    marginTop: spacing.md,
    fontSize: fontSize.sm,
    color: colors.success,
  },
  error: {
    marginTop: spacing.md,
    fontSize: fontSize.xs,
    color: colors.danger,
  },
}));
