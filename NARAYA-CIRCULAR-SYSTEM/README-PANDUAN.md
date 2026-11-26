# NARAYA CIRCULAR SYSTEM

**Connecting Agriculture, Food Supply & Sustainable Waste Management.**

Paket ini menambahkan frontend web statis yang dapat dibuka dengan VS Code Live Server ke backend PHP Native + PDO + MySQL dari ZIP sumber. Frontend tidak membutuhkan `npm install`, Vite, React, atau proses build.

## 1. Struktur folder

```text
NARAYA-CIRCULAR-SYSTEM/
├── frontend/
│   ├── index.html               # Buka file ini menggunakan Live Server
│   └── assets/
│       ├── css/styles.css
│       └── js/app.js
├── backend/
│   ├── app/                     # Controller dan core PHP dari proyek sumber
│   ├── config/
│   ├── database/
│   │   ├── schema.sql
│   │   └── seed.sql
│   ├── public/
│   │   ├── index.php
│   │   └── router.php
│   └── start-backend.bat
└── README-PANDUAN.md
```

## 2. Cara menjalankan di Windows (Live Server + XAMPP)

> **Penting:** Live Server hanya menjalankan frontend HTML/CSS/JavaScript. PHP REST API dan MySQL tetap harus berjalan agar login dan penyimpanan data berfungsi. Karena itu, jalankan Live Server dan backend PHP bersamaan.

### Langkah A — Siapkan database

1. Ekstrak ZIP ke folder yang mudah ditemukan, misalnya `D:\Project\NARAYA-CIRCULAR-SYSTEM`.
2. Buka XAMPP Control Panel, lalu klik **Start** pada **MySQL**.
3. Buka `http://localhost/phpmyadmin`.
4. Pilih tab **Import** dan impor `backend/database/schema.sql`.
5. Setelah selesai, impor `backend/database/seed.sql`.

Database yang digunakan tetap bernama **`naraya_circular`**.

**Catatan keamanan data:** file `schema.sql` di paket ini memakai `CREATE TABLE IF NOT EXISTS` dan tidak menjalankan `DROP TABLE`. File `seed.sql` menyiapkan empat akun demo dan contoh produk. Jalankan seed hanya pada database pengembangan karena seed memperbarui password akun demo menjadi `password`.

### Langkah B — Jalankan backend PHP

1. Pastikan MySQL masih berjalan.
2. Buka folder `backend`.
3. Klik dua kali file **`start-backend.bat`**.
4. Biarkan jendela Command Prompt tetap terbuka.
5. Tes API dengan membuka alamat berikut di Chrome: `http://127.0.0.1:8000/api/health`.
6. Jika berhasil, browser menampilkan respons JSON dengan status `ok`.

File BAT otomatis menggunakan `C:\xampp\php\php.exe` bila tersedia. Jika PHP berada di lokasi lain, pastikan perintah `php` tersedia di PATH Windows atau sesuaikan path `PHP_EXE` pada `start-backend.bat`.

### Langkah C — Jalankan frontend melalui Live Server

1. Buka folder `NARAYA-CIRCULAR-SYSTEM` di Visual Studio Code.
2. Buka `frontend/index.html`.
3. Klik kanan pada editor, pilih **Open with Live Server**.
4. Halaman login Naraya Circular akan terbuka di browser (biasanya `http://127.0.0.1:5500/frontend/index.html`).
5. Login menggunakan salah satu akun demo di bawah.

**Setiap kali menggunakan aplikasi:** nyalakan MySQL, jalankan `backend/start-backend.bat`, lalu buka `frontend/index.html` melalui Live Server.

## 3. Akun demo

Semua akun menggunakan password: **`password`**.

| Organisasi | Email | Password |
|---|---|---|
| Super Admin | `admin@naraya.test` | `password` |
| Naraya Farm | `farm@naraya.test` | `password` |
| Kekancan Group | `kekancan@naraya.test` | `password` |
| Rumah Kompos | `compost@naraya.test` | `password` |

Super Admin dapat mengakses seluruh modul yang tersedia pada API. Kekancan Group tetap memakai role teknis `hotel_admin` dan slug kompatibilitas `hotel-kencana` pada backend/database sumber; nama yang tampil pada aplikasi adalah **Kekancan Group**. Hotel berperan sebagai tujuan pemenuhan kebutuhan pangan, bukan akun organisasi keempat.

## 4. Modul yang sudah terhubung ke API

- Autentikasi Bearer Token dan empat akun demo.
- Dashboard sesuai organisasi dan dashboard global Super Admin.
- Katalog produk dan pengelolaan stok (CRUD mengikuti endpoint yang tersedia).
- Pengadaan/pesanan dari Kekancan Group ke Naraya Farm, detail pesanan, dan pembaruan status oleh Farm/Admin.
- Pencatatan pengiriman limbah dan pembaruan status oleh Rumah Kompos/Admin.
- Batch produksi kompos dan pembaruan status.
- Pencatatan distribusi kompos.
- Circular Economy Monitoring untuk Super Admin.
- Ringkasan laporan dan ekspor CSV.

Tampilan mengambil data dari REST API. Jika tabel belum memiliki data, aplikasi menampilkan empty state, bukan mengarang statistik transaksi.

## 5. Batasan dari backend sumber

ZIP awal yang diberikan berisi backend MVP, belum memiliki frontend dan belum memiliki semua modul pada master requirement. Paket ini membangun frontend yang terhubung ke endpoint yang memang tersedia, tetapi belum mengklaim fitur yang belum didukung database/API. Secara khusus:

- Belum ada modul penjualan hotel yang terpisah dari pengadaan Naraya Farm–Kekancan Group.
- Belum ada tabel/endpoint produksi pertanian per periode.
- Belum ada relasi langsung antara shipment limbah dan batch kompos; persentase pemanfaatan limbah aktual belum dapat dihitung secara valid.
- Belum tersedia API untuk manajemen pengguna, notification center, activity log, riwayat perubahan status, serta laporan PDF.
- Perubahan stok otomatis saat pesanan diproses belum diterapkan oleh API sumber.

Bagian-bagian tersebut memerlukan pengembangan backend dan migrasi database lanjutan, bukan sekadar tampilan frontend. Data produksi atau rasio circularity tidak ditampilkan sebagai angka aktual tanpa sumber yang memadai.

## 6. Troubleshooting

**Status API offline di halaman login**
- Pastikan jendela `start-backend.bat` masih terbuka.
- Buka `http://127.0.0.1:8000/api/health`.
- Pastikan port `8000` tidak sedang dipakai aplikasi lain.

**Database connection error**
- Pastikan MySQL berstatus Running di XAMPP.
- Pastikan database `naraya_circular` dan tabelnya sudah diimpor.
- Pengaturan default ada di `backend/config/config.php` (host `127.0.0.1`, port `3306`, user `root`, password kosong). Sesuaikan bila konfigurasi MySQL lokal berbeda.

**Login gagal**
- Jalankan `seed.sql` pada database pengembangan agar akun demo dibuat/diperbarui.
- Pastikan menggunakan email yang tercantum pada tabel di atas dan password `password`.

**Halaman terbuka tetapi data tidak muncul**
- Cek Console browser (F12) untuk error jaringan/CORS.
- Pastikan frontend dibuka melalui Live Server, bukan dengan membuka file HTML secara langsung.
- Pastikan API merespons di port `8000`.

## 7. Catatan pengembangan

- Frontend menggunakan vanilla HTML, CSS, dan JavaScript.
- Backend menggunakan PHP Native, PDO, MySQL/MariaDB, REST API, dan Bearer Token Authentication.
- API base URL frontend saat ini: `http://127.0.0.1:8000`. Untuk mengganti alamat backend, edit konstanta `API_BASE` di `frontend/assets/js/app.js`.
- Paket ini ditujukan untuk pengembangan lokal, bukan deployment produksi. Sebelum dipublikasikan, batasi CORS, matikan debug, kelola secret melalui environment variable, dan lengkapi validasi serta kontrol akses per-resource.
