import { requireOptionalNativeModule } from "expo";

// Satu baris teks dari ML Kit (lihat ReceiptOcrModule.kt).
export type NativeOcrLine = {
  text: string;
  corners: number[] | null; // [x0, y0, x1, y1, x2, y2, x3, y3]: kiri-atas, kanan-atas, kanan-bawah, kiri-bawah
  left: number;
  top: number;
  width: number;
  height: number;
};

type ReceiptOcrModule = {
  recognizeAsync(uri: string): Promise<NativeOcrLine[]>;
};

// "Optional": null kalau modul native tidak ada (mis. di Expo Go atau build lama yang belum
// dibuild ulang), jadi aplikasi tidak crash. Halaman yang memakainya menampilkan pesan saja.
export const ReceiptOcr = requireOptionalNativeModule<ReceiptOcrModule>("ReceiptOcr");
