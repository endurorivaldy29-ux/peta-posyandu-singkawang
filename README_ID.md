# Peta Posyandu Kota Singkawang 2026

Paket prototipe dashboard web mandiri: peta poligon 26 kelurahan, klik untuk sorotan dan panel detail, filter bulan, kartu indikator, grafik tren, dan tabel rekap.

## Isi paket
- `index.html` — halaman dashboard
- `styles.css` — tampilan responsif
- `app.js` — logika peta, filter, rekap, dan grafik
- `config.js` — konfigurasi URL Google Sheets
- `data/kelurahan_singkawang.geojson` — batas 26 kelurahan
- `data/data_posyandu_contoh.csv` — data contoh dari berkas yang diberikan
- `data/validasi_sumber.json` — hasil validasi kode kelurahan

## Hasil pemeriksaan berkas sumber
{
  "jumlah_poligon": 26,
  "jumlah_baris_data": 1728,
  "jumlah_kode_kelurahan_data": 26,
  "bulan_tersedia": [
    1,
    2,
    3,
    4,
    5,
    6,
    7,
    8,
    9,
    10
  ],
  "kode_data_tidak_ada_di_geojson": [],
  "kode_geojson_tanpa_data": [],
  "kolom": [
    "kode_desa",
    "Kecamatan",
    "Puskesmas",
    "Kelurahan",
    "Posyandu",
    "Tahun",
    "Bulan",
    "Ditimbang",
    "Tidak_Ditimbang",
    "Stunting",
    "Gizi Kurang",
    "Gizi Buruk",
    "Pustu"
  ]
}

## A. Hubungkan Google Sheets (otomatis)
1. Buka Google Sheets dan unggah / buka data `00. Cakupan Posyandu.xlsx`.
2. Pastikan baris pertama adalah header. Kolom minimal: `kode_desa`, `Kecamatan`, `Kelurahan`, `Posyandu`, `Bulan`, `Ditimbang`, `Tidak_Ditimbang`, `Stunting`, `Gizi Kurang`, `Gizi Buruk`. Kolom `Tahun` opsional; bila tidak ada aplikasi memakai tahun 2026.
3. Pastikan data yang dipublikasikan hanya data agregat. Jangan publikasikan nama, NIK, nomor telepon, atau data individu.
4. Di Google Sheets pilih **File → Share → Publish to web**.
5. Pilih sheet yang berisi tabel Posyandu, format **Comma-separated values (.csv)**, lalu klik **Publish**.
6. Salin URL CSV yang diberikan Google.
7. Buka `config.js`, tempel URL pada `SHEET_CSV_URL` di antara tanda kutip. Contoh:
   `SHEET_CSV_URL: "https://docs.google.com/spreadsheets/d/e/....../pub?output=csv",`
8. Simpan file. Dashboard akan membaca Google Sheets saat dibuka dan memeriksa pembaruan tiap 15 menit.

**Penting:** Publish to web membuat data yang dipilih dapat diakses publik. Gunakan hanya data agregat/non-rahasia. Jika kebijakan Dinas Kesehatan melarang publikasi terbuka, jangan gunakan cara ini; kita perlu backend dengan autentikasi dan biaya/hosting tersendiri.

## B. Terbitkan gratis melalui GitHub Pages
1. Buat akun di https://github.com jika belum punya.
2. Buat repository baru, misalnya `peta-posyandu-singkawang`, pilih **Public**.
3. Unggah seluruh isi folder paket ini (bukan file ZIP-nya) ke root repository. Pastikan `index.html` berada di root.
4. Masuk ke **Settings → Pages**.
5. Pada **Build and deployment**, pilih **Deploy from a branch**.
6. Pilih branch `main`, folder `/ (root)`, lalu **Save**.
7. Tunggu proses selesai. GitHub akan menampilkan alamat situs, biasanya `https://USERNAME.github.io/peta-posyandu-singkawang/`.
8. Buka alamat tersebut untuk menguji peta.

GitHub Pages dapat dipakai untuk situs statis publik. Kuota dan ketentuan layanan dapat berubah; hindari mengunggah data pribadi/rahasia.

## C. Cara penggunaan
- Pilih bulan atau `Semua bulan`.
- Klik poligon kelurahan pada peta untuk memilih; klik lagi untuk membatalkan.
- Panel kanan, kartu indikator, grafik, dan tabel mengikuti kelurahan terpilih.
- Ubah indikator warna peta untuk mengubah pewarnaan poligon.
- Gunakan tombol `Tampilkan seluruh kota` untuk menghapus pilihan.

## Catatan interpretasi data
- `Semua bulan` menjumlahkan baris bulanan yang tersedia. Ini bukan jumlah balita unik sepanjang tahun.
- Untuk membaca capaian bulanan, pilih satu bulan.
- Jumlah Posyandu dihitung sebagai nama Posyandu unik dalam kelurahan/periode yang terpilih.
- Nilai Pustu tidak dijumlahkan karena dapat berulang pada banyak baris.
- Pastikan definisi indikator dan cara pencatatannya konsisten dengan sumber resmi sebelum dashboard dipakai sebagai laporan kinerja.

## D. Catatan teknis
- Peta memakai Leaflet, basemap CARTO/OSM, PapaParse, dan Chart.js melalui CDN; diperlukan koneksi internet.
- Data Sheets dibaca sebagai CSV publik dari browser. Tidak ada server aplikasi atau login pada versi prototipe ini.
- Pencocokan poligon dan data menggunakan `kode_desa`.
- Jika Google Sheets mengubah urutan kolom, aplikasi tetap membaca berdasarkan nama header; jangan ubah nama header yang disebutkan di atas.
