import { Chip, ChipRow } from "@/components/ui";
import type { Wallet } from "@/types/wallet";

type WalletPickerProps = {
  wallets: Wallet[];
  value: number | null;
  onChange: (walletId: number) => void;
};

// Deretan chip dompet; yang terpilih berwarna biru. Controlled component, sama seperti DateField.
export function WalletPicker({ wallets, value, onChange }: WalletPickerProps) {
  return (
    <ChipRow>
      {wallets.map((wallet) => (
        <Chip
          key={wallet.id}
          label={wallet.name}
          selected={wallet.id === value}
          onPress={() => onChange(wallet.id)}
        />
      ))}
    </ChipRow>
  );
}
