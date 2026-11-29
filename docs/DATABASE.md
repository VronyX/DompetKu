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
| 5 | Tabel `settings` + tabel `recurring_bills`; kolom `transactions.recurring_bill_id`, `transactions.bill_period` + index |
| 6 | Tabel `debts`; kolom `transactions.debt_id` + index |
| 7 | Kolom `debts.forgiven_amount` |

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

Setiap uang masuk/keluar/pindah. Form transaksi memakai `expense`, `income`, dan `transfer` (Tahap 7).
`debt_out`/`debt_in` hanya dibuat lewat halaman Hutang & Piutang / Split Bill (Tahap 9), selalu dengan `debt_id`.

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
| `recurring_bill_id` | INTEGER | FK `recurring_bills(id)` ON DELETE RESTRICT, boleh NULL | Migrasi 5. Tagihan rutin yang dibayar oleh transaksi ini |
| `bill_period` | TEXT | boleh NULL, CHECK NULL atau `GLOB 'YYYY-MM'` | Migrasi 5. Bulan tagihan yang dibayar, mis. `2026-12` |
| `debt_id` | INTEGER | FK `debts(id)` ON DELETE RESTRICT, boleh NULL | Migrasi 6. Hutang/piutang milik transaksi ini. Diisi **hanya** untuk `debt_out`/`debt_in` (diatur kode, bukan CHECK) |

`recurring_bill_id` dan `bill_period` diisi **bersamaan** (atau NULL bersamaan), hanya lewat tombol
"Bayar" di halaman Gajian & Tagihan (`insertTransaction(..., billLink)`). Form Ubah Transaksi tidak
mengubah keduanya. Bulan disimpan terpisah dari `occurred_at` supaya bayar lebih awal / terlambat
tetap tercatat untuk bulan yang benar.

Constraint tabel:

- `CHECK ((type = 'transfer') = (to_wallet_id IS NOT NULL))`: transfer wajib punya tujuan, jenis lain tidak boleh.
- `CHECK (to_wallet_id IS NULL OR to_wallet_id <> wallet_id)`: tidak bisa transfer ke dompet yang sama.

Index: `idx_transactions_wallet` (`wallet_id`), `idx_transactions_to_wallet` (`to_wallet_id`),
`idx_transactions_occurred_at` (`occurred_at`), `idx_transactions_category` (`category_id`),
`idx_transactions_recurring_bill` (`recurring_bill_id`), `idx_transactions_debt` (`debt_id`).

Form Ubah Transaksi tidak mengubah `debt_id`, dan untuk transaksi hutang jenis serta kategorinya dikunci.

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

## Tabel `settings`

Pengaturan aplikasi sebagai pasangan key → value (Tahap 8). Disimpan di database (bukan
AsyncStorage) supaya ikut ter-backup. Query di `src/db/settings.ts` (`getSetting` / `setSetting` = UPSERT).

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `key` | TEXT | PK | Nama pengaturan (lihat `SettingKey`) |
| `value` | TEXT | NOT NULL | Selalu teks; diubah ke angka oleh kode yang membaca |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

Key yang dipakai:

| Key | Contoh | Arti |
| --- | ------ | ---- |
| `payday` | `25` | Tanggal gajian tiap bulan (1–31) |

## Tabel `recurring_bills`

Tagihan bulanan: kos, listrik, langganan, cicilan (Tahap 8).

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | NOT NULL | Maks 30 karakter (divalidasi di form) |
| `amount` | INTEGER | NOT NULL, CHECK `> 0` | Perkiraan nominal per bulan (rupiah) |
| `due_day` | INTEGER | NOT NULL, CHECK 1–31 | Tanggal jatuh tempo tiap bulan |
| `wallet_id` | INTEGER | NOT NULL, FK `wallets(id)` ON DELETE RESTRICT | Dompet yang biasa dipakai membayar |
| `category_id` | INTEGER | FK `categories(id)` ON DELETE RESTRICT, boleh NULL | Default "Tagihan" |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = dihapus |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | Bulan sebelum tagihan dibuat tidak ditagih |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

### Status "sudah dibayar" (tidak disimpan)

Sama seperti saldo, status bayar **dihitung**: satu bulan dianggap lunas kalau ada transaksi
`confirmed`, belum diarsipkan, dengan `recurring_bill_id` = tagihan itu dan `bill_period` = bulan itu
(`getAllRecurringBills()` → `paidPeriods`). Hapus transaksinya → bulan itu kembali belum dibayar.

Tagihan yang sedang berjalan (`currentBillOccurrence()` di `src/lib/safeToSpend.ts`) = bulan paling
awal yang belum dibayar, mulai dari bulan ini. Bulan yang jatuh temponya sebelum `created_at` dilewati.
Bulan-bulan sebelum bulan ini tidak dicek lagi.

Bayar tagihan = `expense` dari `wallet_id` tagihan, nominal `amount`, catatan = nama tagihan.

## Tabel `debts`

Hutang & piutang (Tahap 9). Satu baris = satu catatan dengan satu orang.
Query di `src/db/debts.ts`, helper murni di `src/lib/debts.ts`.

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `person_name` | TEXT | NOT NULL | Maks 30 karakter (divalidasi di form) |
| `direction` | TEXT | NOT NULL, CHECK in (`receivable`, `payable`) | `receivable` = piutang (orang berhutang ke saya), `payable` = hutang (saya berhutang) |
| `note` | TEXT | boleh NULL | Mis. "makan di Solaria" |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = dihapus |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `forgiven_amount` | INTEGER | NOT NULL, default 0, CHECK `>= 0` | Migrasi 7. Sisa yang diikhlaskan (piutang) / dibebaskan (hutang). Bukan transaksi, karena tidak ada uang berpindah |

**Tidak ada kolom nominal pokok/pelunasan.** Sama seperti saldo, nominalnya dihitung dari transaksi yang terhubung
(`transactions.debt_id`, hanya `confirmed` dan belum diarsipkan), di `getAllDebts()` dengan `LEFT JOIN` + `GROUP BY`:

| Arah | Pokok (`principal`) | Pelunasan (`paid`) |
| ---- | ------------------- | ------------------ |
| `receivable` (piutang) | jumlah `debt_out` (saya meminjamkan) | jumlah `debt_in` (dia mengembalikan) |
| `payable` (hutang) | jumlah `debt_in` (saya meminjam) | jumlah `debt_out` (saya mengembalikan) |

`sisa = principal − paid − forgiven_amount`; sisa ≤ 0 berarti **lunas** (tidak disimpan).
Pelunasan bisa dicicil (beberapa transaksi).

Operasi (semuanya di `TransactionsContext`):

- **Catat hutang/piutang**: 1 baris `debts` + 1 transaksi pertama, dalam satu `withTransactionAsync`.
- **Pelunasan**: 1 transaksi berlawanan arah dengan `debt_id` yang sama, sebesar maksimal sisa.
- **Lebih bayar** (nominal > sisa, `splitPayment()`): pelunasan sebesar sisa, lalu kelebihannya
  (dalam `withTransactionAsync` yang sama) dicatat sesuai pilihan user:
  - *tidak dikembalikan* → `income` (piutang) / `expense` (hutang), kategori "Lainnya", tanpa `debt_id`;
  - *akan dikembalikan* → baris `debts` **baru** dengan arah sebaliknya + transaksi pembukanya
    (piutang dibayar lebih → saya berhutang kelebihannya, `debt_in`).
- **Ikhlaskan sisa** (kurang bayar tapi dianggap lunas): `forgiven_amount` = yang sudah diikhlaskan + sisa.
  Saldo dompet tidak berubah. "Batalkan" = set kembali ke 0.
- **Split bill**: bagian saya = `expense` (berkategori, masuk laporan); setiap orang lain = 1 baris
  `debts` (`receivable`) + 1 `debt_out`. Semua dari dompet yang sama, dalam satu `withTransactionAsync`.
  Bagian saya 0 (hanya menalangi) = tanpa `expense`. Setiap split membuat piutang baru per orang;
  halaman Hutang & Piutang menjumlahkannya per nama (tanpa beda huruf besar/kecil).
- **Hapus**: arsip baris `debts` **dan** semua transaksinya (salah catat → batalkan semua, saldo kembali).

Hutang tidak masuk hitungan "aman dibelanjakan" selain lewat saldo dompet.

## Aman dibelanjakan sampai gajian

Dihitung di `computeSafeToSpend()` (`src/lib/safeToSpend.ts`), tidak disimpan:

```
aman = uang siap pakai − tagihan rutin sebelum gajian − tagihan kartu kredit sebelum gajian
per hari = aman ÷ sisa hari sampai gajian (dibulatkan ke bawah; 0 kalau minus)
```

- Gajian berikutnya = tanggal `payday` **setelah** hari ini (hari gajian → bulan depan).
- Uang siap pakai = saldo semua dompet aktif **selain** kartu kredit.
- Tagihan rutin: yang belum dibayar dengan jatuh tempo < gajian (termasuk yang terlambat).
- Kartu kredit: seluruh tagihan (`outstandingBill`) kalau jatuh tempo berikutnya < gajian.
  Kartu tanpa `due_day` tidak dihitung.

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
