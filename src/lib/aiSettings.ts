// Pengaturan scan struk dengan AI (Tahap 13D).
//
// API key disimpan di SecureStore (Android Keystore: terenkripsi, hanya bisa dibaca aplikasi ini),
// BUKAN di tabel settings, karena tabel settings ikut ter-backup ke Google Drive. Key juga tidak
// pernah ditulis di kode, jadi tidak ikut ke git maupun APK.

import * as SecureStore from "expo-secure-store";
import type { SQLiteDatabase } from "expo-sqlite";

import { deleteSetting, getSetting, setSetting } from "@/db/settings";

import { DEFAULT_AI_MODEL } from "./aiReceipt";

const KEY_NAME = "groq_api_key";

export type AiConfig = { apiKey: string; model: string };

// null = belum ada API key -> scan memakai pembaca di HP (ML Kit).
export async function getAiConfig(db: SQLiteDatabase): Promise<AiConfig | null> {
  const apiKey = await SecureStore.getItemAsync(KEY_NAME);
  if (apiKey === null || apiKey.trim() === "") return null;
  return { apiKey, model: await getAiModel(db) };
}

export async function getAiModel(db: SQLiteDatabase): Promise<string> {
  const model = await getSetting(db, "ai_model");
  return model === null || model.trim() === "" ? DEFAULT_AI_MODEL : model;
}

export async function hasAiKey(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEY_NAME)) !== null;
}

export async function saveAiKey(apiKey: string): Promise<void> {
  await SecureStore.setItemAsync(KEY_NAME, apiKey.trim());
}

export async function removeAiKey(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY_NAME);
}

// Model kosong / sama dengan default -> hapus setting (ikut default, termasuk kalau default berubah).
export async function saveAiModel(db: SQLiteDatabase, model: string): Promise<void> {
  const trimmed = model.trim();
  if (trimmed === "" || trimmed === DEFAULT_AI_MODEL) await deleteSetting(db, "ai_model");
  else await setSetting(db, "ai_model", trimmed);
}
