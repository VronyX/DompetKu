import { Pressable, Text, View } from "react-native";

import { formStyles } from "@/components/formStyles";
import type { Wallet } from "@/types/wallet";

type WalletPickerProps = {
  wallets: Wallet[];
  value: number | null;
  onChange: (walletId: number) => void;
};

// Deretan chip dompet; yang terpilih berwarna biru. Controlled component, sama seperti DateField.
export function WalletPicker({ wallets, value, onChange }: WalletPickerProps) {
  return (
    <View style={formStyles.chipRow}>
      {wallets.map((wallet) => {
        const selected = wallet.id === value;
        return (
          <Pressable
            key={wallet.id}
            style={[formStyles.chip, selected && formStyles.chipSelected]}
            onPress={() => onChange(wallet.id)}
          >
            <Text style={[formStyles.chipText, selected && formStyles.chipTextSelected]}>
              {wallet.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
