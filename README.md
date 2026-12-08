# Sistem E-Voting Youth Conference PMR 2026

Aplikasi pemungutan suara elektronik (*e-voting*) berbasis token sekali pakai untuk kegiatan **Youth Conference Palang Merah Remaja (PMR) 2026**. Dibangun menggunakan arsitektur *serverless* **Cloudflare Pages Functions** dan **Cloudflare D1 (SQLite)** agar tahan lonjakan trafik serentak, 100% gratis, dan menjamin prinsip *One Man One Vote* serta kerahasiaan pilihan (*secret ballot*).

---

## Struktur Repositori

Pastikan susunan folder dan file di repositori GitHub Anda persis seperti berikut:

```text
evoting-pmr-2026/
├── README.md                # Dokumentasi & panduan deploy
├── schema.sql               # Struktur tabel database D1
├── wrangler.toml            # Konfigurasi binding D1
├── functions/               # Backend API (Cloudflare Pages Functions)
│   └── api/
│       ├── candidates.js    # GET daftar kandidat
│       ├── vote.js          # POST validasi token & simpan suara anonim
│       ├── results.js       # GET perhitungan suara real-time
│       └── admin.js         # GET/POST kontrol panitia (kandidat, token, buka/tutup sesi)
└── public/                  # Frontend Web Statis
    ├── index.html           # Halaman Bilik Suara Peserta
    ├── results.html         # Halaman Live Count Layar Proyektor
    └── admin.html           # Halaman Panel Kontrol Panitia
```

> **Penting:** Folder `functions/` wajib berada di luar `public/` (sejajar di *root* repositori), bukan di dalam `public/`.

---

## Panduan Deploy Langkah demi Langkah (GitHub + Cloudflare)

### Tahap 1: Unggah Kode ke GitHub
1. Buat akun atau masuk ke [GitHub](https://github.com).
2. Klik tombol **+** di pojok kanan atas → pilih **New repository**.
3. Isi nama repositori, misalnya `evoting-pmr-2026`, pilih visibilitas **Private** (disarankan), lalu klik **Create repository**.
4. Ekstrak file ZIP ini dan unggah seluruh folder dan file di dalamnya (`README.md`, `schema.sql`, `wrangler.toml`, folder `functions/`, dan folder `public/`) ke repositori tersebut.

---

### Tahap 2: Buat Database Cloudflare D1 & Tabel
1. Masuk ke [Cloudflare Dashboard](https://dash.cloudflare.com) (daftar gratis jika belum punya akun).
2. Pada menu samping kiri, buka **Storage & Databases** → **D1 SQL Database**.
3. Klik tombol **Create Database**.
4. Beri nama database: `db-evoting-pmr`, pilih lokasi terdekat (misal *Asia-Pacific*), lalu klik **Create**.
5. Setelah database dibuat, salin **Database ID** (berupa kode UUID panjang) dan tempelkan ke dalam file `wrangler.toml` di repositori GitHub Anda pada bagian `database_id`.
6. Masih di halaman database `db-evoting-pmr`, klik tab **Console**.
7. Salin seluruh isi file **`schema.sql`**, tempel ke kotak konsol, lalu klik **Execute** untuk membuat tabel `settings`, `candidates`, `tokens`, dan `votes`.

---

### Tahap 3: Hubungkan & Deploy ke Cloudflare Pages
1. Kembali ke menu utama Cloudflare Dashboard, pilih **Workers & Pages**.
2. Klik tombol **Create** → pindah ke tab **Pages** → klik **Connect to Git**.
3. Pilih akun GitHub Anda dan pilih repositori `evoting-pmr-2026`, lalu klik **Begin setup**.
4. Pada bagian **Build settings**:
   * **Project name:** `evoting-pmr-2026` (URL Anda akan menjadi `https://evoting-pmr-2026.pages.dev`).
   * **Production branch:** `main`
   * **Framework preset:** `None`
   * **Build command:** *(kosongkan)*
   * **Build output directory:** `public`
5. Klik **Save and Deploy** dan tunggu proses *deployment* selesai (sekitar 30–60 detik).

---

### Tahap 4: Sambungkan Database & Password Admin (Wajib)
Agar aplikasi bisa membaca database dan mengamankan halaman admin, lakukan pengaturan berikut pada proyek Cloudflare Pages Anda:

1. Buka proyek **evoting-pmr-2026** di Cloudflare Pages → masuk ke tab **Settings**.
2. **Menghubungkan Database D1:**
   * Pilih menu **Bindings** (atau *Functions → D1 database bindings*).
   * Klik **Add** → pilih **D1 database**.
   * **Variable name:** `DB` *(wajib huruf besar `DB`)*
   * **D1 database:** pilih `db-evoting-pmr`
   * Klik **Save**.
3. **Mengatur Password Panel Admin:**
   * Masih di tab **Settings**, pilih menu **Variables and Secrets** (atau *Environment variables*).
   * Klik **Add** → pilih tipe **Secret** (atau *Text*).
   * **Variable name:** `ADMIN_PASSWORD` *(wajib huruf besar)*
   * **Value:** masukkan sandi rahasia panitia (contoh: `PMR2026#Sukses`)
   * Klik **Save**.
4. **Aktifkan Pengaturan (Redeploy):**
   * Buka tab **Deployments** di bagian atas halaman proyek Pages.
   * Klik ikon titik tiga (`...`) pada deployment paling atas → pilih **Retry deployment**. Tunggu hingga status berubah menjadi **Success**.

---

## Panduan Operasional Panitia

Setelah status deployment aktif, terdapat tiga URL utama yang digunakan panitia:

| Halaman | URL Akses | Fungsi & Pengguna |
| :--- | :--- | :--- |
| **Bilik Suara** | `https://evoting-pmr-2026.pages.dev/` | Diakses peserta konferensi lewat HP/laptop untuk memasukkan token dan mencoblos. |
| **Live Count** | `https://evoting-pmr-2026.pages.dev/results.html` | Ditampilkan di layar proyektor utama ruang sidang (otomatis *refresh* tiap 3 detik). |
| **Panel Admin** | `https://evoting-pmr-2026.pages.dev/admin.html` | Diakses panitia IT menggunakan `ADMIN_PASSWORD` untuk mengelola kandidat, membuat token, dan membuka/menutup sesi voting. |

### Alur Persiapan Sebelum Hari-H
1. Buka `/admin.html` dan masuk dengan `ADMIN_PASSWORD`.
2. Pada bagian **Generator & Status Token**, isi jumlah peserta (misal `500`), lalu klik **+ Generate Token Sekarang**.
3. Klik **Unduh Semua Token (.CSV)** untuk diberikan kepada tim desain/kesekretariatan guna dicetak pada ID Card peserta.
4. Pada bagian **Kelola Daftar Kandidat**, masukkan nomor urut, nama calon, asal sekolah, visi, dan URL foto kandidat (unggah foto kandidat ke folder `public/images/` di GitHub lalu isi URL dengan `/images/namafile.jpg`).
5. Pastikan status bilik suara tetap **DITUTUP (TERKUNCI)** hingga pimpinan sidang resmi membuka sesi pemungutan suara.
