# 🚀 Rencana Penyempurnaan & Roadmap Sistem E-Voting (v2.0)

Dokumen ini berisi catatan evaluasi teknis dan rencana pengembangan untuk penyelenggaraan pemilihan di masa mendatang agar alur kerja panitia lebih efisien, hemat kuota *request*, dan minim intervensi manual.

---

## 1. Prioritas Tinggi (Performa & Operasional Panitia)

### A. Optimasi Kuota Request pada Halaman `/results`
* **Masalah:** Pembaruan otomatis setiap 3 detik di beberapa perangkat layar proyektor menyumbang porsi *request* terbanyak ke Cloudflare Workers/Functions.
* **Solusi:**
  * Ubah interval *polling* dari 3 detik menjadi **5–8 detik**.
  * Terapkan *Edge Cache* singkat (`Cache-Control: public, max-age=3`) pada *endpoint* publik `/api/results` agar lonjakan akses serentak tidak membebani kueri database D1.

### B. Pembaruan Otomatis & Filter Status di `/admin`
* **Masalah:** Panitia masih perlu menekan tombol *Refresh* secara manual untuk memantau sinkronisasi antara jumlah peserta hadir, token tercetak, dan suara masuk.
* **Solusi:**
  * Tambahkan *auto-refresh* ringan khusus komponen statistik setiap 10 detik.
  * Tambahkan tab/filter cepat: **`Semua Peserta`**, **`Belum Dapat Token`**, dan **`Token Belum Dipakai`** untuk memudahkan audit di menit-menit akhir pemilihan.

---

## 2. Prioritas Menengah (Alur Registrasi & Pengalaman Pemilih)

### C. Mode Registrasi Hybrid (Token Digital + Kartu Cadangan)
* **Latar Belakang:** Pencetakan kartu token fisik terbukti efektif memvalidasi kehadiran fisik dan membantu peserta yang kehabisan baterai/kuota HP, namun memakan waktu di meja registrasi.
* **Solusi:**
  * **Jalur Utama (Digital):** Setelah verifikasi kehadiran di `/presensi` berhasil, tampilkan kode token langsung di layar HP peserta beserta tombol *"Langsung Masuk Bilik Suara"*.
  * **Jalur Cadangan (Fisik):** Tetap sediakan 10–15% stok kartu token fisik di meja panitia khusus bagi peserta yang perangkatnya bermasalah.

### D. Pengayaan Generator Berita Acara PDF
* **Rencana Pengembangan:**
  * Tambahkan opsi otomatis menyertakan **grafik batang persentase suara** pada halaman pertama Berita Acara.
  * Tambahkan fitur simpan otomatis nama-nama penanda tangan (Ketua Panitia, Perwakilan PMI, Saksi) di `localStorage` agar tidak perlu mengetik ulang saat melakukan cetak ulang.

---

## 3. Prioritas Jangka Panjang (Alur Pengembangan & Infrastruktur)

### E. Otomatisasi Backup Terjadwal
* Tambahkan tombol **`Download Backup JSON/SQL`** langsung di `/admin` yang mengekspor seluruh isi tabel utama (`candidates`, `attendance`, `tokens`, `votes`) menjadi satu file arsip `.json` terenkripsi atau `.sql` langsung dari browser tanpa perlu membuka terminal CLI.

### F. Alur Pengembangan Berbasis Agentic IDE
* Gunakan lingkungan pengembangan terintegrasi (*agentic workspace* seperti Antigravity) untuk proses *scaffolding* proyek baru, migrasi skema D1, pengujian lokal, dan *deployment* otomatis agar waktu persiapan teknis dapat dipangkas dari hitungan jam menjadi beberapa menit.