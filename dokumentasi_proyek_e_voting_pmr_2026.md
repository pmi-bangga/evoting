# 🗳️ Sistem E-Voting Youth Conference PMR 2026
**Palang Merah Indonesia (PMI) Kabupaten Purbalingga**

Aplikasi pemungutan suara elektronik (*e-voting*) berbasis web yang ringan, cepat, dan aman untuk pelaksanaan pemilihan dalam rangkaian kegiatan **Youth Conference PMR Tahun 2026** tingkat Kabupaten Purbalingga.

---

## 📋 Ringkasan Pelaksanaan (13 Desember 2026)

| Indikator Pelaksanaan | Capaian | Keterangan |
| :--- | :---: | :--- |
| **Daftar Pemilih Tetap (DPT)** | 78 Peserta | Perwakilan dari 62 unit PMR sekolah |
| **Pemilih Hadir & Terverifikasi** | 78 Peserta | Tingkat kehadiran 100% |
| **Token Hak Suara Terdistribusi** | 78 Token | Verifikasi fisik di meja registrasi |
| **Suara Sah Masuk ke Sistem** | 77 Suara | Tingkat partisipasi **98,7%** |
| **Sisa Token Tidak Digunakan** | 1 Token | Anomali lapangan wajar (non-sistem) |
| **Stabilitas Infrastruktur** | 100% Uptime | Pemakaian 19.308 / 100.000 *request* harian |

### 🏆 Rekapitulasi Resmi Perolehan Suara
1. **No. Urut 3 — Diandra Kafka Dwi Prapdipta** (Partai Slayer - SMKN 2 Purbalingga): **48 Suara (62,3%)** — *Peraih Suara Terbanyak*
2. **No. Urut 2 — Syifa Ayu Wulandari** (Partai Rompi - SMKN 1 Purbalingga): **16 Suara (20,8%)**
3. **No. Urut 1 — Intan Dwi Aulia** (Partai Topi - SMKN 1 Kejobong): **13 Suara (16,9%)**

---

## 🛠️ Arsitektur & Teknologi

* **Frontend:** HTML5, Vanilla JavaScript, Tailwind CSS (CDN), Google Fonts (*Plus Jakarta Sans*)
* **Backend / API:** Cloudflare Pages Functions (`/functions/api/*`)
* **Database:** Cloudflare D1 (SQLite Serverless)
* **Hosting & CDN:** Cloudflare Pages (Free Tier)

---

## ✨ Fitur Utama

1. **Verifikasi Kehadiran (`/presensi`)**
   * Pencarian peserta berdasarkan asal sekolah dan verifikasi 4 digit terakhir nomor HP.
   * Pencatatan kehadiran otomatis ke database D1.
2. **Bilik Suara Digital (`/`)**
   * Autentikasi menggunakan kode token unik sekali pakai (*single-use token*).
   * Perlindungan asas rahasia: tidak ada relasi data antara identitas pemilih dan token di kotak suara.
   * Penguncian sesi bilik suara otomatis setelah waktu pemilihan ditutup.
3. **Layar Proyektor & Live Count (`/results`)**
   * Mode siaga selama pemungutan suara berlangsung untuk menjaga kerahasiaan tren suara.
   * Transisi langsung ke podium pengumuman pemenang saat sesi resmi dibuka.
4. **Panel Kontrol Panitia (`/admin`)**
   * Manajemen status sesi bilik suara (*Buka / Tutup Sesi*).
   * Pencetakan kartu token fisik dan pelacakan status penerimaan token peserta.
   * Ekspor rekap kehadiran format **CSV** (`Unduh CSV Hadir`).
   * Generator **Berita Acara & Laporan PDF** otomatis (`@media print` A4) lengkap dengan kolom tanda tangan panitia, perwakilan PMI, dan saksi kandidat.

---

## 💾 Panduan Backup & Pemulihan Data

Untuk mengunduh salinan penuh database D1 (struktur tabel beserta seluruh baris suara dan kehadiran) ke komputer lokal menggunakan Wrangler CLI:

```bash
# 1. Pastikan berada di dalam folder root proyek
npx wrangler d1 export NAMA_DATABASE_D1 --remote --output=backup-evoting-pmr-2026.sql
```

> **Catatan Arsip:** Simpan file `.sql` hasil ekspor bersama file `.csv` daftar hadir dan dokumen PDF Berita Acara di penyimpanan arsip resmi panitia.