import { File } from "expo-file-system";

import { getAccessToken, refreshAccessToken } from "@/lib/googleAuth";

// Pemanggilan Google Drive REST API v3 (Tahap 12b). Tidak ada server sendiri: HP langsung memanggil
// API Google dengan header "Authorization: Bearer <access token>", mirip memanggil Web API dari React.
// Semua file disimpan di "appDataFolder" = folder tersembunyi khusus aplikasi ini.

const API = "https://www.googleapis.com/drive/v3";
const UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";

export type DriveFile = {
  id: string;
  name: string;
  size: number; // byte
  createdTime: string; // ISO, mis. "2026-11-29T08:30:00.000Z"
};

// fetch() + token. Kalau token ternyata kedaluwarsa (401), token lama dibuang lalu dicoba sekali lagi.
async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const send = (token: string) =>
    fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });

  let response = await send(await getAccessToken());
  if (response.status === 401) {
    response = await send(await refreshAccessToken());
  }
  if (!response.ok) {
    throw new Error(`Google Drive error ${response.status}: ${await response.text()}`);
  }
  return response;
}

// Daftar file di appDataFolder, terbaru dulu.
export async function listFiles(): Promise<DriveFile[]> {
  const params = new URLSearchParams({
    spaces: "appDataFolder",
    fields: "files(id,name,size,createdTime)",
    orderBy: "createdTime desc",
    pageSize: "100",
  });
  const response = await driveFetch(`${API}/files?${params}`);
  const json = (await response.json()) as {
    files: { id: string; name: string; size?: string; createdTime: string }[];
  };
  // Drive mengirim size sebagai string (bisa sangat besar), jadi diubah ke number di sini.
  return json.files.map((file) => ({ ...file, size: Number(file.size ?? 0) }));
}

// Upload file lokal ke appDataFolder, dalam 2 langkah:
//   1. buat "kartu" file (metadata: nama + folder) -> dapat id
//   2. kirim isi file (byte mentah) ke id tersebut
// Kenapa tidak sekali jalan? Upload satu langkah butuh format "multipart/related" yang harus dirakit
// sendiri byte per byte; dua langkah ini lebih sederhana dan isi file langsung dikirim dari disk.
export async function uploadFile(localFile: File, name: string): Promise<DriveFile> {
  const created = await driveFetch(`${API}/files?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, parents: ["appDataFolder"], mimeType: "application/x-sqlite3" }),
  });
  const { id } = (await created.json()) as { id: string };

  try {
    // File.upload (expo-file-system) membaca file langsung dari disk di sisi native,
    // jadi isi database tidak perlu dimuat ke memori JavaScript.
    const result = await localFile.upload(
      `${UPLOAD_API}/files/${id}?uploadType=media&fields=id,name,size,createdTime`,
      {
        httpMethod: "PATCH",
        headers: {
          Authorization: `Bearer ${await getAccessToken()}`,
          "Content-Type": "application/x-sqlite3",
        },
      },
    );
    if (result.status < 200 || result.status >= 300) {
      throw new Error(`Google Drive upload error ${result.status}: ${result.body}`);
    }
    const file = JSON.parse(result.body) as { id: string; name: string; size?: string; createdTime: string };
    return { ...file, size: Number(file.size ?? 0) };
  } catch (error) {
    // Langkah 2 gagal -> hapus "kartu" kosong dari langkah 1 supaya tidak ada backup 0 byte.
    await deleteFile(id).catch(() => undefined);
    throw error;
  }
}

export async function deleteFile(id: string): Promise<void> {
  await driveFetch(`${API}/files/${id}`, { method: "DELETE" });
}

// Download isi file dari Drive ke file lokal (Tahap 12c). File tujuan yang sudah ada akan ditimpa.
// alt=media = minta isi file (bukan metadata JSON-nya).
export async function downloadFile(id: string, destination: File): Promise<void> {
  await File.downloadFileAsync(`${API}/files/${id}?alt=media`, destination, {
    headers: { Authorization: `Bearer ${await getAccessToken()}` },
    idempotent: true,
  });
}
