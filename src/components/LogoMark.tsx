import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

// Logo Dompetku (dompet + panah naik), digambar dengan react-native-svg.
// Isinya salinan dari assets/logo/logo.svg: tag-nya sama, hanya ditulis sebagai komponen
// (<path> -> <Path>, stop-color -> stopColor). Mirip menempel <svg> langsung di JSX React web.
//
// Kenapa bukan <Image source={icon.png}>? PNG ikon punya latar putih (jadi kotak putih di mode
// gelap) dan bisa buram kalau diperbesar. SVG selalu tajam di ukuran berapa pun.
//
// Warnanya sengaja TIDAK diambil dari tema: logo adalah identitas, jadi sama di mode terang & gelap.

// Perbandingan lebar : tinggi dari viewBox logo (300 x 280).
const ASPECT = 300 / 280;

type Props = {
  size?: number; // tinggi logo dalam dp; lebar dihitung dari ASPECT
};

export function LogoMark({ size = 28 }: Props) {
  return (
    <Svg width={size * ASPECT} height={size} viewBox="0 0 300 280" accessible={false}>
      <Defs>
        <LinearGradient id="logoBody" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#1D4E9E" />
          <Stop offset="0.55" stopColor="#1497B0" />
          <Stop offset="1" stopColor="#17B3A3" />
        </LinearGradient>
        <LinearGradient id="logoFlap" x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0" stopColor="#1A5FA8" />
          <Stop offset="0.6" stopColor="#1AA6A0" />
          <Stop offset="1" stopColor="#3CC46A" />
        </LinearGradient>
        <LinearGradient id="logoArrow" x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0" stopColor="#14A3A8" />
          <Stop offset="1" stopColor="#46C95A" />
        </LinearGradient>
        <ClipPath id="logoBodyClip">
          <Rect x="18" y="78" width="240" height="180" rx="20" />
        </ClipPath>
        <ClipPath id="logoArrowClip">
          <Rect x="18" y="0" width="282" height="280" />
        </ClipPath>
      </Defs>

      {/* Tutup dompet */}
      <Path d="M30 66 L186 16 Q205 11 205 30 L205 66 Z" fill="url(#logoFlap)" />
      <Path d="M30 66 L205 46 L205 66 Z" fill="#1B4F96" opacity={0.55} />

      {/* Badan dompet */}
      <Rect x="18" y="78" width="240" height="180" rx="20" fill="url(#logoBody)" />
      <G clipPath="url(#logoBodyClip)">
        <Path d="M18 78 L82 140 L18 200 Z" fill="#183C86" />
        <Path
          d="M0 250 L98 150 L134 186 L258 64 L258 108 L134 228 L98 194 L20 272 Z"
          fill="#1C63B0"
          opacity={0.7}
        />
        <Path d="M10 262 L98 182 L180 262 Z" fill="#132B6E" />
      </G>

      {/* Kancing */}
      <Rect x="186" y="130" width="92" height="70" rx="22" fill="#FFFFFF" />
      <Rect x="198" y="140" width="76" height="50" rx="16" fill="#163C88" />
      <Circle cx="224" cy="165" r="11" fill="#FFFFFF" />

      {/* Panah naik: garis putih tebal di belakang, garis gradasi di depan, lalu kepala panah */}
      <G fill="none" strokeLinejoin="miter" strokeLinecap="butt" clipPath="url(#logoArrowClip)">
        <Path d="M0 214 L98 118 L134 154 L250 46" stroke="#FFFFFF" strokeWidth={32} />
        <Path d="M0 214 L98 118 L134 154 L250 46" stroke="url(#logoArrow)" strokeWidth={18} />
      </G>
      <Path
        d="M232 34 L284 20 L268 72 Z"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth={12}
        strokeLinejoin="round"
      />
      <Path d="M232 34 L284 20 L268 72 Z" fill="#46C95A" />
    </Svg>
  );
}
