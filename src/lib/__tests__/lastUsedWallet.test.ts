import { lastUsedWalletId } from "@/lib/lastUsedWallet";
import type { Transaction } from "@/types/transaction";

// Transaksi contoh: hanya id, dompet, dan tanggal yang penting di sini.
function tx(id: number, walletId: number, occurredAt = "2026-11-01 10:00:00"): Transaction {
  return {
    id,
    walletId,
    toWalletId: null,
    type: "expense",
    amount: 10000,
    note: null,
    categoryId: null,
    occurredAt,
    debtId: null,
    status: "confirmed",
    excludeFromReport: false,
    feeForId: null,
    billMonth: null,
    installmentMonths: 1,
    isArchived: false,
  };
}

describe("lastUsedWalletId", () => {
  it("belum ada transaksi -> null", () => {
    expect(lastUsedWalletId([], [1, 2])).toBeNull();
  });

  it("memakai id terbesar, bukan tanggal terbaru", () => {
    const transactions = [
      tx(5, 1, "2026-11-20 10:00:00"), // tanggal paling baru, tapi dicatat lebih dulu
      tx(9, 2, "2026-11-02 10:00:00"), // dicatat paling akhir (tanggalnya mundur)
    ];
    expect(lastUsedWalletId(transactions, [1, 2])).toBe(2);
  });

  it("melewati dompet yang tidak aktif", () => {
    const transactions = [tx(3, 1), tx(7, 3)]; // dompet 3 sudah diarsipkan
    expect(lastUsedWalletId(transactions, [1, 2])).toBe(1);
  });
});
