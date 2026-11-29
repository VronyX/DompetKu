import { WalletForm } from "@/components/WalletForm";
import { useWallets } from "@/context/WalletsContext";

// Halaman "Tambah Dompet": form kosong, saat disimpan -> INSERT ke database.
export default function AddWallet() {
  const { addWallet } = useWallets();
  return <WalletForm onSubmit={addWallet} />;
}
