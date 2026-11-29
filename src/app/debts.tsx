import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { formStyles } from "@/components/formStyles";
import { useDebts } from "@/context/DebtsContext";
import { formatDate, fromDbDateTime } from "@/lib/dates";
import { groupByPerson, isSettled, openDebts, totalRemaining } from "@/lib/debts";
import { formatRupiah } from "@/lib/formatRupiah";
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
  const { debts } = useDebts();

  const active = openDebts(debts);
  const settled = debts.filter((debt) => !debt.isArchived && isSettled(debt));

  return (
    <ScrollView style={formStyles.screen} contentContainerStyle={formStyles.content}>
      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [styles.actionButton, pressed && formStyles.pressed]}
          onPress={() => router.push("/add-debt")}
        >
          <Text style={styles.actionText}>+ Hutang / Piutang</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.actionButton, pressed && formStyles.pressed]}
          onPress={() => router.push("/split-bill")}
        >
          <Text style={styles.actionText}>Split Bill</Text>
        </Pressable>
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
                  <View key={group.personName.toLowerCase()} style={formStyles.card}>
                    <View style={styles.row}>
                      <Text style={styles.personName}>{group.personName}</Text>
                      <Text style={styles.personTotal}>{formatRupiah(group.total)}</Text>
                    </View>
                    {/* Satu orang bisa punya beberapa catatan (mis. dari beberapa split bill). */}
                    {group.debts.map((debt) => (
                      <DebtRow key={debt.id} debt={debt} />
                    ))}
                  </View>
                ))}
              </View>
            )}
          </View>
        );
      })}

      {settled.length > 0 && (
        <>
          <Text style={formStyles.sectionTitle}>Sudah lunas</Text>
          <View style={formStyles.card}>
            {settled.map((debt) => (
              <DebtRow key={debt.id} debt={debt} showPerson />
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

// Satu baris catatan hutang di dalam kartu. Komponen kecil di file yang sama, karena hanya
// dipakai di halaman ini.
function DebtRow({ debt, showPerson = false }: { debt: Debt; showPerson?: boolean }) {
  const settled = isSettled(debt);
  const title = [showPerson ? debt.personName : null, debt.note ?? "Tanpa catatan"]
    .filter(Boolean)
    .join(" · ");
  return (
    <Pressable
      style={({ pressed }) => [styles.debtRow, pressed && formStyles.pressed]}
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

const styles = StyleSheet.create({
  actions: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#208AEF",
  },
  actionText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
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
    color: "#111827",
  },
  sectionTotal: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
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
    color: "#111827",
  },
  personTotal: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  debtRow: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  debtText: {
    flex: 1,
  },
  debtTitle: {
    fontSize: 14,
    color: "#374151",
  },
  debtInfo: {
    marginTop: 2,
    fontSize: 12,
    color: "#6B7280",
  },
  debtAmount: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  settled: {
    color: "#059669",
  },
});
