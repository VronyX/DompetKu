# Dompetku

> Aplikasi pencatat keuangan pribadi untuk Android: local-first, tanpa server, dan 100% gratis.

**Versi:** 1.2.0 · **Platform:** Android · **Package:** `com.vronyx.dompetku`

---

## Deskripsi

**Dompetku** adalah aplikasi pengelola keuangan pribadi yang membantu mencatat pemasukan, pengeluaran, transfer, hutang-piutang, dan tagihan dari semua dompet (rekening bank, e-wallet, uang tunai, dan kartu kredit) di satu tempat.

Semua data disimpan **di HP** (database SQLite), bukan di server. Data bisa di-backup ke **Google Drive** milik pengguna sendiri, jadi tetap aman kalau HP hilang atau diganti. Aplikasi ini tidak memakai server, iklan, atau layanan berbayar.

Pencatatan dibuat cepat: cukup ketik `kopi 25rb bca`, lalu aplikasi akan mengenali nominal, dompet, dan kategorinya sendiri.

### Prinsip utama

| Prinsip | Artinya |
| --- | --- |
| **Local-first** | Data ada di HP, bisa dipakai tanpa internet. |
| **Tanpa server** | Tidak ada akun Dompetku. Backup memakai Google Drive pengguna sendiri. |
| **Gratis** | Tidak ada langganan, iklan, atau layanan berbayar. |
| **Angka selalu akurat** | Saldo tidak disimpan, tapi selalu dihitung ulang dari saldo awal + semua transaksi. Nominal disimpan sebagai rupiah bulat (tanpa desimal). |
| **Aman dari salah hapus** | Data yang dihapus diarsipkan, bukan benar-benar dibuang. |

---

## Fitur

### 1. Dompet (Wallets)
- Empat jenis dompet: **Bank**, **E-wallet**, **Cash**, dan **Credit card**.
- Saldo setiap dompet dihitung otomatis dari saldo awal dan transaksinya.
- Dompet bisa dikecualikan dari total saldo (mis. rekening yang tidak dipakai sehari-hari).
- Urutan dompet bisa diatur sendiri (*Reorder wallets*).
- Tombol mata untuk **menyembunyikan saldo** di layar (berguna di tempat umum).

### 2. Transaksi
- Lima jenis transaksi: **Expense** (pengeluaran), **Income** (pemasukan), **Transfer** (pindah antar dompet), serta **Debt out / Debt in** (uang keluar/masuk untuk hutang-piutang).
- Transfer bisa disertai **biaya admin** yang otomatis tercatat sebagai pengeluaran.
- Transaksi bisa dikecualikan dari laporan (saldo tetap berubah, tapi tidak masuk grafik pemasukan/pengeluaran).
- Halaman **Transactions** menampilkan semua transaksi per bulan, dikelompokkan per hari. Geser kiri/kanan untuk pindah bulan.
- Form cepat dengan grid ikon kategori, dan dompet yang terakhir dipakai langsung terpilih.

### 3. Input Cepat (Quick Input)
- Tulis transaksi dalam satu baris dengan gaya bahasa sehari-hari, misalnya:
  - `kopi 25rb bca` → pengeluaran Rp25.000 dari BCA, kategori *Food & Drink*
  - `gaji 8,5jt` → pemasukan Rp8.500.000
- Mengerti singkatan nominal Indonesia: `rb`, `ribu`, `k`, `jt`, `juta`, `25.000`, `1,5jt`, `rp25rb`.
- **Kategori otomatis**: ditebak dari riwayat transaksi sebelumnya, lalu dari kamus kata kunci (mis. "gojek" → *Transport*, "listrik" → *Bills*, "netflix" → *Subscriptions*).

### 4. Kartu Kredit
- Atur **limit**, **tanggal cetak tagihan**, dan **tanggal jatuh tempo**.
- Menampilkan total tagihan, sisa limit, dan sisa hari menuju jatuh tempo.
- Bayar tagihan kartu kredit dicatat sebagai **transfer** dari rekening bank, bukan pengeluaran, supaya belanja tidak terhitung dua kali.

### 5. Aman Dibelanjakan (Safe to Spend)
- Menghitung **berapa uang yang aman dipakai sampai gajian berikutnya**, setelah dikurangi tagihan yang akan jatuh tempo sebelum gajian.
- Menampilkan juga jatah **per hari**.
- Mendukung gaji yang **diundur** (mis. gaji dirapel ke tanggal lain) tanpa merusak hitungan.
- Tabungan untuk target tidak ikut dihitung sebagai uang yang boleh dibelanjakan.

### 6. Gaji (Salary)
- Atur tanggal gajian dan nominal gaji bulanan.
- Muncul pengingat **"Gaji masuk"** di beranda pada awal siklus gajian kalau gaji belum dicatat.

### 7. Tagihan Rutin (Bills)
- Catat tagihan bulanan: kos, listrik, internet, langganan, cicilan, dan lainnya.
- Lihat tagihan mana yang sudah dan belum dibayar bulan ini, lalu bayar langsung dari aplikasi.

### 8. Pengingat Tagihan (Bill Reminders)
- Notifikasi lokal (tanpa server) untuk tagihan rutin dan jatuh tempo kartu kredit.
- Pilih kapan diingatkan: **hari H**, **1 hari sebelumnya**, atau **3 hari sebelumnya**, pukul 08.00.

### 9. Split Bill
- Bagi tagihan makan atau patungan dengan teman: bagi rata atau atur nominal per orang.
- Hanya **bagian sendiri** yang dicatat sebagai pengeluaran. Bagian teman otomatis menjadi **piutang**.
- **Split by item** (fitur dari aplikasi SplitYuk yang digabung ke Dompetku): foto atau pilih struk, item terbaca otomatis, lalu pilih siapa makan apa (bisa dibagi beberapa porsi). Pajak, service, dan diskon dibagi sesuai porsi. Ringkasannya bisa dibagikan ke WhatsApp dan disimpan sebagai pengeluaran + piutang.
- Struk dibaca dengan **AI (Groq, gratis)** kalau API key Groq diisi di Settings (key disimpan terenkripsi di HP, tidak ikut backup). Tanpa key, atau kalau AI gagal / tidak ada internet, struk dibaca **di HP** dengan ML Kit (kurang akurat). Hasil scan selalu bisa dikoreksi sebelum lanjut.

### 10. Hutang & Piutang (Debts)
- Catat **hutang** (saya meminjam) dan **piutang** (orang lain berhutang ke saya).
- Pelunasan bisa **dicicil**. Sisa hutang dihitung otomatis.
- Kalau dibayar **lebih**, kelebihannya bisa dicatat sebagai pemasukan/pengeluaran, atau sebagai hutang baru ke arah sebaliknya.
- Sisa hutang bisa **diikhlaskan** (*forgive*) tanpa ada uang yang berpindah.

### 11. Budget
- Batas belanja per **kategori pengeluaran**.
- Periode budget mengikuti **siklus gajian** (atau bulan kalender kalau tanggal gajian belum diatur).
- Progress bar menunjukkan berapa yang sudah terpakai dari batasnya.

### 12. Target Tabungan (Savings Goals)
- Buat target, mis. "Liburan Bali Rp5 juta, Juni 2027".
- Setiap target terhubung ke satu dompet tabungan, dan progresnya mengikuti saldo dompet itu.
- Satu target bisa ditandai sebagai **dana darurat** (*emergency fund*).

### 13. Skor Kesehatan Keuangan (Financial Health)
- Skor **0–100** dari beberapa komponen:

  | Komponen | Bobot |
  | --- | --- |
  | Savings rate (persentase uang yang ditabung) | 20% |
  | Emergency fund (dana darurat) | 20% |
  | Bills coverage until payday (tagihan tertutup sampai gajian) | 20% |
  | Debt (rasio hutang) | 15% |
  | Bills on time (tagihan dibayar tepat waktu) | 15% |
  | Budget discipline (disiplin budget) | 10% |

- Komponen yang datanya belum ada tidak dihitung, jadi skor tidak turun hanya karena sebuah fitur belum dipakai.
- Menampilkan juga **kekayaan bersih** (*net worth*).

### 14. Kalkulator Average Down Saham
- Untuk investor saham BEI (1 lot = 100 lembar).
- Simulasi pembelian tambahan, hitung jumlah lot untuk mencapai harga rata-rata target, rencana beli bertahap, dan **titik impas (BEP) setelah fee**.
- Fee broker bisa diatur (default: beli 0,15%, jual 0,25%).
- Ini hanya kalkulator: tidak melacak portofolio. Rekening RDN dicatat sebagai dompet biasa.

### 15. Dashboard & Grafik
- Total saldo, kartu *Safe to Spend*, ringkasan skor kesehatan dan budget, serta daftar dompet.
- **Grafik donat** pengeluaran per kategori.
- **Grafik batang** pemasukan vs pengeluaran selama 6 bulan terakhir.
- Tombol menu cepat (FAB) untuk membuka Budgets, Bills, Split bill, Debts, Goals, Health, Foreign currency, Average down, dan Settings.

### 16. Backup ke Google Drive
- Dibuka dari halaman **Settings** (kartu "Backup", menampilkan waktu backup terakhir).
- Login dengan akun Google. Backup disimpan di folder khusus aplikasi di Drive pengguna, sehingga tidak tercampur dengan file lain.
- **Back up now**, simpan **5 backup terakhir**, dan **restore** dari backup yang dipilih.
- **Auto backup**: Off / Daily / Weekly (default) / Monthly, dicek setiap aplikasi dibuka.
- **Export** file backup lewat menu share Android (bisa dibuka di laptop dengan *DB Browser for SQLite*).

### 17. Kunci Aplikasi (App Lock)
- Buka aplikasi dengan **sidik jari**, atau PIN/pola HP sebagai cadangan.
- Aplikasi terkunci lagi setelah **60 detik** berada di background.
- Aman: HP tanpa kunci layar tidak akan pernah terkunci di luar aplikasi.

### 18. Tampilan
- Desain **minimalis gelap** dengan aksen biru kalem, tidak mencolok dan tidak pucat.
- **Mode gelap/terang** mengikuti pengaturan HP.
- Ikon dan warna per kategori, serta warna berbeda untuk setiap jenis transaksi.
- Keyboard tidak menutupi kolom input, dan tombol form tetap di bawah layar.

---

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Framework | Expo + React Native + TypeScript |
| Navigasi | Expo Router (file-based routing, bottom tabs) |
| Database | SQLite (`expo-sqlite`) dengan migrasi berversi |
| Grafik | `react-native-svg` (dibuat sendiri, tanpa library chart) |
| Backup | Google Sign-In + Google Drive API (`appDataFolder`) |
| Keamanan | `expo-local-authentication` |
| Notifikasi | `expo-notifications` (notifikasi lokal) |
| Scan struk | `expo-image-picker`, `expo-image-manipulator`, Groq API (AI), ML Kit lewat modul lokal `modules/receipt-ocr`, `expo-secure-store` (API key) |
| Testing | Jest (unit test untuk semua logika perhitungan di `src/lib/`) |

---

## Rencana Berikutnya

- Belum ada rencana baru.

---

*Detail struktur database ada di [DATABASE.md](DATABASE.md).*
