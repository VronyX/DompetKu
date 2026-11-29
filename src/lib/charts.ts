// Hitungan untuk grafik Dashboard (UI-3). Fungsi murni: tidak menggambar apa pun, hanya
// menghitung angka (persen, panjang busur, tinggi batang), jadi bisa diuji dengan Jest.
// Komponen di src/components/charts/ tinggal memakai hasilnya untuk menggambar SVG.

export type CategoryInput = {
  categoryId: number | null;
  name: string | null;
  total: number;
};

export type DonutSlice = {
  key: string; // untuk key React
  label: string;
  total: number;
  percent: number; // 0–100, dibulatkan
  isOther: boolean; // true = gabungan kategori kecil ("Others")
};

// Ambil `max` kategori terbesar; sisanya digabung jadi satu irisan "Others".
// Kenapa dibatasi? Lebih dari ~5 warna di satu donut sulit dibedakan (apalagi untuk buta warna),
// dan irisan kecil-kecil tidak terbaca. Input diharapkan sudah urut terbesar dulu (dari SQL).
export function topCategories(totals: CategoryInput[], max = 5): DonutSlice[] {
  const sum = totals.reduce((acc, item) => acc + item.total, 0);
  if (sum <= 0) return [];
  const percent = (value: number) => Math.round((value * 100) / sum);

  // Kalau hanya lebih SATU kategori, tampilkan saja (tidak ada gunanya "Others" berisi 1 kategori).
  const shown = totals.length <= max + 1 ? totals : totals.slice(0, max);
  const slices: DonutSlice[] = shown.map((item) => ({
    key: item.categoryId === null ? "none" : item.categoryId.toString(),
    label: item.name ?? "Uncategorized",
    total: item.total,
    percent: percent(item.total),
    isOther: false,
  }));

  const rest = totals.slice(shown.length);
  if (rest.length > 0) {
    const restTotal = rest.reduce((acc, item) => acc + item.total, 0);
    slices.push({
      key: "others",
      label: "Others",
      total: restTotal,
      percent: percent(restTotal),
      isOther: true,
    });
  }
  return slices;
}

export type DonutSegment = {
  length: number; // panjang garis yang digambar (bagian "dash")
  offset: number; // mulai dari mana di keliling lingkaran
};

// Donut digambar sebagai lingkaran bergaris tebal (stroke). Setiap irisan = lingkaran yang
// garisnya hanya digambar sebagian, diatur lewat strokeDasharray ("gambar X, kosong sisanya")
// dan strokeDashoffset (geser titik mulainya). Lebih sederhana daripada menghitung path busur.
//
// `gap` = celah kecil antar irisan, supaya batas tiap warna jelas.
// Irisan yang lebih kecil dari celahnya digambar 0 (tidak tampak), tapi tetap ada di legenda.
export function donutSegments(values: number[], circumference: number, gap = 0): DonutSegment[] {
  const sum = values.reduce((acc, value) => acc + value, 0);
  if (sum <= 0) return [];
  // Satu irisan saja = lingkaran penuh, tanpa celah.
  const usedGap = values.filter((value) => value > 0).length > 1 ? gap : 0;

  let start = 0;
  return values.map((value) => {
    const full = (value / sum) * circumference;
    const segment = { length: Math.max(full - usedGap, 0), offset: start };
    start += full;
    return segment;
  });
}

// Tinggi batang (px) untuk nilai `value`, kalau nilai terbesar `max` setinggi `height`.
// Nilai > 0 minimal setinggi `minHeight`, supaya angka kecil tetap kelihatan ada.
export function barHeight(value: number, max: number, height: number, minHeight = 2): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max((value / max) * height, minHeight);
}

// Angka singkat untuk label sumbu grafik: 1_500_000 -> "1.5M", 250_000 -> "250K".
// Hanya untuk label grafik (bukan nominal transaksi), jadi pembulatannya boleh kasar.
export function formatCompact(value: number): string {
  const format = (n: number, suffix: string) =>
    `${Number.isInteger(n) ? n : n.toFixed(1).replace(/\.0$/, "")}${suffix}`;
  if (value >= 1_000_000_000) return format(Math.round(value / 100_000_000) / 10, "B");
  if (value >= 1_000_000) return format(Math.round(value / 100_000) / 10, "M");
  if (value >= 1_000) return format(Math.round(value / 1_000), "K");
  return value.toString();
}
