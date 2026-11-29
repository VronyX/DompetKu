import { router } from "expo-router";
import { useRef, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { DateField } from "@/components/DateField";
import { formStyles } from "@/components/formStyles";
import { WalletPicker } from "@/components/WalletPicker";
import { useCategories } from "@/context/CategoriesContext";
import { useTransactions } from "@/context/TransactionsContext";
import { useWallets } from "@/context/WalletsContext";
import { toDbDateTime } from "@/lib/dates";
import { formatRupiah } from "@/lib/formatRupiah";
import { formatRupiahInput, parseRupiahInput } from "@/lib/rupiahInput";
import { computeMyShare, splitEvenly } from "@/lib/splitBill";

// Satu baris orang di form. `key` = id sementara untuk React (bukan id database):
// dibutuhkan supaya saat baris di tengah dihapus, React tahu baris MANA yang hilang.
// Index array tidak cocok sebagai key di sini, karena index bergeser saat ada yang dihapus.
type PersonRow = {
  key: number;
  name: string;
  amount: number | null;
};

const MAX_NAME_LENGTH = 30;
const MAX_NOTE_LENGTH = 60;

// Halaman "Split Bill": saya bayar seluruh tagihan, lalu bagian orang lain jadi piutang.
export default function SplitBill() {
  const { wallets } = useWallets();
  const { suggestCategory } = useCategories();
  const { addSplitBill } = useTransactions();
  const activeWallets = wallets.filter((wallet) => !wallet.isArchived);

  // useRef = "kotak" yang nilainya bertahan antar render, TAPI mengubahnya tidak memicu render
  // ulang (beda dengan useState). Cocok untuk penghitung id sementara.
  const nextKey = useRef(2);

  const [total, setTotal] = useState<number | null>(null);
  const [walletId, setWalletId] = useState<number | null>(
    activeWallets.length === 1 ? activeWallets[0].id : null,
  );
  const [note, setNote] = useState("");
  const [occurredAt, setOccurredAt] = useState(new Date());
  const [people, setPeople] = useState<PersonRow[]>([{ key: 1, name: "", amount: null }]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Dihitung dari state setiap render (bukan state terpisah), jadi selalu cocok dengan isian.
  const othersTotal = people.reduce((sum, person) => sum + (person.amount ?? 0), 0);
  const myShare = computeMyShare(total ?? 0, people.map((person) => person.amount ?? 0));

  // Mengubah satu baris: buat array BARU dengan baris itu diganti (state React tidak boleh
  // diubah langsung, sama seperti di React web).
  function updatePerson(key: number, changes: Partial<PersonRow>) {
    setPeople((prev) =>
      prev.map((person) => (person.key === key ? { ...person, ...changes } : person)),
    );
    setError(null);
  }

  function addPerson() {
    // Ambil key di luar fungsi updater: updater bisa dipanggil React lebih dari sekali
    // (Strict Mode), dan penghitungnya tidak boleh naik dua kali.
    const key = nextKey.current++;
    setPeople((prev) => [...prev, { key, name: "", amount: null }]);
  }

  function removePerson(key: number) {
    setPeople((prev) => prev.filter((person) => person.key !== key));
  }

  // Bagi rata ke semua orang + saya. Sisa pembulatan masuk ke bagian saya.
  function divideEvenly() {
    if (total === null || total <= 0) {
      setError("Isi total tagihan dulu.");
      return;
    }
    const shares = splitEvenly(total, people.length + 1); // +1 = saya
    // shares[0] = bagian saya (dihitung otomatis), shares[1..] = orang-orang.
    setPeople((prev) => prev.map((person, index) => ({ ...person, amount: shares[index + 1] })));
    setError(null);
  }

  function validate(): string | null {
    if (total === null || total <= 0) return "Total tagihan wajib diisi.";
    if (walletId === null) return "Pilih dompet yang dipakai membayar.";
    if (people.length === 0) return "Tambahkan minimal satu orang.";
    if (people.some((person) => person.name.trim() === "")) return "Nama setiap orang wajib diisi.";
    if (people.some((person) => person.amount === null || person.amount <= 0)) {
      return "Bagian setiap orang wajib diisi dan lebih dari 0.";
    }
    if (myShare < 0) return "Bagian orang lain melebihi total tagihan.";
    return null;
  }

  async function handleSave() {
    const message = validate();
    setError(message);
    if (message !== null || total === null || walletId === null) return;

    setIsSaving(true);
    try {
      const trimmedNote = note.trim() === "" ? null : note.trim();
      await addSplitBill({
        walletId,
        note: trimmedNote,
        // Kategori bagian saya ditebak dari catatan (sama seperti form transaksi).
        // Kalau salah, bisa diubah lewat halaman Ubah Transaksi.
        categoryId: await suggestCategory(trimmedNote, "expense"),
        occurredAt: toDbDateTime(occurredAt),
        myShare,
        people: people.map((person) => ({ name: person.name.trim(), amount: person.amount ?? 0 })),
      });
      router.back();
    } catch (err) {
      console.error(err);
      Alert.alert("Gagal menyimpan", "Split bill tidak bisa disimpan. Coba lagi.");
      setIsSaving(false);
    }
  }

  return (
    <ScrollView
      style={formStyles.screen}
      contentContainerStyle={formStyles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={formStyles.hint}>
        Kamu membayar seluruh tagihan. Bagianmu dicatat sebagai pengeluaran, bagian orang lain
        dicatat sebagai piutang.
      </Text>

      {/* --- Total --- */}
      <Text style={formStyles.label}>Total tagihan</Text>
      <View style={formStyles.amountRow}>
        <Text style={formStyles.prefix}>Rp</Text>
        <TextInput
          style={formStyles.amountInput}
          value={formatRupiahInput(total)}
          onChangeText={(text) => {
            setTotal(parseRupiahInput(text));
            setError(null);
          }}
          placeholder="0"
          placeholderTextColor="#9CA3AF"
          keyboardType="number-pad"
          autoFocus
        />
      </View>

      {/* --- Catatan --- */}
      <Text style={formStyles.label}>Catatan</Text>
      <TextInput
        style={formStyles.input}
        value={note}
        onChangeText={setNote}
        placeholder="Contoh: makan malam di Solaria"
        placeholderTextColor="#9CA3AF"
        maxLength={MAX_NOTE_LENGTH}
      />

      {/* --- Dompet --- */}
      <Text style={formStyles.label}>Dibayar pakai</Text>
      <WalletPicker
        wallets={activeWallets}
        value={walletId}
        onChange={(id) => {
          setWalletId(id);
          setError(null);
        }}
      />

      {/* --- Tanggal --- */}
      <Text style={formStyles.label}>Tanggal</Text>
      <DateField value={occurredAt} onChange={setOccurredAt} />

      {/* --- Orang-orang --- */}
      <View style={styles.peopleHeader}>
        <Text style={formStyles.label}>Bagian orang lain</Text>
        <Pressable onPress={divideEvenly} hitSlop={8}>
          <Text style={styles.link}>Bagi rata</Text>
        </Pressable>
      </View>
      <View style={styles.peopleList}>
        {people.map((person) => (
          <View key={person.key} style={styles.personRow}>
            <TextInput
              style={[formStyles.input, styles.nameInput]}
              value={person.name}
              onChangeText={(text) => updatePerson(person.key, { name: text })}
              placeholder="Nama"
              placeholderTextColor="#9CA3AF"
              maxLength={MAX_NAME_LENGTH}
            />
            <TextInput
              style={[formStyles.input, styles.amountInput]}
              value={formatRupiahInput(person.amount)}
              onChangeText={(text) => updatePerson(person.key, { amount: parseRupiahInput(text) })}
              placeholder="Rp 0"
              placeholderTextColor="#9CA3AF"
              keyboardType="number-pad"
            />
            <Pressable onPress={() => removePerson(person.key)} hitSlop={8}>
              <Text style={styles.remove}>✕</Text>
            </Pressable>
          </View>
        ))}
      </View>
      <Pressable onPress={addPerson} style={styles.addPerson} hitSlop={8}>
        <Text style={styles.link}>+ Tambah orang</Text>
      </Pressable>

      {/* --- Ringkasan --- */}
      <View style={[formStyles.card, styles.summary]}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Total</Text>
          <Text style={styles.summaryValue}>{formatRupiah(total ?? 0)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Bagian orang lain (piutang)</Text>
          <Text style={styles.summaryValue}>{formatRupiah(othersTotal)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.myShareLabel}>Bagian saya (pengeluaran)</Text>
          <Text style={[styles.myShareValue, myShare < 0 && styles.negative]}>
            {formatRupiah(myShare)}
          </Text>
        </View>
      </View>

      {error !== null && <Text style={formStyles.errorText}>{error}</Text>}

      <Pressable
        style={({ pressed }) => [formStyles.button, (pressed || isSaving) && formStyles.buttonPressed]}
        onPress={handleSave}
        disabled={isSaving}
      >
        <Text style={formStyles.buttonText}>{isSaving ? "Menyimpan..." : "Simpan"}</Text>
      </Pressable>
      <Pressable style={formStyles.cancelButton} onPress={() => router.back()}>
        <Text style={formStyles.cancelText}>Batal</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  peopleHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  link: {
    marginBottom: 6,
    fontSize: 15,
    fontWeight: "600",
    color: "#208AEF",
  },
  peopleList: {
    gap: 8,
  },
  personRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  nameInput: {
    flex: 3,
  },
  amountInput: {
    flex: 2,
  },
  remove: {
    paddingHorizontal: 4,
    fontSize: 18,
    color: "#9CA3AF",
  },
  addPerson: {
    marginTop: 12,
    alignSelf: "flex-start",
  },
  summary: {
    marginTop: 20,
    gap: 6,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  summaryLabel: {
    flex: 1,
    fontSize: 14,
    color: "#6B7280",
  },
  summaryValue: {
    fontSize: 14,
    color: "#374151",
  },
  myShareLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  myShareValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  negative: {
    color: "#DC2626",
  },
});
