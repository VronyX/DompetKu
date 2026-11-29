// Kalkulator average down saham (BEI).
// Semua fungsi di sini "murni": hanya menghitung dari input, tanpa database/state,
// sehingga mudah dites dengan Jest.
//
// Catatan pembulatan:
// - Harga rata-rata (avgPrice) boleh desimal, karena hanya hasil hitungan (tidak disimpan).
// - Nilai uang (totalCost, cost) dibulatkan ke rupiah utuh (integer).

export const SHARES_PER_LOT = 100;

// Posisi saham yang sedang dipegang.
export type Position = {
  lots: number;
  avgPrice: number; // harga rata-rata per lembar, tanpa fee
};

// Fee broker dalam persen (0.15 berarti 0,15%).
export type FeeSettings = {
  buyFeePercent: number;
  sellFeePercent: number;
};

// Fee default Ajaib (beli 0,15%, jual 0,25% sudah termasuk pajak 0,1%).
// Bisa diubah kalau fee di aplikasimu berbeda.
export const AJAIB_FEES: FeeSettings = {
  buyFeePercent: 0.15,
  sellFeePercent: 0.25,
};

// Satu langkah pembelian dalam rencana.
export type BuyStep = {
  price: number;
  lots: number;
};

// Hasil setelah satu langkah pembelian.
export type PlanStep = BuyStep & {
  cost: number; // uang untuk langkah ini (rupiah, tanpa fee)
  totalLots: number;
  avgPrice: number;
  totalCost: number; // total modal semua lot (rupiah, tanpa fee)
};

export type BreakEven = {
  exactPrice: number; // harga BEP hasil hitungan (bisa desimal)
  orderPrice: number; // dibulatkan ke atas sesuai fraksi harga BEI
};

function assertPositive(value: number, name: string): void {
  if (!(value > 0)) {
    throw new Error(`${name} must be greater than 0`);
  }
}

function assertWholeLots(lots: number, name: string): void {
  if (!Number.isInteger(lots) || lots < 0) {
    throw new Error(`${name} must be a whole number >= 0`);
  }
}

// Total modal sebuah posisi (tanpa fee), belum dibulatkan.
function rawCost(lots: number, price: number): number {
  return lots * SHARES_PER_LOT * price;
}

// Kalau beli `lots` lot di harga `price`, bagaimana posisinya sesudah itu?
export function simulateBuy(
  position: Position,
  price: number,
  lots: number,
): Position & { totalCost: number } {
  assertWholeLots(position.lots, "position.lots");
  assertWholeLots(lots, "lots");
  assertPositive(price, "price");

  const totalLots = position.lots + lots;
  if (totalLots === 0) {
    return { lots: 0, avgPrice: 0, totalCost: 0 };
  }

  const total =
    rawCost(position.lots, position.avgPrice) + rawCost(lots, price);
  return {
    lots: totalLots,
    avgPrice: total / (totalLots * SHARES_PER_LOT),
    totalCost: Math.round(total),
  };
}

// Berapa lot minimal yang harus dibeli di harga `price`
// supaya harga rata-rata turun ke `targetAvg` (atau lebih rendah)?
// - 0    → average sekarang sudah <= target
// - null → mustahil, karena harga beli tidak lebih rendah dari target
export function lotsNeededForTarget(
  position: Position,
  price: number,
  targetAvg: number,
): number | null {
  assertWholeLots(position.lots, "position.lots");
  assertPositive(price, "price");
  assertPositive(targetAvg, "targetAvg");

  if (position.lots === 0 || position.avgPrice <= targetAvg) {
    return 0;
  }
  if (price >= targetAvg) {
    return null;
  }

  // Dari rumus: (modalLama + x*100*price) / (lembarLama + x*100) <= target
  // → x >= lembarLama * (avgLama - target) / (100 * (target - price))
  const oldShares = position.lots * SHARES_PER_LOT;
  const lots =
    (oldShares * (position.avgPrice - targetAvg)) /
    (SHARES_PER_LOT * (targetAvg - price));

  // Dikurangi angka sangat kecil supaya error desimal komputer
  // (misal 2.0000000001) tidak membuat hasilnya naik jadi 3.
  return Math.ceil(lots - 1e-9);
}

// Rencana beli bertahap: hitung posisi setelah setiap langkah.
export function buildBuyPlan(position: Position, steps: BuyStep[]): PlanStep[] {
  const plan: PlanStep[] = [];
  let current: Position = position;

  for (const step of steps) {
    const next = simulateBuy(current, step.price, step.lots);
    plan.push({
      price: step.price,
      lots: step.lots,
      cost: Math.round(rawCost(step.lots, step.price)),
      totalLots: next.lots,
      avgPrice: next.avgPrice,
      totalCost: next.totalCost,
    });
    current = next;
  }

  return plan;
}

// Fraksi harga (tick size) BEI: harga order harus kelipatan angka ini.
export function getTickSize(price: number): number {
  if (price < 200) return 1;
  if (price < 500) return 2;
  if (price < 2000) return 5;
  if (price < 5000) return 10;
  return 25;
}

// Bulatkan harga ke atas ke fraksi harga terdekat.
// Contoh: 1.502 → 1.505 (fraksi 5), 2.001 → 2.010 (fraksi 10).
export function roundUpToTick(price: number): number {
  const tick = getTickSize(price);
  return Math.ceil(price / tick - 1e-9) * tick;
}

// Harga jual minimal supaya tidak rugi setelah fee beli + fee jual.
// Uang keluar saat beli = modal × (1 + feeBeli)
// Uang masuk saat jual  = hargaJual × lembar × (1 − feeJual)
// BEP: kedua angka itu sama.
export function breakEvenPrice(
  position: Position,
  fees: FeeSettings,
): BreakEven {
  assertPositive(position.avgPrice, "position.avgPrice");

  const buyFee = fees.buyFeePercent / 100;
  const sellFee = fees.sellFeePercent / 100;
  const exactPrice = (position.avgPrice * (1 + buyFee)) / (1 - sellFee);

  return { exactPrice, orderPrice: roundUpToTick(exactPrice) };
}

// Harga rata-rata untuk ditampilkan: "1.234,5" (maks 1 angka desimal, koma desimal ala Indonesia).
export function formatAvgPrice(price: number): string {
  const rounded = Math.round(price * 10) / 10;
  const [whole, decimal] = rounded.toString().split(".");
  const withDots = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return decimal ? `${withDots},${decimal}` : withDots;
}
