import { insufficientBalanceError, previousOutflow } from "../balanceCheck";

const bca = { id: 1, name: "BCA", type: "bank" as const, balance: 500_000 };

describe("insufficientBalanceError", () => {
  it("saldo cukup = aman (pas juga boleh, jadi 0)", () => {
    expect(insufficientBalanceError(bca, 300_000)).toBeNull();
    expect(insufficientBalanceError(bca, 500_000)).toBeNull();
  });

  it("saldo kurang = pesan error dengan saldo tersedia", () => {
    expect(insufficientBalanceError(bca, 1_300_000)).toBe(
      "Not enough balance in BCA: Rp500.000 available.",
    );
  });

  it("kartu kredit / paylater boleh minus", () => {
    const card = { id: 2, name: "PayLater", type: "credit_card" as const, balance: -100_000 };
    expect(insufficientBalanceError(card, 5_000_000)).toBeNull();
  });

  it("saldo sudah minus: tersedia ditampilkan Rp0", () => {
    const minus = { ...bca, balance: -800_000 };
    expect(insufficientBalanceError(minus, 10_000)).toBe(
      "Not enough balance in BCA: Rp0 available.",
    );
  });

  it("refund (mode Ubah) menambah saldo yang boleh dipakai", () => {
    // Saldo 500rb sudah dipotong transaksi lama 200rb -> boleh diubah sampai 700rb.
    expect(insufficientBalanceError(bca, 700_000, 200_000)).toBeNull();
    expect(insufficientBalanceError(bca, 700_001, 200_000)).not.toBeNull();
  });
});

describe("previousOutflow", () => {
  const transfer = { walletId: 1, toWalletId: 2, type: "transfer" as const, amount: 1_000_000 };

  it("transfer: dompet asal termasuk fee, dompet tujuan minus", () => {
    expect(previousOutflow(transfer, 2_500, 1)).toBe(1_002_500);
    expect(previousOutflow(transfer, 2_500, 2)).toBe(-1_000_000);
    expect(previousOutflow(transfer, 2_500, 3)).toBe(0);
  });

  it("expense mengurangi, income menambah", () => {
    expect(previousOutflow({ walletId: 1, toWalletId: null, type: "expense", amount: 50_000 }, 0, 1)).toBe(50_000);
    expect(previousOutflow({ walletId: 1, toWalletId: null, type: "income", amount: 50_000 }, 0, 1)).toBe(-50_000);
  });
});
