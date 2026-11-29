import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { useFormStyles } from "@/components/formStyles";
import { Button, Card } from "@/components/ui";
import { useDebts } from "@/context/DebtsContext";
import { formatDate, fromDbDateTime } from "@/lib/dates";
import { groupByPerson, isSettled, openDebts, totalRemaining } from "@/lib/debts";
import { formatRupiah } from "@/lib/formatRupiah";
import { makeStyles } from "@/theme";
import type { Debt, DebtDirection } from "@/types/debt";

const sections: { direction: DebtDirection; title: string; empty: string }[] = [
  {
    direction: "receivable",
    title: "Piutang (orang berhutang ke saya)",
    empty: "Tidak ada piutang yang belum dibayar.",
  },
  {
    direction: "payable",
    title: "Hutang (saya berhutang)",
    empty: "Tidak ada hutang. Mantap!",
  },
];

function openDetail(debt: Debt) {
  router.push({ pathname: "/debt/[id]", params: { id: debt.id } });
}

// Halaman "Hutang & Piutang": yang belum lunas dikelompokkan per orang, yang lunas di bawah.
export default function Debts() {
  const styles = useStyles();
  const formStyles = useFormStyles();
  const { debts } = useDebts();

  const active = openDebts(debts);
  const settled = debts.filter((debt) => !debt.isArchived && isSettled(debt));

  return (
    <ScrollView style={formStyles.screen} contentContainerStyle={formStyles.content}>
      <View style={styles.actions}>
        <Button
          title="+ Hutang / Piutang"
          onPress={() => router.push("/add-debt")}
          style={styles.actionButton}
        />
        <Button
          title="Split Bill"
          onPress={() => router.push("/split-bill")}
          style={styles.actionButton}
        />
      </View>

      {sections.map((section) => {
        const groups = groupByPerson(active.filter((debt) => debt.direction === section.direction));
        return (
          <View key={section.direction}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionTotal}>
                {formatRupiah(totalRemaining(debts, section.direction))}
              </Text>
            </View>
            {groups.length === 0 ? (
              <Text style={formStyles.emptyText}>{section.empty}</Text>
            ) : (
              <View style={styles.list}>
                {groups.map((group) => (
                  <Card key={group.personName.toLowerCase()}>
                    <View style={styles.row}>
                      <Text style={styles.personName}>{group.personName}</Text>
                      <Text style={styles.personTotal}>{formatRupiah(group.total)}</Text>
                    </View>
                    {/* Satu orang bisa punya beberapa catatan (mis. dari beberapa split bill). */}
                    {group.debts.map((debt) => (
                      <DebtRow key={debt.id} debt={debt} />
                    ))}
                  </Card>
                ))}
              </View>
            )}
          </View>
        );
      })}

      {settled.length > 0 && (
        <>
          <Text style={formStyles.sectionTitle}>Sudah lunas</Text>
          <Card>
            {settled.map((debt) => (
              <DebtRow key={debt.id} debt={debt} showPerson />
            ))}
          </Card>
        </>
      )}
    </ScrollView>
  );
}

// Satu baris catatan hutang di dalam kartu. Komponen kecil di file yang sama, karena hanya
// dipakai di halaman ini.
function DebtRow({ debt, showPerson = false }: { debt: Debt; showPerson?: boolean }) {
  const styles = useStyles();
  const settled = isSettled(debt);
  const title = [showPerson ? debt.personName : null, debt.note ?? "Tanpa catatan"]
    .filter(Boolean)
    .join(" · ");
  return (
    <Pressable
      style={({ pressed }) => [styles.debtRow, pressed && styles.pressed]}
      onPress={() => openDetail(debt)}
    >
      <View style={styles.debtText}>
        <Text style={styles.debtTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.debtInfo}>
          {formatDate(fromDbDateTime(debt.startedAt))}
          {debt.paid > 0 && !settled ? ` · dibayar ${formatRupiah(debt.paid)}` : ""}
        </Text>
      </View>
      <Text style={[styles.debtAmount, settled && styles.settled]}>
        {settled ? `Lunas ${formatRupiah(debt.principal)}` : formatRupiah(debt.remaining)}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  actions: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  sectionHeader: {
    marginTop: 24,
    marginBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  sectionTotal: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  list: {
    gap: 12,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  personName: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
  },
  personTotal: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  debtRow: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  debtText: {
    flex: 1,
  },
  debtTitle: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  debtInfo: {
    marginTop: 2,
    fontSize: 12,
    color: colors.textMuted,
  },
  debtAmount: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.textSecondary,
  },
  settled: {
    color: colors.success,
  },
}));
