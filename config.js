/* KONFIGURASI PETA POSYANDU SINGKAWANG 2026
   1) Tempel URL CSV Google Sheets yang sudah di-Publish to web pada SHEET_CSV_URL.
   2) Kosongkan URL untuk menggunakan data contoh lokal (data/data_posyandu_contoh.csv).
*/
window.APP_CONFIG = {
  APP_TITLE: "Peta Posyandu Kota Singkawang",
  YEAR: 2026,
  GEOJSON_URL: "./data/kelurahan_singkawang.geojson",
  SAMPLE_CSV_URL: "./data/data_posyandu_contoh.csv",
  SHEET_CSV_URL: "https://docs.google.com/spreadsheets/d/1qnKgPYlLgkTw8ac5n0wEjzfie6m3vg-Mc416Q4IrV84/edit?usp=sharing", // contoh: https://docs.google.com/spreadsheets/d/e/....../pub?output=csv
  REFRESH_MINUTES: 15
};
