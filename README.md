# G-TCMS V2.0
### GPE Training Management System

**Integrated Training Center Management System**  
*Centralized Training Management, Monitoring, Evaluation & Employee Development.*

---

## 1. Tentang Proyek

**G-TCMS (GPE Training Management System)** merupakan aplikasi berbasis web yang dikembangkan untuk mendukung digitalisasi dan integrasi operasional Training Center PT Graha Prima Energy (GPE).

Aplikasi ini dirancang untuk mengelola proses administrasi pelatihan, monitoring kompetensi karyawan, pengelolaan SIMPER, induksi karyawan, rekrutmen, evaluasi, serta aktivitas operasional Training Center dalam satu sistem terintegrasi.

G-TCMS dikembangkan menggunakan Google Apps Script dengan Google Sheets sebagai penyimpanan data dan Google Drive sebagai media penyimpanan dokumen serta aset pendukung aplikasi.

Versi 2.0 merupakan pengembangan lanjutan dari sistem sebelumnya dengan peningkatan pada struktur modul, pengelolaan hak akses, sistem autentikasi, pengalaman pengguna, responsivitas perangkat, serta integrasi data antarmodul.

## 2. Tujuan Pengembangan

- Mendigitalisasi proses administrasi dan operasional Training Center.
- Memusatkan data pelatihan dan kompetensi karyawan.
- Mempermudah monitoring status pelatihan dan sertifikasi.
- Meningkatkan akurasi pencatatan serta pelaporan.
- Mengurangi proses administrasi manual.
- Menyediakan sistem pengelolaan data berbasis hak akses pengguna.
- Meningkatkan efisiensi pengambilan keputusan melalui dashboard dan monitoring.

## 3. Teknologi yang Digunakan

| Teknologi | Fungsi |
|---|---|
| Google Apps Script | Backend API, autentikasi, dan integrasi Google |
| GitHub Pages | Hosting frontend statis |
| Google Sheets | Database dan penyimpanan data |
| Google Drive | Penyimpanan dokumen dan sertifikat |
| HTML5 | Struktur antarmuka |
| CSS3 | Styling dan responsive layout |
| JavaScript | Logika frontend dan interaksi |
| IndexedDB | Cache aset aplikasi pada browser |
| Google Apps Script Web App | Backend API dan akses Google Sheets/Drive |

## 4. Modul dan Fitur Utama

### 4.1 Dashboard
- Dashboard operasional Training Center.
- Ringkasan informasi dan monitoring data.
- Navigasi antarmodul.
- Tampilan yang disesuaikan dengan hak akses pengguna.

### 4.2 Authentication & User Management
- Sistem login pengguna.
- Guest Login.
- Remember Me.
- Validasi autentikasi.
- Pengelolaan hak akses berdasarkan role.
- User Permission & Settings.
- Pengaturan akses terhadap modul dan fitur tertentu.

### 4.3 SIMPER Management
Pengelolaan administrasi dan monitoring SIMPER karyawan.

Fitur:
- Pendaftaran SIMPER LV/BUS.
- Pendaftaran SIMPER Moving.
- Pendaftaran SIMPER Instruktur.
- Monitoring pemegang SIMPER.
- Monitoring masa berlaku SIMPER.
- Pengelolaan status karyawan Aktif dan Nonaktif.
- Monitoring sertifikat.
- Pengelolaan data dan riwayat pendaftaran.

### 4.4 Induksi Karyawan
- Pengelolaan data induksi karyawan.
- Assessment induksi.
- Monitoring hasil penilaian.
- Master List peserta induksi.
- Overview dan Link.
- Preview sertifikat induksi.
- Informasi nama, NIK, jabatan, tanggal, dan nilai.
- Fitur cetak dan unduh sertifikat PDF.

### 4.5 Recruitment Monitoring
- Monitoring proses rekrutmen karyawan.
- Monitoring kehadiran orientasi.
- Progress peserta orientasi.
- Status karyawan Aktif dan Nonaktif.
- Integrasi informasi karyawan dengan Master Data Karyawan.

### 4.6 Training Management
- Pengelolaan aktivitas pelatihan.
- Monitoring kebutuhan pelatihan.
- Pengelolaan peserta pelatihan.
- Monitoring progres dan status pelatihan.

### 4.7 Simulator
- Pengelolaan aktivitas simulator.
- Monitoring pelaksanaan simulator.
- Tampilan responsif untuk perangkat desktop dan mobile.

### 4.8 Self Assessment
- Pengelolaan proses self-assessment.
- Pencatatan hasil evaluasi.
- Monitoring hasil penilaian.
- Dukungan tampilan mobile.

### 4.9 Daily Activity & Training Monitoring
- Pencatatan aktivitas operasional Training Center.
- Monitoring aktivitas trainer.
- Pengelolaan dan pemantauan kegiatan pelatihan.

## 5. Sistem Hak Akses

G-TCMS menggunakan pengelolaan hak akses berdasarkan role pengguna.

Role dan pengaturan akses dapat dikembangkan melalui modul User Permission & Settings.

Akses fitur dapat disesuaikan dengan tanggung jawab masing-masing pengguna, sehingga tidak seluruh pengguna memiliki kewenangan yang sama dalam mengelola data.

## 6. Arsitektur Sistem

G-TCMS menggunakan GitHub Pages untuk frontend dan Google Apps Script Web App untuk backend.

Alur komunikasi sistem:

```text
             USER
               |
               v
        GITHUB PAGES
               |
               v
       AUTHENTICATION
               |
               v
      USER PERMISSION
               |
               v
       APPLICATION UI
               |
               v
       APPS SCRIPT API
          BACKEND
               |
       +-------+-------+
       |               |
       v               v
 GOOGLE SHEETS    GOOGLE DRIVE
   DATABASE       DOCUMENTS &
                  CERTIFICATES
```

Google Sheets digunakan untuk menyimpan data utama, sedangkan Google Drive digunakan untuk menyimpan dokumen dan aset pendukung.

## 7. Struktur Source Code

Source code aplikasi dikelola dalam proyek Google Apps Script yang terdiri dari 29 file pada versi pengembangan terakhir.

Beberapa file utama:

| File | Fungsi |
|---|---|
| Api.gs | Backend API |
| ApiV2.gs | Pengembangan API versi 2 |
| Index.html, App.html, AppV2.html | Source antarmuka; dirakit menjadi `docs/index.html` |
| docs/assets/api-bridge.js | Transport frontend ke backend Apps Script |
| scripts/build_pages.mjs | Merakit halaman statis untuk GitHub Pages |
| Auth.gs | Autentikasi pengguna |
| Config.gs | Konfigurasi sistem |
| Styles.html | Styling dan tampilan aplikasi |

File lainnya digunakan untuk mendukung modul, integrasi data, pengelolaan fitur, dan komponen antarmuka.

## 8. Instalasi dan Konfigurasi

### Prasyarat

Sebelum menjalankan aplikasi, pastikan tersedia:

- Akun Google.
- Akses ke Google Apps Script.
- Google Sheets untuk database.
- Google Drive untuk penyimpanan dokumen.
- Hak akses terhadap seluruh resource yang digunakan aplikasi.

### Langkah 1 — Persiapkan Database

1. Siapkan Google Spreadsheet sebagai database utama.
2. Pastikan struktur sheet sesuai dengan kebutuhan masing-masing modul.
3. Pastikan akun deployment memiliki akses terhadap spreadsheet.

### Langkah 2 — Persiapkan Google Drive

1. Siapkan folder penyimpanan dokumen.
2. Siapkan folder sertifikat dan aset pendukung.
3. Pastikan izin akses file dan folder telah dikonfigurasi.

### Langkah 3 — Konfigurasi Apps Script

1. Buka proyek Google Apps Script.
2. Masukkan seluruh source code G-TCMS V2.0.
3. Periksa konfigurasi pada `Config.gs`.
4. Sesuaikan Spreadsheet ID, Folder ID, dan konfigurasi lain sesuai lingkungan deployment.
5. Pastikan seluruh file pendukung tersedia.

### Langkah 4 — Deployment

1. Klik **Deploy** pada Google Apps Script.
2. Pilih **Manage deployments**.
3. Pilih deployment aplikasi yang akan diperbarui.
4. Klik **Edit**.
5. Pilih **New version**.
6. Klik **Deploy**.
7. Buka URL Web App untuk mengakses aplikasi.

### Langkah 5 — Hosting Frontend di GitHub Pages

1. Jalankan `node scripts/build_pages.mjs` dari folder repository untuk merakit `docs/index.html` dan `docs/self.html` dari source aplikasi.
2. Pada GitHub repository, buka **Settings → Pages** dan pilih branch `main` dengan folder `/docs` sebagai sumber publikasi.
3. Setelah Web App Apps Script di-deploy, isi `window.GTCMS_API_ENDPOINT` di `docs/config.js` menggunakan URL Web App yang berakhiran `/exec`.
4. Isi Script Property Apps Script `GTCMS_FRONTEND_URL` dengan URL dasar GitHub Pages, misalnya `https://gil037.github.io/G-TCMS/`.
5. Buat deployment Web App baru atau edit deployment yang digunakan. Pilih **Execute as: Me** dan **Who has access: Anyone** (termasuk pengguna anonim). Login aplikasi G-TCMS dan dispatcher API tetap memvalidasi sesi dan izin peran.
6. Deploy versi terbaru Apps Script, lalu akses frontend melalui URL GitHub Pages.

Frontend mengirim request melalui form tersembunyi dan menerima hasil dari iframe Apps Script; transport ini tidak membutuhkan CORS. API aplikasi yang memerlukan login tetap melewati `dispatchApi()` dan allowlist autentikasi yang sudah ada. Self Absensi dan Assessment Induksi juga dirakit sebagai halaman statis; link singkat baru akan menggunakan URL GitHub Pages setelah `GTCMS_FRONTEND_URL` dikonfigurasi.

Setiap kali file HTML source berubah, jalankan ulang build agar hasil di folder `docs` ikut diperbarui. Jangan mengisi URL endpoint pada file source Apps Script; URL publik tersebut hanya disimpan pada `docs/config.js`.

## 9. Pembaruan Sistem

Untuk melakukan pembaruan versi:

1. Lakukan backup source code dan database.
2. Perbarui file yang mengalami perubahan.
3. Pastikan file lain yang tidak terkait tetap dipertahankan.
4. Periksa konfigurasi dan integrasi antarmodul.
5. Simpan perubahan.
6. Lakukan deployment menggunakan versi terbaru.
7. Lakukan pengujian terhadap fitur yang diperbarui.

Pembaruan harus mempertahankan kompatibilitas modul yang sudah berjalan dan menghindari perubahan yang tidak diperlukan terhadap fitur lainnya.

## 10. Keamanan dan Pengelolaan Data

Beberapa hal yang perlu diperhatikan:

- Hak akses pengguna harus dikonfigurasi sesuai tanggung jawab.
- Spreadsheet dan Google Drive harus memiliki izin akses yang sesuai.
- Data karyawan dan dokumen sertifikat harus dikelola secara bertanggung jawab.
- ID database, konfigurasi internal, dan informasi sensitif tidak boleh dipublikasikan.
- Akses aplikasi harus diberikan kepada pengguna yang berwenang.
- Backup database perlu dilakukan secara berkala.

## 11. Status Pengembangan

**Current Version: G-TCMS V2.0**

Pengembangan terakhir mencakup:
- Penyempurnaan sistem login dan Guest Login.
- Peningkatan dashboard dan navigasi.
- Penyempurnaan User Permission & Settings.
- Pengembangan monitoring SIMPER.
- Perbaikan sinkronisasi status karyawan.
- Penyempurnaan Induksi Karyawan dan sertifikat.
- Perbaikan monitoring rekrutmen dan orientasi.
- Peningkatan responsivitas Simulator dan Self Assessment.
- Optimalisasi cache aset dan tampilan aplikasi.
- Perbaikan mekanisme pembaruan data parsial agar perubahan data lain tetap terjaga.

**Catatan:** Pengujian integrasi pada lingkungan produksi, User Acceptance Test (UAT), dan pengujian visual lintas browser masih perlu dilakukan sebelum dinyatakan siap digunakan secara penuh.

## 12. Pengembangan Selanjutnya

Pengembangan G-TCMS diarahkan pada:
- Integrasi data antarmodul yang lebih optimal.
- Penyempurnaan dashboard analitik.
- Peningkatan sistem pelaporan.
- Pengembangan monitoring kompetensi karyawan.
- Peningkatan keamanan dan kontrol akses.
- Optimalisasi performa aplikasi.
- Pengembangan pengalaman pengguna pada perangkat mobile.

## 13. Pengembang

**G-TCMS V2.0**  
GPE Training Management System

Developed for:  
**PT Graha Prima Energy — Training Center**

Project Category: Internal Web Application  
Platform: Google Apps Script  
Database: Google Sheets  
Document Storage: Google Drive

---

© 2026 G-TCMS V2.0 — PT Graha Prima Energy.  
All Rights Reserved.

