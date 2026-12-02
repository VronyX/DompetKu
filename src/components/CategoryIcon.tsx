import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { View } from "react-native";

import { useTheme, withAlpha } from "@/theme";
import type { CategoryColor } from "@/types/category";

// Tipe nama ikon yang valid, diambil dari props komponen Ionicons itu sendiri.
export type IconName = ComponentProps<typeof Ionicons>["name"];

// Nama ikon dari database hanya berupa string biasa. Kalau ternyata tidak ada di Ionicons
// (mis. salah ketik), pakai ikon umum supaya tidak tampil tanda tanya.
export function toIconName(name: string | null | undefined): IconName {
  return name && name in Ionicons.glyphMap ? (name as IconName) : "pricetag";
}

const sizes = {
  sm: { box: 20, icon: 12 }, // di dalam chip
  md: { box: 28, icon: 16 }, // legenda donut, daftar budget
  lg: { box: 36, icon: 20 }, // daftar transaksi (UI-4b)
};

type IconSize = keyof typeof sizes;

type IconCircleProps = {
  icon: string | null | undefined;
  // Warna jadi (dari tema), mis. colors.transfer.
  color: string;
  size?: IconSize;
};

// UI2-1: lingkaran berwarna TIPIS (transparan) dengan ikon berwarna penuh di tengahnya.
// Lebih kalem daripada lingkaran warna penuh + ikon putih, tapi warnanya tetap mudah dikenali. Versi umum: dipakai untuk kategori
// (lewat CategoryIcon di bawah) dan untuk transfer/hutang di daftar transaksi.
export function IconCircle({ icon, color, size = "md" }: IconCircleProps) {
  const { box, icon: iconSize } = sizes[size];
  return (
    <View
      style={{
        width: box,
        height: box,
        borderRadius: box / 2,
        backgroundColor: withAlpha(color, 0.16),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={toIconName(icon)} size={iconSize} color={color} />
    </View>
  );
}

type CategoryIconProps = {
  icon: string | null | undefined;
  color: CategoryColor;
  size?: IconSize;
};

// Ikon kategori. Warna disimpan sebagai KUNCI ("orange"), di sini baru diubah ke hex lewat tema.
export function CategoryIcon({ icon, color, size }: CategoryIconProps) {
  const { colors } = useTheme();
  return <IconCircle icon={icon} color={colors.category[color]} size={size} />;
}
