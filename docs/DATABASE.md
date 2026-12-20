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
| 8 | Tabel `budgets` + unique index kategori budget aktif |
| 9 | Tabel `savings_goals` + unique index dompet target aktif |
| 10 | Kolom `savings_goals.is_emergency_fund` + unique index (maks. satu dana darurat aktif) |
| 11 | Kolom `categories.icon`, `categories.color`; nama kategori bawaan diganti ke bahasa Inggris + diberi ikon/warna |
| 12 | Kolom `categories.sort_order`; 13 kategori bawaan baru (9 pengeluaran, 4 pemasukan) |
| 13 | Kolom `wallets.exclude_from_total`, `transactions.exclude_from_report` |
| 14 | Kolom `wallets.sort_order` (dompet lama diisi `sort_order = id`) |
| 15 | Kolom `transactions.fee_for_id` + index; kategori pengeluaran "Fees" (lihat "Fee transfer") |
| 16 | Tabel `foreign_holdings` (valas yang dipantau) + `exchange_rates` (cache kurs), Tahap 14 |
| 17 | Kolom `transactions.bill_month`, `transactions.installment_months` (belanja kartu kredit / paylater: bulan tagihan + cicilan) |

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
| `exclude_from_total` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | Migrasi 13. 1 = saldo tidak dijumlahkan ke Total balance, Safe to spend, net worth, dan skor kesehatan (uang tunai & tagihan kartu kredit). Saldonya sendiri tetap dihitung & tampil |
| `sort_order` | INTEGER | NOT NULL, default 0 | Migrasi 14. Urutan tampil (kecil = di atas), diatur di halaman Reorder Wallets (`reorderWallets()` menulis ulang 1, 2, 3, ... dalam satu transaksi). Dompet baru = `MAX(sort_order) + 1` (paling akhir). Query membaca `ORDER BY sort_order, id` |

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
`debt_out`/`debt_in` hanya dibuat lewat halaman Hutang & Piutang / Split Bill (Tahap 9) atau sakelar "Paid for someone else" di form Tambah Transaksi, selalu dengan `debt_id`.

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
| `debt_id` | INTEGER | FK `debts(id)` ON DELETE RESTRICT, boleh NULL | Migrasi 6. Hutang/piutang milik transaksi ini. Diisi untuk `debt_out`/`debt_in`, dan untuk `expense` dari "Paid by someone else" (pasangan `debt_in`-nya, lihat tabel `debts`). Diatur kode, bukan CHECK |
| `exclude_from_report` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | Migrasi 13. 1 = tidak ikut laporan pemasukan/pengeluaran (lihat "Exclude" di bawah). Saldo dompet **tetap** berubah. Hanya bisa 1 untuk `expense`/`income` (dijaga `excludeValue()` di `src/db/transactions.ts`) |
| `fee_for_id` | INTEGER | FK `transactions(id)` ON DELETE RESTRICT, boleh NULL | Migrasi 15. Baris ini = fee milik transfer dengan id ini. Hanya diisi untuk `expense` fee (diatur kode). Lihat "Fee transfer" di bawah |
| `bill_month` | TEXT | boleh NULL, CHECK format `YYYY-MM` | Migrasi 17. Bulan **jatuh tempo** tagihan pertama yang memuat belanja ini (mis. `2027-01` = tagihan yang jatuh tempo Januari 2027). Hanya untuk `expense` dari dompet `credit_card` (form transaksi). NULL = ikut tagihan terdekat (transaksi lama, input cepat). Beda dengan `bill_period` (tagihan rutin). Lihat "Kartu kredit" di bawah |
| `installment_months` | INTEGER | NOT NULL, default 1, CHECK 1–36 | Migrasi 17. Dicicil berapa bulan; 1 = tidak dicicil. Untuk jenis lain / tanpa `bill_month` selalu 1 (dijaga `billingValues()` di `src/db/transactions.ts`) |

`recurring_bill_id` dan `bill_period` diisi **bersamaan** (atau NULL bersamaan), hanya lewat tombol
"Bayar" di halaman Gajian & Tagihan (`insertTransaction(..., billLink)`). Form Ubah Transaksi tidak
mengubah keduanya. Bulan disimpan terpisah dari `occurred_at` supaya bayar lebih awal / terlambat
tetap tercatat untuk bulan yang benar.

Constraint tabel:

- `CHECK ((type = 'transfer') = (to_wallet_id IS NOT NULL))`: transfer wajib punya tujuan, jenis lain tidak boleh.
- `CHECK (to_wallet_id IS NULL OR to_wallet_id <> wallet_id)`: tidak bisa transfer ke dompet yang sama.

Index: `idx_transactions_wallet` (`wallet_id`), `idx_transactions_to_wallet` (`to_wallet_id`),
`idx_transactions_occurred_at` (`occurred_at`), `idx_transactions_category` (`category_id`),
`idx_transactions_recurring_bill` (`recurring_bill_id`), `idx_transactions_debt` (`debt_id`),
`idx_transactions_fee_for` (`fee_for_id`).

Form Ubah Transaksi tidak mengubah `debt_id`, dan untuk transaksi hutang jenis serta kategorinya dikunci.

### Fee transfer (migrasi 15)

Transfer bisa kena biaya (mis. BI-FAST Rp2.500). Fee **bukan** kolom di baris transfer, tapi baris
`expense` terpisah dengan `fee_for_id` = id transfer:

| Kolom fee | Isi |
| --------- | --- |
| `wallet_id` | = `wallet_id` transfer (fee selalu dipotong dari dompet asal) |
| `amount` | nominal fee (> 0) |
| `category_id` | kategori "Fees" |
| `note` | `Transfer fee` atau `Transfer fee (<catatan transfer>)` |
| `occurred_at`, `exclude_from_report` | ikut transfer / dompet asal |

Alasannya: rumus saldo tidak perlu diubah, dan fee otomatis masuk laporan pengeluaran, budget, dan donut
(transfer sendiri tetap tidak masuk laporan).

Aturan (semuanya di `TransactionsContext`, `syncTransferFee()`, dalam satu `withTransactionAsync` dengan transfernya):

- Maksimal satu fee aktif per transfer.
- Tambah/ubah transfer: fee diisi → INSERT atau UPDATE baris fee (disamakan lagi dengan transfernya);
  fee dikosongkan / 0, atau jenisnya diganti dari transfer → baris fee diarsipkan.
- Hapus transfer → fee ikut diarsipkan.
- Baris fee tidak bisa diubah/dihapus sendiri; halaman ubahnya mengarahkan ke transfernya.

## Tabel `categories`

Kategori pengeluaran & pemasukan (Tahap 6). Transfer dan hutang tidak berkategori.

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | NOT NULL | |
| `type` | TEXT | NOT NULL, CHECK in (`expense`, `income`) | |
| `icon` | TEXT | NOT NULL, default `'pricetag'` | Migrasi 11. Nama ikon Ionicons; nama tak dikenal → ikon `pricetag` |
| `color` | TEXT | NOT NULL, default `'gray'` | Migrasi 11. **Kunci** warna (`blue`, `orange`, `teal`, `yellow`, `pink`, `purple`, `red`, `green`, `gray`); hex-nya di `src/theme/colors.ts` (`colors.category`). Tanpa CHECK; kunci tak dikenal dibaca `gray`. Migrasi 12 menambah `indigo`, `cyan`, `lime`, `brown` |
| `sort_order` | INTEGER | NOT NULL, default 500 | Migrasi 12. Urutan tampil (`ORDER BY sort_order, id`); kelipatan 10, `999` = "Other" (selalu terakhir) |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = dihapus |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

Index:

- `idx_categories_active_name`: UNIQUE pada (`type`, `name COLLATE NOCASE`) **WHERE `is_archived = 0`**.
  "Other" boleh ada di pengeluaran dan pemasukan sekaligus.

Kategori bawaan (seed migrasi 3, diganti nama + diberi ikon/warna di migrasi 11 lewat `UPDATE`,
jadi `id` tetap sama):

| Jenis | Nama (migrasi 3 → 11) | Ikon | Warna |
| ----- | --------------------- | ---- | ----- |
| expense | Makan & Minum → Food & Drink | `fast-food` | orange |
| expense | Transportasi → Transport | `car` | blue |
| expense | Belanja → Shopping | `bag-handle` | pink |
| expense | Tagihan → Bills | `receipt` | yellow |
| expense | Hiburan → Entertainment | `game-controller` | purple |
| expense | Kesehatan → Health | `medkit` | red |
| expense | Pendidikan → Education | `school` | teal |
| expense | Lainnya → Other | `ellipsis-horizontal` | gray |
| income | Gaji → Salary | `cash` | green |
| income | Bonus | `gift` | teal |
| income | Lainnya → Other | `ellipsis-horizontal` | gray |

Kategori tambahan (migrasi 12, `INSERT`), beserta `sort_order` semua kategori:

| Jenis | Urutan | Nama | Ikon | Warna |
| ----- | ------ | ---- | ---- | ----- |
| expense | 10 | Food & Drink | `fast-food` | orange |
| expense | 20 | **Groceries** | `cart` | lime |
| expense | 30 | Transport | `car` | blue |
| expense | 40 | Shopping | `bag-handle` | pink |
| expense | 50 | **Housing** | `home` | brown |
| expense | 60 | Bills | `receipt` | yellow |
| expense | 70 | **Phone & Internet** | `wifi` | cyan |
| expense | 80 | **Subscriptions** | `repeat` | indigo |
| expense | 90 | Entertainment | `game-controller` | purple |
| expense | 100 | Health | `medkit` | red |
| expense | 110 | **Personal Care** | `cut` | pink |
| expense | 120 | Education | `school` | teal |
| expense | 130 | **Family** | `people` | green |
| expense | 140 | **Gifts & Donations** | `heart` | red |
| expense | 150 | **Travel** | `airplane` | cyan |
| expense | 160 | **Sports** | `barbell` | lime |
| expense | 170 | Fees (migrasi 15) | `card` | gray |
| expense | 999 | Other | `ellipsis-horizontal` | gray |
| income | 10 | Salary | `cash` | green |
| income | 20 | Bonus | `gift` | teal |
| income | 30 | **Freelance** | `briefcase` | indigo |
| income | 40 | **Investment** | `trending-up` | blue |
| income | 50 | **Gift** | `sparkles` | pink |
| income | 60 | **Refund** | `return-down-back` | cyan |
| income | 999 | Other | `ellipsis-horizontal` | gray |

(Tebal = baru di migrasi 12.)

Kamus kata kunci di `src/lib/categorize.ts` merujuk ke **nama** kategori ini (kata kuncinya tetap
bahasa Indonesia). Kode lain yang merujuk nama: "Salary" (`SalaryCard`, `reports.ts`),
"Other" (`TransactionsContext`, lebih bayar), "Bills" (default `RecurringBillForm`),
"Fees" (`TransactionsContext`, fee transfer).
Kalau nanti ada fitur ganti nama kategori, kamus itu perlu dipindah ke database.

### Tebak kategori otomatis

Urutan (`suggestCategory` di `src/context/CategoriesContext.tsx`):

1. **Riwayat**: `category_id` transaksi terbaru (belum diarsipkan, kategorinya masih aktif)
   dengan `type` sama dan `note` sama persis (`COLLATE NOCASE`). Lihat `findCategoryIdFromHistory()`.
2. **Kata kunci**: kata di catatan dicocokkan dengan kamus (`guessCategoryByKeyword()`).
3. **"Other"** sesuai jenis. Catatan kosong → NULL.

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
| `salary` | `8000000` | Gaji bersih per bulan (rupiah). Patokan skor kesehatan & kartu "Payday?" |
| `next_payday_override` | `2027-01-25` | Gajian berikutnya diundur sekali (gaji dirapel), tanggal lokal `YYYY-MM-DD`. Berlaku selama tanggalnya > hari ini; setelah itu diabaikan. Dihapus lewat tombol Clear |
| `stock_buy_fee_percent` | `0.15` | Fee beli saham dalam persen, untuk kalkulator average down (Tahap 10c) |
| `stock_sell_fee_percent` | `0.25` | Fee jual saham dalam persen, termasuk pajak, untuk kalkulator average down (Tahap 10c) |
| `auto_backup` | `weekly` | Frekuensi backup otomatis ke Google Drive: `off` / `daily` / `weekly` / `monthly`. Kosong = `weekly`. Dicek setiap aplikasi dibuka (`src/components/AutoBackup.tsx`) |
| `last_backup_at` | `2026-12-01T03:15:00.000Z` | Waktu backup terakhir yang berhasil (ISO, UTC), manual maupun otomatis. Ikut kembali ke nilai lama setelah restore |
| `hide_balances` | `1` | Saldo di Dashboard disembunyikan (tombol mata di samping "Total balance", UI2-4). `1` = sembunyi; kosong / `0` = tampil |
| `app_lock` | `1` | Kunci aplikasi dengan sidik jari / kunci layar HP (S-1, halaman Settings). `1` = aktif; kosong / `0` = mati |
| `bill_reminders` | `1` | Pengingat tagihan rutin & kartu kredit lewat notifikasi lokal jam 08:00 (S-2). `1` = aktif; kosong / `0` = mati |
| `reminder_days_before` | `1` | Pengingat dikirim berapa hari sebelum jatuh tempo: `0` (hari H), `1`, atau `3`. Kosong = `1` |
| `ai_model` | `qwen/qwen3.8-27b` | Nama model Groq untuk scan struk dengan AI (Tahap 13D, halaman Settings). Kosong = default di `src/lib/aiReceipt.ts`. **API key Groq sengaja TIDAK disimpan di tabel ini** (tabel ini ikut ter-backup ke Drive), tapi di SecureStore (`src/lib/aiSettings.ts`) |

## Tabel `recurring_bills`

Tagihan bulanan: kos, listrik, langganan, cicilan (Tahap 8).

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | NOT NULL | Maks 30 karakter (divalidasi di form) |
| `amount` | INTEGER | NOT NULL, CHECK `> 0` | Perkiraan nominal per bulan (rupiah) |
| `due_day` | INTEGER | NOT NULL, CHECK 1–31 | Tanggal jatuh tempo tiap bulan |
| `wallet_id` | INTEGER | NOT NULL, FK `wallets(id)` ON DELETE RESTRICT | Dompet yang biasa dipakai membayar |
| `category_id` | INTEGER | FK `categories(id)` ON DELETE RESTRICT, boleh NULL | Default "Bills" |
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
  - *tidak dikembalikan* → `income` (piutang) / `expense` (hutang), kategori "Other", tanpa `debt_id`;
  - *akan dikembalikan* → baris `debts` **baru** dengan arah sebaliknya + transaksi pembukanya
    (piutang dibayar lebih → saya berhutang kelebihannya, `debt_in`).
- **Ikhlaskan sisa** (kurang bayar tapi dianggap lunas): `forgiven_amount` = yang sudah diikhlaskan + sisa.
  Saldo dompet tidak berubah. "Batalkan" = set kembali ke 0.
- **Split bill**: bagian saya = `expense` (berkategori, masuk laporan); setiap orang lain = 1 baris
  `debts` (`receivable`) + 1 `debt_out`. Semua dari dompet yang sama, dalam satu `withTransactionAsync`.
  Bagian saya 0 (hanya menalangi) = tanpa `expense`. Setiap split membuat piutang baru per orang;
  halaman Hutang & Piutang menjumlahkannya per nama (tanpa beda huruf besar/kecil).
- **Paid for someone else** (sakelar di form Tambah Transaksi, jenis Expense): 1 `debt_out`.
  Kalau orang itu (nama tanpa beda huruf besar/kecil) masih punya piutang yang belum lunas dan belum
  diarsipkan, `debt_out` ditambahkan ke piutang **itu** (yang paling lama), sehingga `principal` dan
  sisanya naik. Satu piutang bisa punya beberapa `debt_out`. Kalau tidak ada: baris `debts` baru +
  `debt_out`. Skema tidak berubah (`findOpenReceivable` di `src/lib/debts.ts`).
- **Paid by someone else** (sakelar di form Tambah Transaksi, jenis Expense; kebalikan di atas): orang lain
  membelikan barang untuk saya. Disimpan sebagai **pasangan** di dompet yang sama: `expense` (berkategori,
  masuk laporan & budget) + `debt_in` (pokok hutang, catatan `Paid by <nama> (<catatan>)`), nominal &
  tanggal sama, keduanya `debt_id` = hutangnya. Saldo dompet tidak berubah (+X − X). Dompetnya tidak
  dipilih user (disembunyikan di form): dompet terpilih kalau bukan kartu kredit / di-exclude, kalau tidak
  dompet aktif pertama yang memenuhi itu. Pokok hutang tetap
  hanya `debt_in`, jadi `expense` tidak terhitung. Ditambahkan ke hutang yang masih berjalan ke orang itu
  (`findOpenPayable`), kalau tidak ada → `debts` baru (`payable`). Tanpa bulan tagihan / cicilan walau
  dompetnya kartu kredit, dan tanpa cek saldo minus. Pasangan dikenali dengan `findPaidByPartner()`
  (tipe berlawanan, `debt_id`, dompet, nominal, `occurred_at` sama) dan **dikunci** di halaman Ubah
  Transaksi: hanya bisa dihapus berdua (`archivePaidByPair`; kalau hutangnya jadi tanpa transaksi, ikut
  diarsipkan). Riwayat di halaman detail hutang hanya menampilkan `debt_in`/`debt_out`.
- **Hapus**: arsip baris `debts` **dan** semua transaksinya (salah catat → batalkan semua, saldo kembali).

Hutang tidak masuk hitungan "aman dibelanjakan" selain lewat saldo dompet.

## Tabel `budgets`

Batas belanja per kategori pengeluaran, per periode (Tahap 10a).
Query di `src/db/budgets.ts`, helper murni di `src/lib/budget.ts`.

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `category_id` | INTEGER | NOT NULL, FK `categories(id)` ON DELETE RESTRICT | Hanya kategori `expense` (diatur form, bukan CHECK) |
| `amount` | INTEGER | NOT NULL, CHECK `> 0` | Batas per periode (rupiah) |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = dihapus |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

Index:

- `idx_budgets_active_category`: UNIQUE pada `category_id` **WHERE `is_archived = 0`**.
  Satu kategori hanya punya satu budget aktif. Form juga tidak menawarkan kategori yang sudah dipakai.

Nominal berlaku sama untuk setiap periode (tidak ada riwayat per periode): mengubah `amount`
juga mengubah tampilan periode berjalan.

### Periode (tidak disimpan)

Dihitung oleh `currentBudgetPeriod()`, dalam jam lokal, dengan batas akhir **eksklusif**:

- Tanggal gajian (`settings.payday`) diatur → **siklus gajian**: dari tanggal gajian terakhir
  (hari ini ikut, jadi hari gajian = hari pertama periode baru) sampai sebelum gajian berikutnya.
  Contoh gajian 25: 25 Nov 00:00 ≤ waktu < 25 Des 00:00. Bulan pendek → hari terakhir bulan itu.
- Belum diatur → **bulan kalender**: 1 Nov 00:00 ≤ waktu < 1 Des 00:00.

### Terpakai (tidak disimpan)

`spent` dihitung di `getActiveBudgets()` dengan `LEFT JOIN transactions` + `GROUP BY`:
jumlah `amount` transaksi `expense`, `confirmed`, belum diarsipkan, dengan `category_id` sama,
dan `occurred_at` di dalam periode. Batas periode diubah ke UTC (`toDbDateTime`) sebelum dibandingkan.
Syarat transaksi ditaruh di `ON` (bukan `WHERE`) supaya budget tanpa pengeluaran tetap muncul (0).

Hanya `expense` yang dihitung: split bill hanya bagian saya; `transfer` (mis. bayar kartu kredit)
dan `debt_*` tidak ikut. Belanja pakai kartu kredit ikut, karena tercatat sebagai `expense`.

Status (`budgetStatus()`): **aman** < 80%, **hampir habis** 80–100%, **lewat** > 100%.

## Tabel `savings_goals`

Target tabungan (Tahap 10b). Query di `src/db/savingsGoals.ts`, helper murni di `src/lib/savingsGoal.ts`.

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | NOT NULL | Maks 30 karakter (divalidasi di form) |
| `target_amount` | INTEGER | NOT NULL, CHECK `> 0` | Rupiah |
| `target_date` | TEXT | boleh NULL, CHECK NULL atau `GLOB 'YYYY-MM-DD'` | Tenggat. **Tanggal lokal tanpa jam** (bukan UTC), karena hanya tanggal. NULL = tanpa tenggat |
| `wallet_id` | INTEGER | NOT NULL, FK `wallets(id)` ON DELETE RESTRICT | Dompet tempat uangnya dikumpulkan. Bukan kartu kredit (diatur form) |
| `is_emergency_fund` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = target ini dana darurat. Maks. satu target aktif (`idx_savings_goals_active_emergency`, partial unique index `WHERE is_archived = 0 AND is_emergency_fund = 1`) |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = dihapus |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

Index:

- `idx_savings_goals_active_wallet`: UNIQUE pada `wallet_id` **WHERE `is_archived = 0`**.
  Satu dompet hanya untuk satu target aktif, supaya saldonya tidak terhitung dua kali.

**Tidak ada kolom "terkumpul".** Uang terkumpul = saldo dompet `wallet_id` (dihitung di `getAllWallets()`),
saldo minus dianggap 0. Menabung = `transfer` ke dompet itu; mengambil tabungan = `transfer` keluar
(atau `expense` langsung dari dompet itu). Tombol "+ Isi tabungan" membuka form transfer dengan isian awal.

Dihitung di `goalProgress()` (tidak disimpan):

- `kurang = max(target − terkumpul, 0)`; tercapai kalau kurang = 0.
- Ada tenggat & belum tercapai → `per bulan = ceil(kurang ÷ sisa bulan)`, sisa bulan dihitung per
  "tanggal yang sama bulan berikutnya", minimal 1. Tenggat lewat → ditandai terlambat.

Saldo dompet target **tidak dihitung** sebagai uang siap pakai di "aman dibelanjakan"
(`reservedWalletIds` di `computeSafeToSpend()`), tapi tetap ikut Total Saldo di beranda.

## Tabel `foreign_holdings`

Valas yang dipegang, **cukup dipantau nilainya** (Tahap 14, migrasi 16). Query di `src/db/foreignHoldings.ts`,
helper murni di `src/lib/fxRates.ts` + `src/lib/currencies.ts`, state di `ForeignHoldingsContext`.

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `currency` | TEXT | NOT NULL, CHECK `GLOB '[A-Z][A-Z][A-Z]'` | Kode ISO 4217, mis. `SGD` |
| `amount` | INTEGER | NOT NULL, CHECK `>= 0` | **Satuan terkecil (sen)**: SGD 250,50 = `25050`. Semua mata uang ×100, termasuk JPY (tampil tanpa desimal) |
| `note` | TEXT | boleh NULL | Keterangan, mis. "Cash" / "Wise". Maks 30 karakter (form) |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = dihapus |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

- **Bukan dompet, tidak ada transaksi.** Jumlahnya langsung diubah lewat form. Mata uang yang sama
  boleh lebih dari satu baris.
- Nilai rupiah **tidak disimpan**: `toIdr(amount, idr_per_unit) = round(amount × kurs ÷ 100)`.
- Ikut **net worth** saja. **Tidak** ikut Total balance (punya kartu sendiri di Dashboard), Safe to spend,
  uang tunai di skor kesehatan, budget, maupun laporan.

## Tabel `exchange_rates`

Cache kurs terakhir (migrasi 16), supaya nilai valas tetap tampil saat offline. Query di `src/db/exchangeRates.ts`.

| Kolom | Tipe | Aturan | Keterangan |
| ----- | ---- | ------ | ---------- |
| `currency` | TEXT | PK, CHECK `GLOB '[A-Z][A-Z][A-Z]'` | Kode ISO 4217 |
| `idr_per_unit` | REAL | NOT NULL, CHECK `> 0` | Harga 1 unit dalam rupiah. REAL boleh: ini kurs, bukan nominal uang |
| `rate_date` | TEXT | NOT NULL | Tanggal kurs menurut sumbernya (`YYYY-MM-DD`) |
| `fetched_at` | TEXT | NOT NULL | Kapan diambil (ISO) |

- Sumber (gratis, tanpa API key, `src/lib/fxApi.ts`), dicoba berurutan: fawazahmed0 currency-api
  (jsDelivr, lalu cermin `currency-api.pages.dev`), lalu open.er-api.com. Basis **USD**, lalu
  `kurs IDR = (IDR per USD) ÷ (X per USD)`, karena basis IDR dibulatkan terlalu kasar oleh salah satu sumber.
- Kurs sumber diperbarui **harian**. Diambil ulang saat aplikasi dibuka kalau sudah > 12 jam
  (`isRateStale`) **dan** punya valas, atau lewat tarik-untuk-refresh. Tidak punya valas → tidak ada request.
- Setiap refresh menimpa baris lewat `INSERT OR REPLACE` dalam satu transaksi. Kripto dibuang.

## Saham (tanpa tabel)

Tahap 10c sengaja **tidak** mencatat portofolio saham (butuh harga terkini, repot diisi manual).
Dompet RDN = dompet biasa: top up / tarik dana = `transfer`. Yang ada hanya kalkulator average down
(`src/app/average-down.tsx`, rumus di `src/lib/averageDown.ts`). Posisi diisi manual tiap dipakai
dan tidak disimpan; hanya fee broker yang disimpan di `settings`.

## Skor kesehatan keuangan

Tahap 10d. Tidak ada tabel: dihitung di `computeHealthScore()` (`src/lib/healthScore.ts`),
datanya dikumpulkan oleh hook `useHealthScore()` (`src/hooks/useHealthScore.ts`).

Skor 0–100 = rata-rata tertimbang komponen. Komponen tanpa data (skor `null`) tidak ikut,
bobotnya dibagi ke komponen lain.

| Komponen | Bobot | Rumus (skor dibatasi 0–100) | Tanpa data kalau |
| -------- | ----- | --------------------------- | ---------------- |
| Rasio menabung | 25 | (pemasukan − pengeluaran) ÷ pemasukan, target 20%. Pemasukan 0 → pakai `salary`. Gaji diundur (`next_payday_override` berlaku) → pakai yang lebih besar antara pemasukan dan `salary` | pemasukan 0 dan `salary` kosong |
| Dana darurat | 25 | dana darurat (atau uang tunai) ÷ pengeluaran, target 6 bulan | pengeluaran 0 |
| Hutang | 20 | 1 − (hutang + tagihan CC) ÷ `salary` (kalau kosong: pemasukan); hutang 0 → 100 | ada hutang tapi `salary` & pemasukan 0 |
| Disiplin budget | 15 | budget yang tidak lewat ÷ jumlah budget | belum ada budget |
| Tagihan tepat waktu | 15 | 1 − tagihan terlambat ÷ jumlah tagihan | belum ada tagihan rutin |

- Pemasukan/pengeluaran = `income`/`expense` **30 hari terakhir** (`getIncomeExpense()` di `src/db/reports.ts`,
  rentang `last30Days()`), bukan siklus gajian, supaya selalu berisi satu bulan penuh.
- Uang tunai = saldo semua dompet aktif selain kartu kredit (termasuk tabungan & RDN).
- Dana darurat = saldo dompet target dengan `is_emergency_fund = 1`. Kalau belum ada (atau dompetnya
  dihapus), komponen dana darurat memakai uang tunai sebagai perkiraan, dan tip-nya menyarankan menandai target.
- Predikat: ≥ 80 Sehat, ≥ 60 Cukup, ≥ 40 Perlu perhatian, sisanya Kurang sehat.

**Kekayaan bersih** (`netWorth()`) = saldo semua dompet aktif (kartu kredit sudah minus, RDN ikut)
+ valas dalam rupiah (`foreign_holdings`, kurs tersimpan; baris tanpa kurs tidak dihitung)
+ piutang − hutang. Nilai saham tidak dihitung (tidak dicatat).

## Kartu "Payday?" (dulu "Gaji masuk")

Tidak disimpan. `shouldPromptSalary()` (`src/lib/salary.ts`) menampilkan kartu di beranda kalau:
hari ini masih 7 hari pertama siklus gajian (`currentBudgetPeriod`) **dan** belum ada pemasukan
kategori `Gaji` sejak 5 hari sebelum awal siklus (`getLastSalaryAt()` di `src/db/reports.ts`).
Tombolnya membuka form pemasukan dengan nominal `salary` dan kategori Gaji terisi.
Selama `next_payday_override` berlaku, kartu tidak muncul (gaji memang belum waktunya).

## Aman dibelanjakan sampai gajian

Dihitung di `computeSafeToSpend()` (`src/lib/safeToSpend.ts`), tidak disimpan:

```
aman = uang siap pakai − tagihan rutin sebelum gajian − tagihan kartu kredit sebelum gajian
per hari = aman ÷ sisa hari sampai gajian (dibulatkan ke bawah; 0 kalau minus)
```

- Gajian berikutnya = tanggal `payday` **setelah** hari ini (hari gajian → bulan depan).
  Kalau `next_payday_override` masih berlaku, tanggal itu yang dipakai (kartu menulis "delayed payday").
- Uang siap pakai = saldo semua dompet aktif **selain** kartu kredit dan dompet target tabungan (Tahap 10b).
- Tagihan rutin: **setiap** jatuh tempo yang belum dibayar dan < gajian (`billDueDatesBefore()`),
  termasuk yang terlambat. Satu tagihan bisa terhitung lebih dari sekali kalau gajian masih lebih dari sebulan.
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
- PayLater juga memakai jenis dompet `credit_card`.

#### Saldo tidak boleh minus (bank / e-wallet / cash)

Bukan constraint database (saldo tidak disimpan), tapi dicek oleh kode sebelum uang keluar
(`insufficientBalanceError()` di `src/lib/balanceCheck.ts`): uang keluar ≤ saldo sekarang. Saat mengubah
transaksi, pengaruh versi lamanya dikembalikan dulu (`previousOutflow()`). Kartu kredit / paylater tidak dicek.

#### Tagihan per bulan & cicilan (migrasi 17)

Belanja kartu punya `bill_month` (tagihan pertama) dan `installment_months`. Nominal transaksi tetap
**total** belanja: saldo kartu langsung turun penuh, dan pengeluarannya masuk laporan penuh di tanggal
belanja. Yang dibagi hanya **kapan ditagih**:

- Potongan per bulan = `installmentPortions()`: dibagi rata, sisa pembagian masuk cicilan pertama
  (250.000 / 3 → 83.334, 83.333, 83.333). Potongan ke-i ditagih di `bill_month + i`.
- Tagihan terdekat = bulan jatuh tempo berikutnya dari hari ini (`nearestBillMonth()`; tanpa `due_day`
  = bulan ini).
- `cardBill()`: **Later** = jumlah potongan yang bulannya setelah tagihan terdekat;
  **Due now** = utang kartu − Later (minimal 0). Pembayaran cukup menaikkan saldo, jadi otomatis
  mengurangi Due now dulu. Tidak ada tabel cicilan.
- Due now dipakai: tombol Pay Bill, Aman dibelanjakan, pengingat tagihan, baris info kartu (bersama Later).
  Skor kesehatan / net worth tetap memakai seluruh utang.
- Tebakan awal di form (`defaultBillOffset()`): kalau `statement_day` dan `due_day` diisi, belanja setelah
  tanggal cetak masuk tagihan berikutnya. Selain itu tagihan terdekat. User bisa mengubahnya.
- Halaman wallet kartu (`CardBillsSection`): **Upcoming bills** = `upcomingBills()` (bulan terdekat = Due now,
  bulan berikutnya = jumlah potongan; bayaran lebih awal mengurangi bulan terdekat dulu) dan
  **Installments** = `activeInstallments()` (cicilan yang bulan terakhirnya belum lewat; "ke-n dari m"
  dihitung dari bulan tagihan, bukan dari pembayaran). Tidak disimpan.
Laporan pemasukan/pengeluaran (nanti) hanya memakai `income`/`expense`; `transfer` dan `debt_*` tidak ikut.

## Exclude (migrasi 13)

Dua tanda terpisah:

| Tanda | Contoh | Yang TIDAK ikut | Yang tetap |
| ----- | ------ | --------------- | ---------- |
| `wallets.exclude_from_total` | uang kantor, titipan | Total balance (Dashboard), Safe to spend (saldo + tagihan kartu kreditnya), net worth, uang tunai & tagihan kartu kredit di skor kesehatan | saldo dompet itu sendiri, dana darurat (kalau dompetnya target dana darurat) |
| `transactions.exclude_from_report` | beli HP dari tabungan, belanja kantor yang di-reimburse | `getIncomeExpense` (skor kesehatan, grafik batang), `getExpenseByCategory` (donut), budget terpakai, `sumIncomeExpense` (ringkasan bulan & total harian tab Transactions) | saldo dompet |

Hubungan keduanya: transaksi **baru** dari dompet yang di-exclude otomatis `exclude_from_report = 1`
(form transaksi, input cepat, bayar tagihan, hutang, split bill), tapi di form bisa dimatikan.
Jadi aturan laporan cukup satu: lihat `exclude_from_report` di transaksinya saja.

Tidak terpengaruh: deteksi kartu "Payday?" (`getLastSalaryAt`) tetap menghitung gaji yang di-exclude.

