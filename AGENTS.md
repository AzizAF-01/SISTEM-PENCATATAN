---
description: Aturan wajib sebelum dan sesudah rilis aplikasi desktop Sistem Pencatatan Akademik (Windows/Wails) untuk mencegah bug rilis.
---

# Aturan Rilis & Kualitas Sistem Pencatatan Akademik

Aturan ini wajib dipatuhi setiap kali mengubah kode, menyiapkan rilis, atau menerbitkan versi baru (`vX.Y.Z`).

## 1. Gate Wajib Sebelum Rilis (Pre-Release Checklist)

Jangan pernah membuat tag rilis atau melakukan push rilis sebelum seluruh gate berikut lolos:

1. **Build Frontend Bersih**: `npm --prefix frontend run build` (`tsc && vite build`) harus selesai tanpa error.
2. **Go Vet & Unit Test Tanpa Cache**: Jalankan `go vet ./...` dan `go test -v -count=1 ./...` hingga lolos 100%, termasuk tes native Windows (seperti `TestLaunchPortableUpdaterReplacesAndRelaunches`).
3. **Wajib Tes Nyata untuk Integrasi OS/Desktop**: Setiap perubahan pada auto-updater, peluncuran proses Windows, skrip PowerShell, dialog file Wails, SQLite backup/restore, atau installer **wajib diuji dengan eksekusi nyata di Windows** — dilarang hanya mengandalkan mock atau asumsi.
4. **Sinkronisasi Versi & Working Tree Bersih**: `var AppVersion` di `main.go` wajib sama persis dengan tag rilis `vX.Y.Z` sebelum commit/tag dibuat, dan `git status` harus bersih (tidak ada perubahan tertinggal).

## 2. Aturan Khusus Windows Process & Auto-Updater

- **Dilarang `DETACHED_PROCESS` (`0x00000008`) untuk `powershell.exe`**: Pada Windows/PowerShell 5.1, flag tersebut menyebabkan `powershell.exe` keluar diam-diam (`exit 0`) tanpa menjalankan `-File`. Selalu gunakan `CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP` (`0x08000000 | 0x00000200`) bersama `HideWindow: true`.
- **Skrip Updater Portabel Aman Lintas Drive**: Selalu gunakan `Copy-Item` (bukan `Move-Item`) dari `$NewExe` ke `$OldExe` agar retry tetap aman dan bekerja lintas partisi/drive. Bila penggantian gagal setelah retry habis, wajib tulis error ke `update-error.log` di `$TempDir` dan jangan hapus `$TempDir` diam-diam.
- **Regression Guard**: Perubahan apa pun di `internal/updater/` wajib melewati tes end-to-end yang memverifikasi penggantian `.exe`, pembersihan folder temp, dan relaunch otomatis.

## 3. Aturan Keamanan Data SQLite

- Perubahan skema atau migrasi SQLite wajib backward-compatible dengan database lama di `%LocalAppData%\SistemPencatatanAkademik\pencatatan.db`.
- Pastikan siklus `ResetAllData`, `SeedDemoData`, serta fitur **Backup & Restore** tetap berjalan bersih tanpa pelanggaran foreign key atau kehilangan data.

## 4. Gate Setelah Push Tag (Post-Release Verification)

- Setelah push `main` dan tag `vX.Y.Z`, wajib pantau workflow `.github/workflows/release.yml` hingga status `success` dan verifikasi lewat `gh release view vX.Y.Z` (bukan draft, aset `sistem-pencatatan-vX.Y.Z-windows-amd64-portable.zip` dan `SHA256SUMS.txt` terpasang lengkap).
- Jika ditemukan bug pada versi yang sudah terbit, **dilarang menimpa atau menggeser tag lama**; selalu buat rilis patch baru (`vX.Y.(Z+1)`) lengkap dengan tes regresinya.
