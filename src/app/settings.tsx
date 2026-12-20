import Ionicons from "@expo/vector-icons/Ionicons";
import * as LocalAuthentication from "expo-local-authentication";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";

import { AiScanSettings } from "@/components/AiScanSettings";
import { Button, Card, Screen, Segment, ToggleField, type SegmentOption } from "@/components/ui";
import { useRecurringBills } from "@/context/RecurringBillsContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { getSetting, setSetting } from "@/db/settings";
import { formatDate } from "@/lib/dates";
import {
  getReminderSettings,
  getScheduledReminders,
  requestNotificationPermission,
  saveReminderSettings,
  sendTestReminder,
  syncBillReminders,
  type ReminderSettings,
  type ScheduledReminder,
} from "@/lib/notifications";
import { REMINDER_HORIZON_DAYS, type ReminderDaysBefore } from "@/lib/reminders";
import { makeStyles, useTheme } from "@/theme";

// Segment hanya menerima string/boolean, jadi jumlah hari ditulis sebagai teks lalu diubah ke angka.
type DaysOption = "0" | "1" | "3";
const daysOptions: SegmentOption<DaysOption>[] = [
  { value: "0", label: "Same day" },
  { value: "1", label: "1 day" },
  { value: "3", label: "3 days" },
];

// "9 Dec 2026, 08:00"
function formatFireAt(date: Date): string {
  const hours = date.getHours().toString().padStart(2, "0");
  const minutes = date.getMinutes().toString().padStart(2, "0");
  return `${formatDate(date)}, ${hours}:${minutes}`;
}

// Halaman "Settings": pengaturan aplikasi yang disimpan di tabel settings.
// - S-1: kunci aplikasi
// - S-2: pengingat tagihan
// - Backup: pintu masuk ke halaman Backup (dulu ada di menu FAB)
// - 13D: API key Groq untuk scan struk (komponen AiScanSettings)
export default function Settings() {
  const db = useSQLiteContext();
  const styles = useStyles();
  const { colors } = useTheme();
  // undefined = belum dimuat, null = belum pernah backup.
  const [lastBackupAt, setLastBackupAt] = useState<string | null | undefined>(undefined);

  // useFocusEffect (bukan useEffect): dijalankan ulang setiap kali halaman ini terlihat lagi,
  // jadi setelah backup lalu kembali ke Settings, waktunya langsung terbarui.
  useFocusEffect(
    useCallback(() => {
      getSetting(db, "last_backup_at").then(setLastBackupAt);
    }, [db]),
  );
  const { bills } = useRecurringBills();
  const { wallets } = useWallets();
  const { cardCharges } = useTransactions();
  // null = setting belum dimuat dari database (bagiannya belum ditampilkan).
  const [appLock, setAppLock] = useState<boolean | null>(null);
  const [reminders, setReminders] = useState<ReminderSettings | null>(null);
  const [scheduled, setScheduled] = useState<ScheduledReminder[]>([]);

  const loadScheduled = useCallback(() => {
    getScheduledReminders()
      .then(setScheduled)
      .catch((error: unknown) => console.error(error));
  }, []);

  useEffect(() => {
    getSetting(db, "app_lock").then((value) => setAppLock(value === "1"));
    getReminderSettings(db).then(setReminders);
    loadScheduled();
  }, [db, loadScheduled]);

  // ---------- S-1: App lock ----------

  // Simpan langsung saat sakelar diketuk (tanpa tombol Save), seperti Settings Android.
  async function handleAppLockChange(value: boolean) {
    if (!value) {
      setAppLock(false);
      await setSetting(db, "app_lock", "0");
      return;
    }

    // Menyalakan kunci: pastikan HP punya kunci layar (sidik jari ATAU PIN/pola).
    // getEnrolledLevelAsync dipakai (bukan hanya cek sidik jari) supaya HP yang hanya pakai PIN
    // juga bisa. NONE = tidak ada kunci layar sama sekali.
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level === LocalAuthentication.SecurityLevel.NONE) {
      Alert.alert(
        "No screen lock",
        "Set up a fingerprint, PIN, or pattern in your phone settings first.",
      );
      return;
    }

    // Wajib berhasil sekali dulu, supaya pengguna tahu cara membukanya dan tidak terkunci di luar.
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Turn on app lock",
      cancelLabel: "Cancel",
    });
    if (!result.success) return;

    setAppLock(true);
    await setSetting(db, "app_lock", "1");
  }

  // ---------- S-2: Bill reminders ----------

  // Simpan setting -> jadwalkan ulang -> tampilkan daftar jadwal terbaru.
  async function applyReminderSettings(next: ReminderSettings) {
    setReminders(next);
    await saveReminderSettings(db, next);
    await syncBillReminders(db, bills, wallets, cardCharges);
    loadScheduled();
  }

  async function handleRemindersChange(enabled: boolean) {
    if (!reminders) return;
    // Menyalakan: minta izin notifikasi dulu (Android 13+). Ditolak -> tetap mati.
    if (enabled && !(await requestNotificationPermission())) {
      Alert.alert(
        "Notifications are blocked",
        "Allow notifications for Dompetku in your phone settings, then try again.",
      );
      return;
    }
    await applyReminderSettings({ ...reminders, enabled });
  }

  async function handleDaysChange(value: DaysOption) {
    if (!reminders) return;
    await applyReminderSettings({ ...reminders, daysBefore: Number(value) as ReminderDaysBefore });
  }

  async function handleTest() {
    if (!(await requestNotificationPermission())) {
      Alert.alert("Notifications are blocked", "Allow notifications for Dompetku in your phone settings.");
      return;
    }
    await sendTestReminder();
    Alert.alert("Test reminder", "A notification will appear in about 10 seconds. Go to the home screen to see it.");
  }

  return (
    <Screen>
      <Card>
        <Text style={styles.title}>Security</Text>
        {appLock !== null && (
          <ToggleField
            label="App lock"
            hint="Ask for your fingerprint or screen lock when opening the app, and after leaving it for more than 1 minute."
            value={appLock}
            onChange={handleAppLockChange}
          />
        )}
      </Card>

      <Card style={styles.section}>
        <Text style={styles.title}>Reminders</Text>
        {reminders !== null && (
          <>
            <ToggleField
              label="Bill reminders"
              hint="Get a notification at 08:00 before recurring bills and credit card bills are due. Paid bills are skipped."
              value={reminders.enabled}
              onChange={handleRemindersChange}
            />

            {reminders.enabled && (
              <>
                <Text style={styles.label}>Remind me</Text>
                <View style={styles.segment}>
                  <Segment
                    options={daysOptions}
                    value={String(reminders.daysBefore) as DaysOption}
                    onChange={handleDaysChange}
                  />
                </View>

                <Text style={styles.label}>Upcoming reminders</Text>
                {scheduled.length === 0 ? (
                  <Text style={styles.detail}>
                    Nothing scheduled in the next {REMINDER_HORIZON_DAYS} days.
                  </Text>
                ) : (
                  scheduled.map((item) => (
                    <View key={item.id} style={styles.row}>
                      <Text style={styles.rowText}>{item.title}</Text>
                      <Text style={styles.rowDetail}>{formatFireAt(item.fireAt)}</Text>
                    </View>
                  ))
                )}
              </>
            )}

            <Button
              title="Send test reminder"
              variant="outline"
              onPress={handleTest}
              style={styles.button}
            />
          </>
        )}
      </Card>

      <Card style={styles.section}>
        <Text style={styles.title}>Backup</Text>
        <Pressable
          android_ripple={{ color: colors.primaryTint }}
          style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          onPress={() => router.push("/backup")}
          accessibilityRole="button"
        >
          <Ionicons name="cloud-upload-outline" size={22} color={colors.primary} />
          <View style={styles.linkText}>
            <Text style={styles.rowText}>Google Drive backup</Text>
            <Text style={styles.rowDetail}>
              {lastBackupAt === undefined
                ? " "
                : lastBackupAt === null
                  ? "No backup yet"
                  : `Last backup: ${formatFireAt(new Date(lastBackupAt))}`}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </Pressable>
      </Card>

      <AiScanSettings />
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, spacing, fontSize, touch }) => ({
  section: {
    marginTop: spacing.md,
  },
  title: {
    fontSize: fontSize.lg,
    fontWeight: "600",
    color: colors.text,
  },
  label: {
    marginTop: spacing.lg,
    fontSize: fontSize.sm,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  detail: {
    marginTop: spacing.xs,
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  segment: {
    marginTop: spacing.sm,
  },
  row: {
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rowText: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  rowDetail: {
    marginTop: 2,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  button: {
    marginTop: spacing.lg,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: touch,
    marginTop: spacing.sm,
  },
  linkText: {
    flex: 1,
  },
  pressed: {
    opacity: 0.8,
  },
}));
