// Halaman kosong untuk tab "+" di tengah. Tidak pernah tampil: tombol tab-nya diganti
// (tabBarButton di (tabs)/_layout.tsx) sehingga langsung membuka modal /add-transaction.
// File ini tetap wajib ada karena setiap Tabs.Screen harus punya file route.
export default function AddPlaceholder() {
  return null;
}
