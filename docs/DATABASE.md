# Desain Database Dompetku

- Engine: SQLite (`expo-sqlite`), file `dompetku.db` di HP.
- Dibuka oleh `<SQLiteProvider>` di `src/app/_layout.tsx`; migrasi dijalankan lewat `onInit`.
- Kode migrasi: `src/db/migrations.ts`. Query per tabel: `src/db/<tabel>.ts`.

## Aturan umum

- Nominal uang = `INTEGER` rupiah, tidak pernah desimal/float.
- Saldo **tidak disimpan**; dihitung dari `initial_balance` + transaksi.
- Hapus = arsip (`is_archived = 1`), baris tidak benar-benar dihapus.
- Boolean disimpan sebagai `INTEGER` 0/1 (SQLite tidak punya tipe boolean).
- Waktu disimpan sebagai `TEXT` UTC format `YYYY-MM-DD HH:MM:SS` (`datetime('now')`).
- Nama kolom `snake_case` di database, diubah ke `camelCase` di TypeScript (lihat `toWallet()`).

## Migrasi

Versi skema disimpan di `PRAGMA user_version`. Saat aplikasi dibuka, setiap migrasi
yang nomornya > `user_version` dijalankan berurutan, masing-masing dalam satu transaksi.

**Jangan pernah mengubah migrasi lama.** Perubahan skema = tambahkan entri baru di akhir array.

| Versi | Isi |
| ----- | --- |
| 1 | Tabel `wallets` + unique index nama dompet aktif |

Setiap kali koneksi dibuka juga dijalankan: `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`

## Tabel `wallets`

Dompet / rekening: bank, e-wallet, tunai, kartu kredit.

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | NOT NULL | Maks 30 karakter (divalidasi di form) |
| `type` | TEXT | NOT NULL, CHECK in (`bank`, `ewallet`, `cash`, `credit_card`) | |
| `initial_balance` | INTEGER | NOT NULL, default 0 | Rupiah. Kartu kredit: negatif (tagihan/utang) |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = dihapus (disembunyikan) |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | Di-update manual oleh query UPDATE |

Index:

- `idx_wallets_active_name`: UNIQUE pada `name COLLATE NOCASE` **WHERE `is_archived = 0`**.
  Nama dompet aktif tidak boleh kembar (huruf besar/kecil dianggap sama);
  dompet yang diarsipkan tidak ikut dicek.
