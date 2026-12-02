import { useId } from "react";
import { StyleProp, View, ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useTheme } from "@/theme";

// Bidang bergradasi warna logo (navy -> teal -> hijau, dari token colors.brandGradient).
// React Native tidak punya `background: linear-gradient(...)` seperti CSS, jadi gradasinya
// digambar dengan SVG yang mengisi penuh View pembungkus. Ukuran & sudut bulat diatur lewat
// `style` (mis. { height: 3, borderRadius: 2 }), sama seperti View biasa.
//
// Alternatif yang tidak dipilih: paket expo-linear-gradient (paket native baru, perlu build
// ulang), padahal react-native-svg sudah terpasang untuk grafik.

type Props = {
  style?: StyleProp<ViewStyle>;
  // Arah gradasi: "horizontal" (kiri -> kanan) atau "diagonal" (kiri atas -> kanan bawah).
  direction?: "horizontal" | "diagonal";
  children?: React.ReactNode; // isi di atas gradasi, mis. ikon pada tombol
};

export function BrandGradient({ style, direction = "horizontal", children }: Props) {
  const { colors } = useTheme();
  // id unik per komponen, supaya dua gradasi di layar yang sama tidak saling bentrok.
  // useId menghasilkan mis. ":r1:"; tanda ":" dibuang karena tidak valid di url(#...).
  const id = `brand${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [start, middle, end] = colors.brandGradient;

  return (
    <View style={[{ overflow: "hidden" }, style]}>
      <Svg style={{ position: "absolute", top: 0, left: 0 }} width="100%" height="100%">
        <Defs>
          <LinearGradient
            id={id}
            x1="0"
            y1="0"
            x2="1"
            y2={direction === "diagonal" ? "1" : "0"}
          >
            <Stop offset="0" stopColor={start} />
            <Stop offset="0.55" stopColor={middle} />
            <Stop offset="1" stopColor={end} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      {children}
    </View>
  );
}
