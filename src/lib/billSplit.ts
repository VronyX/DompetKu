// Hitungan split bill PER ITEM (dari aplikasi SplitYuk). Fungsi murni: tanpa database/React.
// Beda dengan `splitBill.ts` (bagi total saja): di sini tiap item dibagi ke orang yang memakannya,
// lalu diskon, service, dan pajak ikut dibagi sebanding.
// Hasil akhir per orang = INTEGER rupiah, dan jumlahnya selalu sama persis dengan total tagihan.

import { formatRupiah } from "./formatRupiah";

export type BillItem = {
  id: number;
  name: string;
  qty: number;
  price: number; // harga per satuan, rupiah
};

// Biaya tambahan tagihan. Urutan hitung mengikuti struk restoran Indonesia pada umumnya:
// subtotal - diskon -> + service (persen) -> + pajak (persen). Pajak (PB1/PPN) boleh dihitung
// dari subtotal + service (`taxOnService`).
export type BillCharges = {
  taxPercent: number;
  servicePercent: number;
  taxOnService: boolean;
  discount: number; // diskon untuk seluruh tagihan, rupiah
};

export const NO_CHARGES: BillCharges = {
  taxPercent: 0,
  servicePercent: 0,
  taxOnService: true,
  discount: 0,
};

export type ChargeBreakdown = {
  subtotal: number;
  discount: number;
  service: number;
  tax: number;
  total: number;
};

// Pembagian item: itemId -> (nama orang -> jumlah porsi).
// Contoh: "Es Teh x3", Andi 1 porsi & Budi 2 porsi -> Andi bayar 1/3, Budi 2/3.
// Satu item dengan 2 orang yang masing-masing 1 porsi = patungan rata.
export type Portions = Record<number, Record<string, number>>;

export type PersonLine = {
  itemName: string;
  portions: number;
  totalPortions: number;
  sharedWith: number; // jumlah orang di item ini
  amount: number; // belum dibulatkan
};

export type PersonShare = {
  name: string;
  lines: PersonLine[];
  breakdown: ChargeBreakdown;
  total: number; // sudah dibulatkan ke rupiah
};

export type SplitSummary = {
  people: PersonShare[];
  bill: ChargeBreakdown;
  unassigned: BillItem[]; // item yang belum dipilih siapa pun
};

export function itemTotal(item: BillItem): number {
  return item.qty * item.price;
}

// Rincian biaya untuk `subtotal` tertentu. `billSubtotal` = subtotal seluruh tagihan,
// dipakai untuk membagi diskon secara proporsional.
export function computeCharges(
  subtotal: number,
  billSubtotal: number,
  charges: BillCharges,
): ChargeBreakdown {
  const billDiscount = Math.min(Math.max(charges.discount, 0), billSubtotal);
  const discount = billSubtotal <= 0 ? 0 : (billDiscount * subtotal) / billSubtotal;
  const base = subtotal - discount;
  const service = (base * charges.servicePercent) / 100;
  const tax = ((base + (charges.taxOnService ? service : 0)) * charges.taxPercent) / 100;
  return { subtotal, discount, service, tax, total: base + service + tax };
}

export function computeSplit(
  items: BillItem[],
  people: string[],
  portions: Portions,
  charges: BillCharges,
): SplitSummary {
  const billSubtotal = items.reduce((sum, item) => sum + itemTotal(item), 0);
  const lines = new Map<string, PersonLine[]>(people.map((name) => [name, []]));
  const unassigned: BillItem[] = [];

  for (const item of items) {
    const active = Object.entries(portions[item.id] ?? {}).filter(
      ([name, count]) => count > 0 && lines.has(name),
    );
    const totalPortions = active.reduce((sum, [, count]) => sum + count, 0);
    if (totalPortions === 0) {
      unassigned.push(item);
      continue;
    }
    for (const [name, count] of active) {
      lines.get(name)!.push({
        itemName: item.qty > 1 ? `${item.name} x${item.qty}` : item.name,
        portions: count,
        totalPortions,
        sharedWith: active.length,
        amount: (itemTotal(item) * count) / totalPortions,
      });
    }
  }

  const breakdowns = people.map((name) =>
    computeCharges(
      lines.get(name)!.reduce((sum, line) => sum + line.amount, 0),
      billSubtotal,
      charges,
    ),
  );
  const rounded = roundPreservingTotal(breakdowns.map((b) => b.total));

  return {
    people: people.map((name, i) => ({
      name,
      lines: lines.get(name)!,
      breakdown: breakdowns[i],
      total: rounded[i],
    })),
    bill: computeCharges(billSubtotal, billSubtotal, charges),
    unassigned,
  };
}

// Pembulatan "sisa terbesar": tiap angka dibulatkan ke bawah, lalu sisa rupiahnya diberikan
// ke yang pecahannya paling besar. Jadi jumlah semua orang = total tagihan (tidak selisih Rp1).
export function roundPreservingTotal(values: number[]): number[] {
  const target = Math.round(values.reduce((sum, v) => sum + v, 0));
  const floors = values.map((v) => Math.floor(v));
  let rest = target - floors.reduce((sum, v) => sum + v, 0);
  const order = values
    .map((_, i) => i)
    .sort((a, b) => values[b] - floors[b] - (values[a] - floors[a]));
  for (const i of order) {
    if (rest <= 0) break;
    floors[i]++;
    rest--;
  }
  return floors;
}

// ---------------------------------------------------------------------------
// Helper untuk layar "Who had what?". Semuanya mengembalikan objek BARU (tidak mengubah
// yang lama), karena state React tidak boleh diubah langsung.
// ---------------------------------------------------------------------------

export function isAssigned(portions: Portions, itemId: number): boolean {
  return Object.values(portions[itemId] ?? {}).some((count) => count > 0);
}

// Ketuk nama di sebuah item: belum dipilih -> 1 porsi, sudah dipilih -> dihapus.
export function togglePerson(portions: Portions, itemId: number, name: string): Portions {
  const current = { ...(portions[itemId] ?? {}) };
  if ((current[name] ?? 0) > 0) delete current[name];
  else current[name] = 1;
  return { ...portions, [itemId]: current };
}

// Tombol "All": semua orang dipilih (porsi yang sudah diatur tetap), atau dikosongkan
// kalau semuanya sudah terpilih.
export function toggleEveryone(portions: Portions, itemId: number, people: string[]): Portions {
  const current = portions[itemId] ?? {};
  if (people.every((name) => (current[name] ?? 0) > 0)) return { ...portions, [itemId]: {} };
  const next: Record<string, number> = {};
  for (const name of people) next[name] = (current[name] ?? 0) > 0 ? current[name] : 1;
  return { ...portions, [itemId]: next };
}

// Item yang belum dipilih siapa pun dibagi rata ke semua orang.
export function splitUnassignedEvenly(portions: Portions, items: BillItem[], people: string[]): Portions {
  const next = { ...portions };
  for (const item of items) {
    if (!isAssigned(portions, item.id)) {
      next[item.id] = Object.fromEntries(people.map((name) => [name, 1]));
    }
  }
  return next;
}

// Nama orang ganti/dihapus di halaman People -> buang porsi milik nama yang sudah tidak ada.
export function keepPeople(portions: Portions, people: string[]): Portions {
  const next: Portions = {};
  for (const [itemId, map] of Object.entries(portions)) {
    next[Number(itemId)] = Object.fromEntries(Object.entries(map).filter(([name]) => people.includes(name)));
  }
  return next;
}

// "7,5" / "7.5" / "" -> angka persen. null = tidak valid.
export function parsePercentInput(text: string): number | null {
  const trimmed = text.trim().replace(",", ".");
  if (trimmed === "") return 0;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value <= 100 ? value : null;
}

// Angka persen -> teks untuk input ("7.5", "10").
export function formatPercentInput(value: number): string {
  return value === 0 ? "" : String(Math.round(value * 100) / 100);
}

// Masalah pada nama yang mau ditambahkan (kosong / dobel, tidak peduli huruf besar-kecil).
export function nameProblem(name: string, existing: string[]): string | null {
  const trimmed = name.trim();
  if (trimmed === "") return "Enter a name.";
  if (existing.some((other) => other.toLowerCase() === trimmed.toLowerCase())) {
    return `${trimmed} is already in the list.`;
  }
  return null;
}

// Hasil akhir -> bentuk yang disimpan oleh addSplitBill: orang pertama (index 0) = saya.
// Orang lain dengan bagian 0 tidak dicatat sebagai piutang.
export function toSplitBillShares(summary: SplitSummary): {
  myShare: number;
  people: { name: string; amount: number }[];
} {
  const [me, ...others] = summary.people;
  return {
    myShare: me?.total ?? 0,
    people: others
      .filter((person) => person.total > 0)
      .map((person) => ({ name: person.name, amount: person.total })),
  };
}

// Keterangan pendek untuk satu baris, mis. "split 2 ways" atau "1 of 3 portions".
export function lineNote(line: PersonLine): string {
  if (line.sharedWith <= 1) return line.totalPortions > 1 ? `${line.portions} portions` : "";
  if (line.portions * line.sharedWith === line.totalPortions) return `split ${line.sharedWith} ways`;
  return `${line.portions} of ${line.totalPortions} portions`;
}

// Teks ringkasan untuk ditempel ke chat (WhatsApp, dll). *teks* = huruf tebal di WhatsApp.
export function summaryText(summary: SplitSummary, title?: string): string {
  const out: string[] = [`*${title?.trim() || "Split Bill"}*`];
  out.push(`Total: ${formatRupiah(Math.round(summary.bill.total))}`, "");
  for (const person of summary.people) {
    out.push(`*${person.name}: ${formatRupiah(person.total)}*`);
    for (const line of person.lines) {
      const note = lineNote(line);
      out.push(`• ${line.itemName}${note ? ` (${note})` : ""} ${formatRupiah(Math.round(line.amount))}`);
    }
    const { discount, service, tax } = person.breakdown;
    const extra = [
      discount > 0 ? `discount -${formatRupiah(Math.round(discount))}` : null,
      service > 0 ? `service ${formatRupiah(Math.round(service))}` : null,
      tax > 0 ? `tax ${formatRupiah(Math.round(tax))}` : null,
    ].filter((part) => part !== null);
    if (extra.length > 0) out.push(`  ${extra.join(", ")}`);
    out.push("");
  }
  return out.join("\n").trimEnd();
}
