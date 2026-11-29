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
| 2 | Tabel `transactions` + index `wallet_id`, `to_wallet_id`, `occurred_at` |
| 3 | Tabel `categories` + seed kategori bawaan; kolom `transactions.category_id` + index |
| 4 | Kolom kartu kredit di `wallets`: `credit_limit`, `statement_day`, `due_day` |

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
| `credit_limit` | INTEGER | boleh NULL, CHECK NULL atau `> 0` | Migrasi 4. Limit kartu kredit (rupiah) |
| `statement_day` | INTEGER | boleh NULL, CHECK NULL atau 1–31 | Migrasi 4. Tanggal cetak tagihan tiap bulan |
| `due_day` | INTEGER | boleh NULL, CHECK NULL atau 1–31 | Migrasi 4. Tanggal jatuh tempo tiap bulan |

Kolom `credit_limit`, `statement_day`, `due_day` **hanya** diisi untuk `type = 'credit_card'`;
dompet lain selalu NULL (diatur oleh form, `WalletForm.tsx`). Untuk kartu kredit pun boleh NULL
(belum diisi). Kalau tanggalnya tidak ada di bulan itu (mis. 31 di Februari), dipakai hari
terakhir bulan itu (lihat `nextDayOfMonth()` di `src/lib/creditCard.ts`).

Index:

- `idx_wallets_active_name`: UNIQUE pada `name COLLATE NOCASE` **WHERE `is_archived = 0`**.
  Nama dompet aktif tidak boleh kembar (huruf besar/kecil dianggap sama);
  dompet yang diarsipkan tidak ikut dicek.

## Tabel `transactions`

Setiap uang masuk/keluar/pindah. Form memakai `expense`, `income`, dan `transfer` (Tahap 7);
`debt_out`/`debt_in` menyusul di Tahap 9.

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `wallet_id` | INTEGER | NOT NULL, FK `wallets(id)` ON DELETE RESTRICT | Dompet asal |
| `to_wallet_id` | INTEGER | FK `wallets(id)` ON DELETE RESTRICT, boleh NULL | Dompet tujuan, **hanya** untuk `transfer` |
| `type` | TEXT | NOT NULL, CHECK in (`expense`, `income`, `transfer`, `debt_out`, `debt_in`) | |
| `amount` | INTEGER | NOT NULL, CHECK `> 0` | Rupiah, selalu positif. Arah uang ditentukan `type` |
| `note` | TEXT | boleh NULL | Catatan. Kosong disimpan NULL |
| `category_id` | INTEGER | FK `categories(id)` ON DELETE RESTRICT, boleh NULL | Ditambahkan di migrasi 3. NULL = tanpa kategori (transaksi lama, atau transfer/hutang) |
| `occurred_at` | TEXT | NOT NULL | Kapan transaksi terjadi (UTC, `YYYY-MM-DD HH:MM:SS`), dipilih user |
| `status` | TEXT | NOT NULL, default `confirmed`, CHECK in (`confirmed`, `draft`) | `draft` = dari notifikasi, belum dihitung |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = dihapus |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | Kapan dicatat |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | Di-update manual oleh query UPDATE |

Constraint tabel:

- `CHECK ((type = 'transfer') = (to_wallet_id IS NOT NULL))`: transfer wajib punya tujuan, jenis lain tidak boleh.
- `CHECK (to_wallet_id IS NULL OR to_wallet_id <> wallet_id)`: tidak bisa transfer ke dompet yang sama.

Index: `idx_transactions_wallet` (`wallet_id`), `idx_transactions_to_wallet` (`to_wallet_id`),
`idx_transactions_occurred_at` (`occurred_at`), `idx_transactions_category` (`category_id`).

Rencana: kolom `debt_id` (FK ke tabel `debts`) ditambahkan lewat migrasi baru di Tahap 9.

## Tabel `categories`

Kategori pengeluaran & pemasukan (Tahap 6). Transfer dan hutang tidak berkategori.

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | NOT NULL | |
| `type` | TEXT | NOT NULL, CHECK in (`expense`, `income`) | |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = dihapus |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

Index:

- `idx_categories_active_name`: UNIQUE pada (`type`, `name COLLATE NOCASE`) **WHERE `is_archived = 0`**.
  "Lainnya" boleh ada di pengeluaran dan pemasukan sekaligus.

Seed (migrasi 3):

- Pengeluaran: Makan & Minum, Transportasi, Belanja, Tagihan, Hiburan, Kesehatan, Pendidikan, Lainnya
- Pemasukan: Gaji, Bonus, Lainnya

Kamus kata kunci di `src/lib/categorize.ts` merujuk ke **nama** kategori ini.
Kalau nanti ada fitur ganti nama kategori, kamus itu perlu dipindah ke database.

### Tebak kategori otomatis

Urutan (`suggestCategory` di `src/context/CategoriesContext.tsx`):

1. **Riwayat**: `category_id` transaksi terbaru (belum diarsipkan, kategorinya masih aktif)
   dengan `type` sama dan `note` sama persis (`COLLATE NOCASE`). Lihat `findCategoryIdFromHistory()`.
2. **Kata kunci**: kata di catatan dicocokkan dengan kamus (`guessCategoryByKeyword()`).
3. **"Lainnya"** sesuai jenis. Catatan kosong → NULL.

## Perhitungan saldo

Saldo tidak disimpan. Dihitung di `getAllWallets()` (`src/db/wallets.ts`) dengan subquery:

```
saldo = initial_balance + SUM(efek tiap transaksi)
```

| Transaksi | Efek ke `wallet_id` | Efek ke `to_wallet_id` |
| --------- | ------------------- | ---------------------- |
| `income`, `debt_in` | + amount | – |
| `expense`, `debt_out` | − amount | – |
| `transfer` | − amount | + amount |

Hanya transaksi dengan `status = 'confirmed'` **dan** `is_archived = 0` yang dihitung.

### Kartu kredit

Saldo kartu kredit negatif = utang. Dihitung di `src/lib/creditCard.ts` (tidak disimpan):

- Tagihan = `-saldo` kalau saldo < 0, selain itu 0 (`outstandingBill()`).
- Sisa limit = `credit_limit + saldo` (`availableCredit()`).
- Belanja pakai kartu = `expense` dari kartu kredit (saldo kartu makin minus).
- Bayar tagihan = `transfer` dari bank ke kartu kredit (saldo bank turun, saldo kartu naik).
  Bukan `expense`, supaya belanjanya tidak terhitung dua kali.
Laporan pemasukan/pengeluaran (nanti) hanya memakai `income`/`expense`; `transfer` dan `debt_*` tidak ikut.
