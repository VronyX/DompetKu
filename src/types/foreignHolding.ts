// Valas yang dipegang (Tahap 14), mis. "SGD 250,50 (tunai)". Cukup dipantau nilainya:
// bukan dompet, tidak punya transaksi. Nilai rupiahnya dihitung dari kurs (tidak disimpan).
export type ForeignHolding = {
  id: number;
  // Kode ISO 4217, mis. "SGD".
  currency: string;
  // Satuan terkecil (sen), INTEGER: SGD 250,50 = 25050.
  amount: number;
  // Keterangan bebas, mis. "Cash" / "Wise". null = tanpa keterangan.
  note: string | null;
};

// Kurs tersimpan untuk satu mata uang.
export type ExchangeRate = {
  // Harga 1 unit dalam rupiah (mis. 12345.67).
  idrPerUnit: number;
  // Tanggal kurs menurut sumbernya, "YYYY-MM-DD".
  rateDate: string;
};
