import type { SQLiteDatabase } from "expo-sqlite";

// Daftar migrasi, urut dari yang paling lama.
// Migrasi ke-1 ada di index 0, migrasi ke-2 di index 1, dan seterusnya.
//
// ATURAN PENTING: migrasi yang sudah pernah jalan di HP JANGAN PERNAH diubah.
// Kalau butuh perubahan skema (tambah kolom, tabel baru), TAMBAHKAN entri baru di akhir.
// Mirip "Migrations" di Entity Framework: tiap migrasi hanya jalan satu kali.
const migrations: string[] = [
  // 1: tabel dompet
  `
  CREATE TABLE wallets (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT    NOT NULL,
    type            TEXT    NOT NULL CHECK (type IN ('bank', 'ewallet', 'cash', 'credit_card')),
    initial_balance INTEGER NOT NULL DEFAULT 0,
    is_archived     INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- Nama dompet AKTIF tidak boleh kembar (huruf besar/kecil dianggap sama).
  -- Dompet yang diarsipkan boleh punya nama yang sama dengan dompet aktif.
  CREATE UNIQUE INDEX idx_wallets_active_name
    ON wallets (name COLLATE NOCASE)
    WHERE is_archived = 0;
  `,

  // 2: tabel transaksi
  // Kelima jenis transaksi dan kolom to_wallet_id sudah dimasukkan sekarang, walau form Tahap 5
  // baru memakai expense/income. Alasannya: di SQLite, CHECK tidak bisa diubah lewat ALTER TABLE;
  // kalau nanti mau ditambah, tabelnya harus dibuat ulang.
  `
  CREATE TABLE transactions (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    -- Dompet asal. RESTRICT = dompet tidak bisa benar-benar dihapus selama masih punya transaksi
    -- (di aplikasi kita hapus = arsip, jadi ini hanya pengaman).
    wallet_id    INTEGER NOT NULL REFERENCES wallets (id) ON DELETE RESTRICT,
    -- Dompet tujuan, hanya untuk transfer (Tahap 7). Selain transfer harus NULL.
    to_wallet_id INTEGER REFERENCES wallets (id) ON DELETE RESTRICT,
    type         TEXT    NOT NULL CHECK (type IN ('expense', 'income', 'transfer', 'debt_out', 'debt_in')),
    -- Selalu positif. Tanda +/- ditentukan oleh type, bukan oleh angkanya.
    amount       INTEGER NOT NULL CHECK (amount > 0),
    note         TEXT,
    -- Kapan transaksi terjadi (dipilih user). Beda dengan created_at = kapan dicatat.
    occurred_at  TEXT    NOT NULL,
    status       TEXT    NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'draft')),
    is_archived  INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT    NOT NULL DEFAULT (datetime('now')),

    -- Transfer WAJIB punya dompet tujuan; jenis lain TIDAK BOLEH punya.
    CHECK ((type = 'transfer') = (to_wallet_id IS NOT NULL)),
    -- Tidak boleh transfer ke dompet yang sama.
    CHECK (to_wallet_id IS NULL OR to_wallet_id <> wallet_id)
  );

  -- Index = "daftar isi" supaya pencarian cepat (sama seperti index di SQL Server).
  CREATE INDEX idx_transactions_wallet      ON transactions (wallet_id);
  CREATE INDEX idx_transactions_to_wallet   ON transactions (to_wallet_id);
  CREATE INDEX idx_transactions_occurred_at ON transactions (occurred_at);
  `,

  // 3: tabel kategori + kolom category_id di transaksi (Tahap 6)
  `
  CREATE TABLE categories (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    type        TEXT    NOT NULL CHECK (type IN ('expense', 'income')),
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- Nama kategori aktif tidak boleh kembar DALAM jenis yang sama.
  -- "Lainnya" boleh ada di pengeluaran dan di pemasukan sekaligus.
  CREATE UNIQUE INDEX idx_categories_active_name
    ON categories (type, name COLLATE NOCASE)
    WHERE is_archived = 0;

  -- Kategori bawaan (seed data, mirip HasData() di EF Core).
  -- Kamus kata kunci di src/lib/categorize.ts merujuk ke nama-nama ini.
  INSERT INTO categories (name, type) VALUES
    ('Makan & Minum', 'expense'),
    ('Transportasi',  'expense'),
    ('Belanja',       'expense'),
    ('Tagihan',       'expense'),
    ('Hiburan',       'expense'),
    ('Kesehatan',     'expense'),
    ('Pendidikan',    'expense'),
    ('Lainnya',       'expense'),
    ('Gaji',          'income'),
    ('Bonus',         'income'),
    ('Lainnya',       'income');

  -- Kolom baru di tabel lama. ADD COLUMN aman: baris lama otomatis berisi NULL ("tanpa kategori").
  -- (SQLite mengizinkan REFERENCES di ADD COLUMN asalkan default-nya NULL.)
  ALTER TABLE transactions
    ADD COLUMN category_id INTEGER REFERENCES categories (id) ON DELETE RESTRICT;

  CREATE INDEX idx_transactions_category ON transactions (category_id);
  `,

  // 4: info kartu kredit di tabel dompet (Tahap 7)
  // Tiga kolom ini hanya diisi untuk type = 'credit_card'; dompet lain selalu NULL.
  // Baris lama otomatis berisi NULL, jadi kartu kredit lama tinggal dilengkapi lewat halaman Ubah.
  // CHECK boleh dipakai di ADD COLUMN; "IS NULL OR ..." supaya NULL tetap diizinkan.
  `
  ALTER TABLE wallets
    ADD COLUMN credit_limit INTEGER CHECK (credit_limit IS NULL OR credit_limit > 0);
  ALTER TABLE wallets
    ADD COLUMN statement_day INTEGER CHECK (statement_day IS NULL OR statement_day BETWEEN 1 AND 31);
  ALTER TABLE wallets
    ADD COLUMN due_day INTEGER CHECK (due_day IS NULL OR due_day BETWEEN 1 AND 31);
  `,

  // 5: pengaturan, tagihan rutin, dan penghubung transaksi -> tagihan (Tahap 8)
  `
  -- Pengaturan aplikasi sebagai pasangan key -> value (mirip appsettings.json, tapi di database
  -- supaya ikut ter-backup). Value selalu TEXT; kode yang membaca mengubahnya ke angka bila perlu.
  -- Contoh: ('payday', '25') = gajian tiap tanggal 25.
  CREATE TABLE settings (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Tagihan yang datang tiap bulan (kos, listrik, Netflix, ...).
  -- Status "sudah dibayar" TIDAK disimpan di sini; dihitung dari transaksi yang terhubung.
  CREATE TABLE recurring_bills (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    -- Perkiraan nominal per bulan (rupiah).
    amount      INTEGER NOT NULL CHECK (amount > 0),
    -- Tanggal jatuh tempo tiap bulan.
    due_day     INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 31),
    -- Biasanya dibayar dari dompet mana.
    wallet_id   INTEGER NOT NULL REFERENCES wallets (id) ON DELETE RESTRICT,
    category_id INTEGER REFERENCES categories (id) ON DELETE RESTRICT,
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- Transaksi pembayaran tagihan: tagihan mana, dan untuk bulan apa ("YYYY-MM").
  -- Bulannya disimpan terpisah dari occurred_at supaya bayar lebih awal / terlambat tetap
  -- tercatat untuk bulan yang benar. Keduanya diisi bersamaan atau NULL bersamaan (diatur kode).
  ALTER TABLE transactions
    ADD COLUMN recurring_bill_id INTEGER REFERENCES recurring_bills (id) ON DELETE RESTRICT;
  ALTER TABLE transactions
    ADD COLUMN bill_period TEXT
      CHECK (bill_period IS NULL OR bill_period GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]');

  CREATE INDEX idx_transactions_recurring_bill ON transactions (recurring_bill_id);
  `,

  // 6: hutang & piutang (Tahap 9)
  `
  -- Satu baris = satu catatan hutang/piutang dengan satu orang.
  -- Sengaja TANPA kolom nominal/sisa: semuanya dihitung dari transaksi yang terhubung
  -- (sama seperti saldo dompet). Lihat getAllDebts() di src/db/debts.ts.
  --   receivable = piutang: orang lain berhutang ke saya (saya meminjamkan / menalangi)
  --   payable    = hutang: saya berhutang ke orang lain (saya meminjam)
  CREATE TABLE debts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    person_name TEXT    NOT NULL,
    direction   TEXT    NOT NULL CHECK (direction IN ('receivable', 'payable')),
    note        TEXT,
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- Transaksi debt_out / debt_in menunjuk ke hutang mana. Jenis lain selalu NULL (diatur kode).
  ALTER TABLE transactions
    ADD COLUMN debt_id INTEGER REFERENCES debts (id) ON DELETE RESTRICT;

  CREATE INDEX idx_transactions_debt ON transactions (debt_id);
  `,

  // 7: sisa hutang yang diikhlaskan / dibebaskan (Tahap 9)
  // Bukan transaksi, karena memang tidak ada uang yang berpindah; cukup angka di catatan hutang.
  // sisa = pokok - dibayar - forgiven_amount. Baris lama otomatis 0.
  `
  ALTER TABLE debts
    ADD COLUMN forgiven_amount INTEGER NOT NULL DEFAULT 0 CHECK (forgiven_amount >= 0);
  `,

  // 8: budget per kategori pengeluaran (Tahap 10a)
  `
  -- Satu baris = batas belanja satu kategori per periode (siklus gajian).
  -- Sengaja TANPA kolom "terpakai": dihitung dari transaksi (lihat getActiveBudgets()).
  CREATE TABLE budgets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    -- Hanya kategori jenis 'expense' (diatur oleh form, bukan CHECK).
    category_id INTEGER NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
    -- Batas per periode (rupiah).
    amount      INTEGER NOT NULL CHECK (amount > 0),
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- Satu kategori hanya boleh punya satu budget aktif. Budget yang diarsipkan tidak ikut dicek.
  CREATE UNIQUE INDEX idx_budgets_active_category ON budgets (category_id) WHERE is_archived = 0;
  `,

  // 9: target tabungan (Tahap 10b)
  `
  -- Satu target = satu dompet tabungan. Uang terkumpul = saldo dompet itu (dihitung, tidak disimpan),
  -- jadi menabung cukup dicatat sebagai transfer ke dompet tersebut.
  CREATE TABLE savings_goals (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    target_amount INTEGER NOT NULL CHECK (target_amount > 0),
    -- Tanggal target (tanggal lokal "YYYY-MM-DD", tanpa jam). NULL = tanpa tenggat.
    target_date   TEXT
      CHECK (target_date IS NULL OR target_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    wallet_id     INTEGER NOT NULL REFERENCES wallets (id) ON DELETE RESTRICT,
    is_archived   INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- Satu dompet hanya untuk satu target aktif (kalau dua target berbagi dompet,
  -- saldonya akan terhitung dua kali).
  CREATE UNIQUE INDEX idx_savings_goals_active_wallet ON savings_goals (wallet_id)
    WHERE is_archived = 0;
  `,

  // 10: tanda "dana darurat" di target tabungan (Tahap 10b/10d)
  // Skor kesehatan memakai saldo dompet target ini sebagai dana darurat. Baris lama otomatis 0.
  `
  ALTER TABLE savings_goals
    ADD COLUMN is_emergency_fund INTEGER NOT NULL DEFAULT 0 CHECK (is_emergency_fund IN (0, 1));

  -- Maksimal satu target aktif yang ditandai dana darurat. Index hanya berisi baris yang
  -- ditandai, jadi target biasa (0) boleh banyak.
  CREATE UNIQUE INDEX idx_savings_goals_active_emergency ON savings_goals (is_emergency_fund)
    WHERE is_archived = 0 AND is_emergency_fund = 1;
  `,

  // 11: ikon & warna kategori + nama kategori bawaan ke bahasa Inggris (UI-4)
  `
  -- icon  = nama ikon Ionicons. color = KUNCI warna (mis. 'orange'), hex-nya ada di tema.
  -- Sengaja tanpa CHECK untuk color: kunci yang tidak dikenal dibaca sebagai 'gray' oleh kode
  -- (toCategory), jadi menambah warna baru nanti tidak perlu membangun ulang tabel.
  ALTER TABLE categories ADD COLUMN icon  TEXT NOT NULL DEFAULT 'pricetag';
  ALTER TABLE categories ADD COLUMN color TEXT NOT NULL DEFAULT 'gray';

  -- Ganti nama kategori bawaan (dari migrasi 3). UPDATE, bukan hapus + buat baru,
  -- jadi id tetap sama dan transaksi/budget lama tetap terhubung lewat category_id.
  UPDATE categories SET name = 'Food & Drink',  icon = 'fast-food',           color = 'orange', updated_at = datetime('now') WHERE type = 'expense' AND name = 'Makan & Minum';
  UPDATE categories SET name = 'Transport',     icon = 'car',                 color = 'blue',   updated_at = datetime('now') WHERE type = 'expense' AND name = 'Transportasi';
  UPDATE categories SET name = 'Shopping',      icon = 'bag-handle',          color = 'pink',   updated_at = datetime('now') WHERE type = 'expense' AND name = 'Belanja';
  UPDATE categories SET name = 'Bills',         icon = 'receipt',             color = 'yellow', updated_at = datetime('now') WHERE type = 'expense' AND name = 'Tagihan';
  UPDATE categories SET name = 'Entertainment', icon = 'game-controller',     color = 'purple', updated_at = datetime('now') WHERE type = 'expense' AND name = 'Hiburan';
  UPDATE categories SET name = 'Health',        icon = 'medkit',              color = 'red',    updated_at = datetime('now') WHERE type = 'expense' AND name = 'Kesehatan';
  UPDATE categories SET name = 'Education',     icon = 'school',              color = 'teal',   updated_at = datetime('now') WHERE type = 'expense' AND name = 'Pendidikan';
  UPDATE categories SET name = 'Other',         icon = 'ellipsis-horizontal', color = 'gray',   updated_at = datetime('now') WHERE type = 'expense' AND name = 'Lainnya';
  UPDATE categories SET name = 'Salary',        icon = 'cash',                color = 'green',  updated_at = datetime('now') WHERE type = 'income'  AND name = 'Gaji';
  UPDATE categories SET                         icon = 'gift',                color = 'teal',   updated_at = datetime('now') WHERE type = 'income'  AND name = 'Bonus';
  UPDATE categories SET name = 'Other',         icon = 'ellipsis-horizontal', color = 'gray',   updated_at = datetime('now') WHERE type = 'income'  AND name = 'Lainnya';
  `,

  // 12: kategori bawaan tambahan + urutan tampil (sort_order)
  `
  -- Urutan di grid kategori. Tanpa kolom ini urutannya = id, jadi kategori baru akan muncul
  -- SETELAH "Other". Angkanya loncat 10-an supaya nanti bisa menyisipkan kategori di tengah.
  -- 999 = selalu paling akhir ("Other").
  ALTER TABLE categories ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 500;

  -- Kategori lama: beri urutan (dicari lewat nama hasil migrasi 11).
  UPDATE categories SET sort_order = 10  WHERE type = 'expense' AND name = 'Food & Drink';
  UPDATE categories SET sort_order = 30  WHERE type = 'expense' AND name = 'Transport';
  UPDATE categories SET sort_order = 40  WHERE type = 'expense' AND name = 'Shopping';
  UPDATE categories SET sort_order = 60  WHERE type = 'expense' AND name = 'Bills';
  UPDATE categories SET sort_order = 90  WHERE type = 'expense' AND name = 'Entertainment';
  UPDATE categories SET sort_order = 100 WHERE type = 'expense' AND name = 'Health';
  UPDATE categories SET sort_order = 120 WHERE type = 'expense' AND name = 'Education';
  UPDATE categories SET sort_order = 999 WHERE type = 'expense' AND name = 'Other';
  UPDATE categories SET sort_order = 10  WHERE type = 'income'  AND name = 'Salary';
  UPDATE categories SET sort_order = 20  WHERE type = 'income'  AND name = 'Bonus';
  UPDATE categories SET sort_order = 999 WHERE type = 'income'  AND name = 'Other';

  -- Kategori baru. Kamus kata kuncinya ada di src/lib/categorize.ts.
  INSERT INTO categories (name, type, icon, color, sort_order) VALUES
    ('Groceries',         'expense', 'cart',             'lime',   20),
    ('Housing',           'expense', 'home',             'brown',  50),
    ('Phone & Internet',  'expense', 'wifi',             'cyan',   70),
    ('Subscriptions',     'expense', 'repeat',           'indigo', 80),
    ('Personal Care',     'expense', 'cut',              'pink',   110),
    ('Family',            'expense', 'people',           'green',  130),
    ('Gifts & Donations', 'expense', 'heart',            'red',    140),
    ('Travel',            'expense', 'airplane',         'cyan',   150),
    ('Sports',            'expense', 'barbell',          'lime',   160),
    ('Freelance',         'income',  'briefcase',        'indigo', 30),
    ('Investment',        'income',  'trending-up',      'blue',   40),
    ('Gift',              'income',  'sparkles',         'pink',   50),
    ('Refund',            'income',  'return-down-back', 'cyan',   60);
  `,

  // 13: "exclude" untuk dompet & transaksi
  // Baris lama otomatis 0 (= ikut dihitung seperti sebelumnya).
  `
  -- Dompet yang saldonya TIDAK dijumlahkan ke total (Total balance, Safe to spend, net worth,
  -- skor kesehatan), mis. uang kantor / titipan. Saldonya sendiri tetap dihitung & ditampilkan.
  ALTER TABLE wallets
    ADD COLUMN exclude_from_total INTEGER NOT NULL DEFAULT 0 CHECK (exclude_from_total IN (0, 1));

  -- Transaksi pemasukan/pengeluaran yang TIDAK ikut laporan (ringkasan, grafik, budget, skor).
  -- Saldo dompet TETAP berubah, karena uangnya memang keluar/masuk.
  -- Hanya berarti untuk 'expense' / 'income' (transfer & hutang memang tidak masuk laporan);
  -- untuk jenis lain kode selalu menyimpan 0.
  ALTER TABLE transactions
    ADD COLUMN exclude_from_report INTEGER NOT NULL DEFAULT 0 CHECK (exclude_from_report IN (0, 1));
  `,

  // 14: urutan tampil dompet (diatur user lewat halaman "Reorder wallets")
  `
  -- Sebelumnya dompet diurutkan berdasarkan id (= urutan dibuat).
  -- Dompet lama diberi sort_order = id, supaya urutannya tidak berubah setelah migrasi.
  ALTER TABLE wallets ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
  UPDATE wallets SET sort_order = id;
  `,

  // 15: biaya (fee) transfer
  `
  -- Fee transfer dicatat sebagai baris 'expense' TERPISAH dari dompet asal, dan baris itu
  -- menunjuk ke transfernya lewat fee_for_id. Jadi rumus saldo tidak berubah, dan fee otomatis
  -- ikut laporan pengeluaran. Transaksi biasa: NULL.
  ALTER TABLE transactions
    ADD COLUMN fee_for_id INTEGER REFERENCES transactions(id) ON DELETE RESTRICT;
  CREATE INDEX idx_transactions_fee_for ON transactions(fee_for_id);

  -- Kategori untuk fee (biaya admin, BI-FAST, dll.). Sebelum "Other" (999).
  INSERT INTO categories (name, type, icon, color, sort_order) VALUES
    ('Fees', 'expense', 'card', 'gray', 170);
  `,

  // 16: valas yang dipantau + cache kurs (Tahap 14)
  `
  -- Valas yang SAYA PEGANG, cukup dipantau nilainya (bukan dompet: tidak ada transaksi valas).
  -- Jumlahnya langsung diubah lewat form. Jadi tidak ikut Safe to spend, budget, atau laporan.
  -- amount = SATUAN TERKECIL (sen), INTEGER: SGD 250,50 disimpan 25050. Sama seperti rupiah,
  -- uang tidak pernah disimpan sebagai float. Semua mata uang dikali 100, termasuk JPY.
  -- Mata uang yang sama boleh lebih dari satu baris (mis. "SGD tunai" dan "SGD di Wise").
  CREATE TABLE foreign_holdings (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    -- Kode ISO 4217 huruf besar, mis. 'SGD'.
    currency    TEXT    NOT NULL CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
    amount      INTEGER NOT NULL CHECK (amount >= 0),
    note        TEXT,
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  -- Cache kurs terakhir dari internet, supaya nilai valas tetap tampil saat offline.
  -- Satu baris per mata uang; setiap refresh menimpa barisnya.
  -- idr_per_unit = harga 1 unit dalam rupiah (mis. 1 SGD = 12345.67). REAL boleh di sini karena
  -- ini KURS, bukan nominal uang; hasil konversinya dibulatkan ke rupiah INTEGER oleh kode.
  CREATE TABLE exchange_rates (
    currency     TEXT PRIMARY KEY CHECK (currency GLOB '[A-Z][A-Z][A-Z]'),
    idr_per_unit REAL NOT NULL CHECK (idr_per_unit > 0),
    -- Tanggal kurs menurut sumbernya ("YYYY-MM-DD").
    rate_date    TEXT NOT NULL,
    -- Kapan kita mengambilnya (ISO). Dipakai untuk menentukan perlu refresh atau belum.
    fetched_at   TEXT NOT NULL
  );
  `,

  // 17: belanja kartu kredit / paylater: masuk tagihan bulan apa + cicilan
  `
  -- Bulan JATUH TEMPO tagihan pertama yang memuat belanja ini ("YYYY-MM"), mis. '2027-01' =
  -- tagihan yang jatuh tempo Januari 2027. Hanya diisi untuk 'expense' dari dompet credit_card
  -- (diatur kode). NULL = transaksi lama / bukan belanja kartu = ikut tagihan terdekat,
  -- jadi hitungan lama tidak berubah.
  -- (Beda dengan bill_period dari migrasi 5: itu periode TAGIHAN RUTIN yang dibayar.)
  ALTER TABLE transactions
    ADD COLUMN bill_month TEXT
      CHECK (bill_month IS NULL OR bill_month GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]');

  -- Dicicil berapa bulan. 1 = tidak dicicil. Mis. 3 = nominal dibagi ke 3 tagihan berturut-turut
  -- mulai bill_month. Nominal transaksi tetap TOTAL (saldo kartu langsung berkurang semuanya).
  ALTER TABLE transactions
    ADD COLUMN installment_months INTEGER NOT NULL DEFAULT 1
      CHECK (installment_months BETWEEN 1 AND 36);
  `,
];

// Versi skema terbaru = jumlah migrasi. Dipakai restore backup (Tahap 12c) untuk menolak backup
// dari versi aplikasi yang lebih baru (skemanya tidak dikenal oleh kode ini).
export const LATEST_DB_VERSION = migrations.length;

// Dipanggil oleh <SQLiteProvider onInit={...}> setiap kali aplikasi dibuka,
// SEBELUM halaman mana pun tampil.
export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  // Pengaturan koneksi (bukan bagian skema), jadi dijalankan setiap kali buka.
  // WAL = mode jurnal yang lebih cepat & aman. foreign_keys = ON wajib di-set per koneksi di SQLite.
  await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

  // user_version = angka yang disimpan di dalam file database. Kita pakai sebagai
  // "sudah sampai migrasi ke berapa". Database baru nilainya 0.
  const row = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  const currentVersion = row?.user_version ?? 0;

  for (let version = currentVersion + 1; version <= migrations.length; version++) {
    // Satu migrasi = satu transaksi. Kalau gagal di tengah, semuanya dibatalkan
    // dan user_version tidak naik, jadi akan dicoba lagi saat aplikasi dibuka berikutnya.
    await db.withTransactionAsync(async () => {
      await db.execAsync(migrations[version - 1]);
      // PRAGMA tidak bisa memakai parameter "?", jadi angkanya ditulis langsung.
      // Aman, karena `version` berasal dari kode kita sendiri (bukan input user).
      await db.execAsync(`PRAGMA user_version = ${version}`);
    });
  }
}
