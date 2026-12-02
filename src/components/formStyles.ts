import { makeStyles } from "@/theme";

// Style teks kecil yang dipakai bersama banyak halaman (judul bagian, hint, teks kosong).
// Input, chip, segment, tombol, dan kartu sekarang punya komponennya sendiri di
// src/components/ui/, jadi di sini tinggal sisanya.
//
// Pemakaian: const formStyles = useFormStyles();  (hook, karena warnanya ikut tema)
export const useFormStyles = makeStyles(({ colors, spacing, fontSize }) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: 48,
  },
  label: {
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    fontSize: fontSize.sm,
    fontWeight: "500",
    color: colors.textMuted,
  },
  errorText: {
    marginTop: spacing.xs,
    fontSize: fontSize.xs,
    color: colors.danger,
  },
  hint: {
    marginTop: spacing.xs,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  sectionTitle: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.text,
  },
  emptyText: {
    marginTop: spacing.sm,
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
  link: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.primary,
  },
}));
