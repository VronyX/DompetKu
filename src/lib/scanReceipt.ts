// Tahap 13C/13D: foto struk -> daftar item.
//   1. ambil foto (kamera / galeri) + crop oleh pengguna  (expo-image-picker)
//   2. perkecil foto                                       (expo-image-manipulator)
//   3a. UTAMA (kalau ada API key): AI Groq membaca foto    (aiReceipt.ts)
//   3b. CADANGAN: baca teks di HP dengan ML Kit + parser   (modul ReceiptOcr + receiptParser.ts)
//       dipakai kalau belum ada API key, atau AI gagal (offline, kuota habis, model berubah).
// File ini memanggil modul native & internet, jadi tidak dites di Jest; logikanya ada di
// aiReceipt.ts dan receiptParser.ts (keduanya dites).

import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

import { AiReceiptError, readReceiptWithAi } from "./aiReceipt";
import type { AiConfig } from "./aiSettings";
import { groupLinesIntoRows, parseReceiptRows, toOcrLine, type ReceiptParseResult } from "./receiptParser";
import { ReceiptOcr } from "../../modules/receipt-ocr";

export type ScanSource = "camera" | "gallery";

// Siapa yang membaca struk: AI (Groq) atau ML Kit di HP.
export type ScanReader = "ai" | "device";

export type ScanOutcome =
  | { kind: "ok"; result: ReceiptParseResult; reader: ScanReader; notice: string | null }
  | { kind: "canceled" }
  | { kind: "error"; message: string };

// Foto untuk ML Kit: maks 2000 x 4000 px (foto kamera 50–200 MP bisa membuat memori penuh).
const DEVICE_MAX = { maxWidth: 2000, maxHeight: 4000 };
// Foto untuk AI: sedikit lebih kecil supaya cepat terkirim; masih sangat terbaca.
const AI_MAX = { maxWidth: 1600, maxHeight: 3200 };

export async function scanReceipt(source: ScanSource, ai: AiConfig | null): Promise<ScanOutcome> {
  let photoUri: string;
  try {
    if (source === "camera") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        return { kind: "error", message: "Allow camera access in the phone settings to scan receipts." };
      }
    }
    // allowsEditing: setelah memotret / memilih foto, pengguna meng-crop dulu (bebas, tanpa rasio
    // tetap di Android) supaya hanya bagian item sampai total yang dibaca.
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 1,
    };
    const picked =
      source === "camera"
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    if (picked.canceled) return { kind: "canceled" };
    photoUri = picked.assets[0].uri;
  } catch (err) {
    console.error(err);
    return { kind: "error", message: "Couldn't open the camera or gallery." };
  }

  // --- 3a. AI ---
  let aiProblem: string | null = null; // kenapa AI gagal (kalau dipakai)
  if (ai !== null) {
    try {
      const photo = await shrinkPhoto(photoUri, AI_MAX, true);
      const result = await readReceiptWithAi(photo.base64 ?? "", ai.apiKey, ai.model);
      return { kind: "ok", result, reader: "ai", notice: null };
    } catch (err) {
      console.error(err);
      aiProblem = err instanceof AiReceiptError ? err.message : "The AI couldn't read the receipt.";
    }
  }

  // --- 3b. ML Kit di HP ---
  const device = await readOnDevice(photoUri);
  if (device.kind !== "ok") {
    // AI gagal DAN ML Kit gagal -> tampilkan alasan AI-nya juga.
    return aiProblem === null ? device : { kind: "error", message: `${aiProblem} ${device.message}` };
  }
  const notice =
    aiProblem === null ? null : `${aiProblem} Read on this phone instead, so check the items carefully.`;
  return { kind: "ok", result: device.result, reader: "device", notice };
}

async function readOnDevice(
  uri: string,
): Promise<{ kind: "ok"; result: ReceiptParseResult } | { kind: "error"; message: string }> {
  if (ReceiptOcr === null) {
    return { kind: "error", message: "Reading on this phone needs the latest app build." };
  }
  try {
    const photo = await shrinkPhoto(uri, DEVICE_MAX, false);
    const rawLines = await ReceiptOcr.recognizeAsync(photo.uri);
    if (rawLines.length === 0) {
      return {
        kind: "error",
        message: "No text found. Try again in better light, with the receipt flat and filling the photo.",
      };
    }
    return { kind: "ok", result: parseReceiptRows(groupLinesIntoRows(rawLines.map(toOcrLine))) };
  } catch (err) {
    console.error(err);
    const text = err instanceof Error ? err.message : String(err);
    // Model ML Kit diunduh oleh Google Play Services; saat pertama kali bisa belum selesai.
    if (/waiting|download/i.test(text)) {
      return { kind: "error", message: "The text reader is still downloading. Stay online and try again in a minute." };
    }
    return { kind: "error", message: "Couldn't read the receipt. Please try again." };
  }
}

// Perkecil foto SAAT dibaca (foto besar tidak pernah dimuat utuh ke memori), lalu simpan sebagai
// JPEG baru yang sudah "tegak" (rotasi EXIF diterapkan). base64 = isi file sebagai teks, untuk AI.
async function shrinkPhoto(
  uri: string,
  size: { maxWidth: number; maxHeight: number },
  base64: boolean,
): Promise<{ uri: string; base64?: string }> {
  const context = ImageManipulator.manipulate(uri, size);
  try {
    const image = await context.renderAsync();
    try {
      return await image.saveAsync({ compress: 0.85, format: SaveFormat.JPEG, base64 });
    } finally {
      image.release(); // lepas memori foto di sisi native
    }
  } finally {
    context.release();
  }
}
