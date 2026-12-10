# Operational Dashboard CHO FIXED (v2.0)

Implementasi ulang (*re-engineered*) dari **Dashboard Log CHO** dengan arsitektur modular **React + TypeScript + Vite + Tailwind CSS**, dilengkapi backend **Google Apps Script** yang aman serta opsi build **single-file HTML** (`dist-embed/index.html`) untuk langsung ditempel ke **Google Sites Full-Page Embed**.

## Perbaikan Utama dibanding Versi Asli

1. **Keamanan Autentikasi & RBAC Server-Side (`apps-script/Code.gs`):**
   - Tidak ada password plaintext di kode frontend.
   - Password diverifikasi di Apps Script menggunakan **SHA-256 + random salt** (`PropertiesService`), menghasilkan session token acak berdurasi **4 jam** di `CacheService`.
   - Endpoint `append`, `deleteOvertime`, dan `getData` memvalidasi token serta role (`view` / `input` / `admin`).
2. **Mode Demo Lokal Langsung Jalan:**
   - Berjalan langsung tanpa setup backend menggunakan dataset realistis CHO Semarang (tersimpan di `localStorage`), lengkap dengan opsi reset data demo.
3. **Semua Bug & Dead Code Diperbaiki:**
   - Menghilangkan deklarasi fungsi ganda yang sebelumnya menimpa guard admin.
   - `ConfigModal` kini menyimpan URL Apps Script, URL CSV, dan link Spreadsheet dengan benar + fitur **Tes Koneksi Server** (`GET ?action=status`).
   - **Hapus Baris Overtime** diaktifkan penuh untuk role `input`/`admin` (modal konfirmasi + sinkron hapus di tab `Overtime` dan `ALL DATA`).
   - **Upload Foto Briefing** diaktifkan penuh (auto-resize maks `1024px`, preview saat input, badge foto di feed, tampilan penuh di `BriefingPreviewModal`, dan penyimpanan Google Drive / fallback aman di `Code.gs`).

---

## Perintah Pengembangan & Build

```bash
# Jalankan mode development lokal
npm run dev

# Jalankan seluruh unit test (Vitest)
npm test

# Build web app standar ke folder dist/
npm run build

# Build single-file HTML self-contained untuk Google Sites Embed ke dist-embed/index.html
npm run build:embed
```

---

## Cara Setup Backend Google Apps Script (`apps-script/Code.gs`)

1. Buka Google Spreadsheet Anda → klik **Extensions → Apps Script**.
2. Salin seluruh isi file `apps-script/Code.gs` ke editor Apps Script (atau salin langsung dari modal **Database** di dashboard).
3. Pada fungsi `setupInitialSecurity()`, ubah password sementara untuk akun `viewer`, `operator`, dan `admin`, lalu jalankan `setupInitialSecurity()` **sekali** dari editor Apps Script.
4. Setelah selesai, hapus password sementara dari kode `Code.gs` (hash & salt sudah tersimpan aman di **Project Settings → Script Properties**).
5. *(Opsional untuk Foto Briefing)* Isi properti `BRIEFING_PHOTO_FOLDER_ID` di Script Properties dengan ID folder Google Drive tujuan penyimpanan foto.
6. Klik **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
7. Salin URL Web App (`/exec`), lalu tempelkan ke menu **Endpoint / Database** di dashboard dan pilih mode **Live Apps Script (Aman)**.

---

## Cara Deploy ke Google Sites Full-Page Embed

1. Jalankan `npm run build:embed`.
2. Buka `dist-embed/index.html` dan salin seluruh isinya.
3. Di Google Sites: pilih **Insert → Embed → Embed code**, tempel isi `dist-embed/index.html`, lalu jadikan halaman **Full page embed**.
