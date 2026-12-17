# Sistem Pencatatan & Penjadwalan Akademik Cabang

Aplikasi desktop **offline-first** untuk Windows 11 guna membantu penyusunan jadwal bulanan, eksekusi jadwal harian, pencegahan bentrok tentor dengan Cabang Kebumen (induk), validasi komposisi mapel bulanan (`PK 4x`, `PM 4x`, dll.), kepatuhan kelas `3x/minggu`, prioritas beban tentor kontrak vs freelance, pengelolaan request siswa, persiapan event pusat, dan share jadwal personal ke WhatsApp Desktop.

Spesifikasi lengkap produk dapat dilihat di [PRD.md](PRD.md).

## Tech Stack
- **Desktop Shell:** Wails v2 (WebView2 bawaan Windows 11)
- **Backend:** Go (`1.24+`)
- **Frontend:** React 18 + TypeScript + Tailwind CSS + Vite
- **Database Lokal:** SQLite (`modernc.org/sqlite`, single-file offline-first)
- **Impor / Ekspor Excel:** `excelize/v2`

## Pengembangan & Build Lokal (Windows 11)

```powershell
# 1. Jalankan unit test Go
go test -v ./...

# 2. Jalankan mode pengembangan (live reload)
wails dev

# 3. Build executable produksi (hasil di build\bin\sistem-pencatatan.exe)
wails build
```

## Cara Membuat Release Aplikasi di GitHub

Repositori ini dilengkapi workflow GitHub Actions otomatis di [`.github/workflows/release.yml`](.github/workflows/release.yml). Setiap kali Anda mendorong tag versi baru berawalan `v`, GitHub Actions akan otomatis menjalankan tes, membuild `.exe`, mengemas paket `.zip` portable (serta installer NSIS bila tersedia), membuat `SHA256SUMS.txt`, dan menerbitkannya di halaman **GitHub Releases**:

```powershell
git tag v0.1.0
git push origin v0.1.0
```

Anda juga dapat memicu build rilis secara manual dari tab **Actions** -> **Release Windows Desktop** -> **Run workflow** di GitHub.
