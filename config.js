/* KONFIGURASI PETA POSYANDU SINGKAWANG 2026
   1) Tempel URL CSV Google Sheets yang sudah di-Publish to web pada SHEET_CSV_URL.
   2) Kosongkan URL untuk menggunakan data contoh lokal (data/data_posyandu_contoh.csv).
*/
window.APP_CONFIG = {
  APP_TITLE: "Peta Posyandu Kota Singkawang",
  YEAR: 2026,
  GEOJSON_URL: "./data/kelurahan_singkawang.geojson",
  SAMPLE_CSV_URL: "./data/data_posyandu_contoh.csv",
  SHEET_CSV_URL: "https://drive.google.com/file/d/16x8enLIGn9hRFJ5xQRnAb1DhViRPEV2X/view?usp=sharing", // contoh: https://docs.google.com/spreadsheets/d/e/....../pub?output=csv
  REFRESH_MINUTES: 15
};
