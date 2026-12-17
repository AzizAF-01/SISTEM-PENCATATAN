# Product Requirements Document (PRD)
## Sistem Pencatatan & Penjadwalan Akademik Cabang

---

## 1. Informasi Dokumen

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk** | Sistem Pencatatan & Penjadwalan Akademik Cabang |
| **Versi** | `1.2 (Finalisasi Target — Desktop Windows 11, Wails Go + SQLite)` |
| **Tanggal** | 17 Desember 2026 |
| **Status** | Siap Masuk Perancangan Teknis |
| **Platform Target** | Aplikasi Desktop Windows 11 (64-bit) — Single Laptop (Pemakaian Pribadi MVP) |
| **Arsitektur Data** | Offline-First Lokal (Single-file SQLite) dengan opsi ekspansi sinkronisasi di fase mendatang |
| **Tech Stack** | Wails v2 (Go Backend + WebView2 Windows 11 + React/TypeScript UI) + SQLite |
| **Target Pengguna Utama** | Pengelola Jadwal / Admin Akademik Cabang (pengguna tunggal di MVP); Tentor & Siswa via WhatsApp |

---

## 2. Latar Belakang & Pemetaan Permasalahan

Operasional bimbingan belajar (bimbel) di tingkat cabang membutuhkan koordinasi penjadwalan yang ketat setiap bulan dan setiap hari. Saat ini, penyusunan jadwal sering dilakukan secara manual (spreadsheet/catatan terpisah) sehingga rentan menimbulkan masalah operasional: jadwal tentor bentrok dengan Cabang Kebumen (induk), frekuensi kelas tidak mencapai target 3x seminggu, komposisi mata pelajaran (mapel) per bulan tidak seimbang (misalnya kelas UTBK tidak terpenuhi porsi PK 4x dan PM 4x), distribusi jam tentor kontrak kalah banyak dibanding freelance, permintaan siswa tercecer di chat, distribusi jadwal harian memakan waktu, serta persiapan event pusat (Try Out, pembukaan kelas semester 2) tidak termonitor rapi.

Sistem ini dirancang sebagai pusat pencatatan dan penjadwalan operasional untuk menstandarkan perencanaan bulanan, eksekusi harian, validasi aturan akademik secara otomatis, serta komunikasi terstruktur ke tentor, siswa, dan cabang induk.

### Pemetaan 9 Permasalahan ke Solusi Sistem

| No | Permasalahan Operasional | Solusi Fitur | Modul Terkait | Dampak Operasional |
| :-: | :--- | :--- | :--- | :--- |
| 1 | Membuat jadwal bulanan | Kalender penyusunan jadwal bulanan dengan template, alur `Draft -> Review -> Published`, dan validator otomatis aturan kelas & tentor. | `FR-01`, `FR-02` | Penyusunan jadwal bulanan lebih cepat, terstruktur, dan bebas kesalahan komposisi dasar. |
| 2 | Membuat jadwal harian | Penurunan otomatis jadwal harian dari jadwal bulanan + editor cepat penyesuaian Hari H dengan re-kalkulasi aturan real-time. | `FR-04` | Admin tidak perlu menyalin ulang jadwal; perubahan mendadak langsung terdeteksi dampaknya. |
| 3 | Share jadwal harian ke tentor dan siswa yang bersangkutan | Generator pesan personal per tentor & per kelas/siswa via WhatsApp Gateway terjadwal/1-klik + fallback salin/kirim manual + log kirim. | `FR-05` | Menghemat waktu admin harian, mencegah salah kirim antar kelas/tentor, dan ada bukti pengiriman. |
| 4 | Memastikan tentor pada Hari H tidak tabrakan dengan Cabang Kebumen (induk) | Sinkronisasi jadwal Kebumen (real-time multi-cabang atau import/input) + *travel buffer* + **Hard Block** overlap & cek ulang otomatis H-1/Hari H. | `FR-03`, `FR-04` | Nol kasus tentor gagal mengajar akibat bentrok lintas cabang dengan Kebumen. |
| 5 | Memastikan setiap kelas mendapat komposisi mapel yang pas (mis. UTBK 1 bulan: PK 4x, PM 4x, dll.) | Master kuota komposisi mapel bulanan per program/kelas + panel progres real-time (`terjadwal/target`) di scheduler & dashboard. | `FR-01`, `FR-02`, `FR-08` | Target kurikulum bulanan setiap kelas terpenuhi merata sesuai standar program. |
| 6 | Memastikan tentor kontrak mendapat jadwal lebih banyak dibanding tentor freelance | Tag status tentor (`Kontrak` vs `Freelance`), urutan rekomendasi prioritas kontrak, peringatan saat memilih freelance, serta monitor rasio beban di dashboard. | `FR-01`, `FR-02`, `FR-08` | Utilisasi tentor kontrak optimal dan biaya honor tentor freelance terkendali. |
| 7 | Mempersiapkan event dari pusat (Try Out, pembukaan kelas semester 2, dll.) | Kalender event pusat, template checklist persiapan per jenis event dengan PIC & tenggat, serta pemblokiran/penandaan jadwal reguler terkait. | `FR-07` | Persiapan event pusat tuntas sebelum H-1 tanpa bentrok mendadak dengan KBM reguler. |
| 8 | Menanyakan ke siswa apakah ada request mapel atau mau ganti jam | Broadcast/pengingat penjaringan berkala, form/input pencatatan request siswa, alur approval, dan pratinjau dampak aturan sebelum diterapkan. | `FR-06` | Request siswa terdata rapi (tidak hilang di chat) dan hanya disetujui jika aman terhadap aturan jadwal. |
| 9 | Memastikan dalam 1 minggu masing-masing kelas dapat jadwal 3x | Konfigurasi target mingguan kelas (default `3x/minggu`) + indikator mingguan real-time (`Kurang`, `Pas`, `Lebih`) di jadwal bulanan & harian. | `FR-01`, `FR-02`, `FR-04`, `FR-08` | Konsistensi hak belajar siswa terjaga di setiap minggu berjalan tanpa kelas yang terlewat. |

---

## 3. Tujuan & Metrik Keberhasilan (KPI)

| Metrik Keberhasilan | Target | Cara Pengukuran |
| :--- | :---: | :--- |
| **Bentrok tentor dengan Cabang Kebumen (Hari H)** | `0%` | Jumlah sesi bentrok atau melanggar *travel buffer* yang lolos pada hari pelaksanaan = 0. |
| **Kepatuhan frekuensi kelas 3x/minggu** | `100%` | Persentase kelas aktif yang memenuhi minimal/tepat 3 sesi per minggu (di luar hari libur nasional/event khusus yang dicatat). |
| **Pemenuhan komposisi mapel bulanan** | `100%` | Persentase kelas yang realisasi mapel bulanannya sesuai kuota target (mis. PK 4x, PM 4x) pada akhir bulan. |
| **Prioritas beban Tentor Kontrak vs Freelance** | `Kontrak > Freelance` | Rata-rata dan total sesi mengajar Tentor Kontrak per bulan secara konsisten lebih tinggi daripada Tentor Freelance (selaras kuota masing-masing). |
| **Waktu distribusi (share) jadwal harian** | `< 10 menit/hari` | Durasi sejak finalisasi jadwal H-1 hingga seluruh pesan tentor & siswa berstatus terkirim. |
| **Kesiapan event pusat** | `100% sebelum H-1` | Seluruh item checklist wajib pada event pusat berstatus `Selesai` maksimal pada H-1 pukul 17.00. |
| **Pencatatan & SLA respon request siswa** | `100% tercatat` | Seluruh request mapel/ganti jam masuk log sistem dengan status keputusan (`Disetujui`/`Ditolak`) sebelum jadwal harian dibagikan. |

---

## 4. Pengguna & Hak Akses (User Personas & RBAC)

> **Catatan MVP (Single Laptop Pribadi):** Pada Fase 1, aplikasi dijalankan oleh **1 pengguna utama (Admin / Pengelola Jadwal)** di satu laptop Windows 11 tanpa kewajiban sistem login/RBAC multi-user yang rumit. Peran Kepala Cabang dan Admin Cabang Kebumen sebagai akun terpisah disiapkan sebagai ekspansi Fase 3.

| Peran (Role) | Kanal Akses | Tanggung Jawab Operasional | Hak Akses Utama |
| :--- | :--- | :--- | :--- |
| **Admin / Pengelola Jadwal** *(Pengguna Utama MVP)* | **Aplikasi Desktop (Windows 11)** | Menyusun jadwal bulanan, mengelola penyesuaian harian, menginput/mengimpor jadwal Kebumen untuk cek bentrok, menjaring & memproses request siswa, membagikan jadwal harian, dan memantau checklist event. | Akses penuh seluruh modul lokal (CRUD master data, jadwal bulanan & harian, proses request, generator share WA, checklist event, ekspor/cetak laporan, dan backup/restore database). |
| **Kepala Cabang / Koordinator** *(Ekspansi Fase 3)* | **Aplikasi Desktop** *(Saat multi-user)* | Mengawasi kepatuhan kurikulum, utilisasi tentor kontrak vs freelance, menyetujui jadwal bulanan & perubahan berdampak besar, serta memantau kesiapan event pusat. | Read-only seluruh modul, Approve/Reject `Monthly Schedule`, override peringatan kebijakan (tercatat di audit log), lihat & ekspor analitik. *(Di MVP, pengawasan cukup lewat laporan ekspor dari laptop Admin).* |
| **Admin Cabang Induk (Kebumen)** | **Eksternal (Kirim Excel/CSV)** / **Sync (Fase 3)** | Menyediakan dan memperbarui informasi jadwal tentor lintas cabang di Cabang Kebumen agar tidak terjadi tabrakan. | Pada MVP: mengirimkan jadwal Kebumen (Excel/CSV/WA) untuk diinput atau diimpor Admin lokal. Pada Fase 3: akses langsung modul sinkronisasi jadwal Kebumen. |
| **Tentor (Kontrak & Freelance)** | **Eksternal (WhatsApp)** *(Tanpa instalasi desktop)* | Menerima jadwal mengajar harian/bulanan yang akurat dan melaporkan ketidakhadiran/kendala jika ada. | Menerima jadwal mengajar pribadi via WhatsApp (teks/PDF) tanpa perlu menginstal aplikasi desktop. |
| **Siswa / Perwakilan Kelas** | **Eksternal (WhatsApp & Form Ringan)** *(Tanpa instalasi desktop)* | Menerima jadwal belajar harian, menyampaikan request mapel atau permohonan ganti jam pada periode penjaringan. | Menerima pesan WA jadwal harian kelasnya dan mengisi form request mapel/ganti jam (via balasan WA / form online ringan seperti Google Form). |

---

## 5. Ruang Lingkup (Scope)

### In-Scope (MVP — Single Laptop Windows 11 Pribadi)
1. Aplikasi desktop **single-laptop Windows 11** berbasis Wails (Go + SQLite lokal), tanpa server terpisah dan tanpa login kompleks — cukup 1 file `.exe` + 1 file database SQLite + Auto-Backup lokal.
2. Pengalaman desktop produktif: *keyboard shortcuts*, *drag-and-drop* penjadwalan, dan *Windows desktop notifications*.
3. Pengelolaan Master Data (Cabang, Program, Mapel, Kelas, Kuota Mapel Bulanan, Tentor Kontrak/Freelance, Siswa, Slot Jam, Ruangan).
4. Penyusunan & publikasi Jadwal Bulanan dengan validator real-time (aturan 3x/minggu, komposisi mapel bulanan, prioritas tentor kontrak).
5. Deteksi anti-bentrok tentor lintas cabang dengan Cabang Kebumen (induk) melalui input cepat / impor Excel-CSV lokal, termasuk pengaturan *travel buffer* dan cek ulang H-1/Hari H.
6. Turunan Jadwal Harian otomatis, penyesuaian cepat Hari H, dan audit log perubahan lokal.
7. Distribusi (share) jadwal harian terpersonalisasi ke tentor & siswa langsung lewat WhatsApp Desktop (`whatsapp://`) / clipboard instan (serta opsi WhatsApp Gateway di fase lanjutan) + log status pengiriman.
8. Pengingat penjaringan, pencatatan (input manual maupun impor CSV form online), dan approval request mapel / ganti jam dari siswa.
9. Manajemen persiapan event pusat (kalender, template checklist Try Out & pembukaan kelas semester 2, PIC, deadline, notifikasi desktop, blokir bentrok jadwal reguler).
10. Dashboard monitoring operasional, ekspor langsung ke file lokal (`.xlsx`/`.pdf`), dan cetak (*print*) jadwal cabang.

### Out-of-Scope (Fase Berikutnya / Di Luar MVP Ini)
1. Sistem **multi-user / login RBAC ketat** dan **sinkronisasi multi-PC / cloud real-time** antar laptop atau dengan Cabang Kebumen (ditunda ke Fase 3 agar MVP cepat siap dipakai pribadi).
2. Aplikasi mobile native (Android/iOS) atau portal login mandiri untuk siswa dan tentor (interaksi mereka cukup via WhatsApp & form eksternal ringan).
3. Perhitungan penggajian (*payroll*) otomatis, slip gaji, dan transfer honor tentor (sistem hanya menyediakan data rekap jumlah sesi untuk diekspor ke Excel).
4. Penagihan SPP, kasir, dan akuntansi keuangan siswa.
5. *Learning Management System* (LMS), bank soal Try Out online, dan penilaian ujian siswa.
6. *Full AI Auto-Scheduling* (sistem memberikan validasi, peringatan, dan rekomendasi prioritas, sementara keputusan penempatan akhir tetap dipegang pengelola jadwal).

---

## 6. Kebutuhan Fungsional Detail

### FR-01: Master Data & Konfigurasi Aturan
- **Tujuan**: Menyediakan fondasi data terstruktur dan parameter aturan akademik agar seluruh modul validasi berjalan akurat.
- **Aturan Bisnis**:
  1. Setiap `ClassGroup` memiliki atribut `target_sessions_per_week` dengan nilai default `3` (dapat dikonfigurasi per kelas jika ada program khusus).
  2. Setiap program/kelas memiliki templat `MonthlySubjectQuota` per bulan, misalnya untuk program **UTBK** dalam 1 bulan: `PK = 4 sesi`, `PM = 4 sesi`, `PPU = 4 sesi`, `LBI = 2 sesi`, dll. Total target kuota mapel bulanan harus selaras dengan kapasitas minggu berjalan (mis. ~12 sesi untuk 4 minggu x 3 sesi).
  3. Setiap `Tutor` wajib memiliki status kepegawaian: `Kontrak` atau `Freelance`, daftar mapel yang diampu, daftar `home_branch` / flag `is_shared_with_kebumen`, serta konfigurasi `min_monthly_sessions` / `max_monthly_sessions` (target kuota sesi bulanan).
  4. Setiap `Student` terhubung ke minimal satu `ClassGroup` dan memiliki nomor WhatsApp valid (atau nomor orang tua/perwakilan kelas).
  5. Master `TimeSlot` dan `Room` mendefinisikan slot jam standar dan kapasitas ruang cabang.
- **Fitur Utama**:
  - CRUD Cabang, Program, Mata Pelajaran, Kelas, Siswa, Tentor, Ruangan, dan Slot Jam.
  - Editor Komposisi Mapel Bulanan per Program/Kelas (mendukung duplikasi komposisi dari bulan sebelumnya).
  - Pengaturan global aturan cabang: default *travel buffer* Kebumen (menit), batas pengingat H-1, dan toleransi perubahan jadwal.
- **Kriteria Penerimaan**:
  - Admin dapat membuat kelas baru dengan target `3x/minggu` dan menetapkan komposisi mapel bulanan (contoh UTBK: PK 4x, PM 4x) dalam waktu < 3 menit.
  - Sistem menolak penyimpanan tentor tanpa status `Kontrak`/`Freelance` atau siswa tanpa kontak/kelas.

### FR-02: Penjadwalan Bulanan (Monthly Scheduler)
- **Tujuan**: Menyusun rencana jadwal satu bulan penuh yang memenuhi aturan 3x/minggu, keseimbangan komposisi mapel, dan prioritas tentor kontrak.
- **Aturan Bisnis**:
  1. **Validasi 3x/Minggu per Kelas**: Sistem membagi bulan menjadi minggu kalender (Senin–Minggu atau sesuai aturan cabang). Setiap kelas dievaluasi per minggu dengan status:
     - `Kurang` (merah) jika `< target_sessions_per_week` (mis. 0, 1, atau 2 sesi).
     - `Pas` (hijau) jika `== target_sessions_per_week` (mis. 3 sesi).
     - `Lebih` (kuning/peringatan) jika `> target_sessions_per_week` (mis. >= 4 sesi).
  2. **Validasi Komposisi Mapel Bulanan**: Setiap penempatan sesi langsung memperbarui panel progres komposisi kelas (`terjadwal / target`, contoh `PK: 3/4`, `PM: 4/4`). Kelas belum boleh dipublikasikan tanpa catatan jika ada mapel yang belum atau melebihi kuota (atau membutuhkan persetujuan/override Kepala Cabang).
  3. **Prioritas Tentor Kontrak vs Freelance**:
     - Saat admin memilih tentor pada suatu sesi, dropdown/rekomendasi mengurutkan **Tentor Kontrak yang tersedia di urutan paling atas**, diikuti Tentor Freelance.
     - Sistem menampilkan **peringatan (Soft Warning)** apabila admin memilih Tentor Freelance padahal masih ada Tentor Kontrak kompeten yang tersedia pada slot tersebut dan belum mencapai target kuotanya.
     - Sistem menampilkan indikator peringatan apabila total/rata-rata sesi Tentor Freelance dalam bulan berjalan mendekati (`>= 80%`) atau melampaui rata-rata sesi Tentor Kontrak.
  4. **Alur Status Jadwal Bulanan**: Untuk MVP pribadi, alur disederhanakan menjadi `Draft` -> `Published` (terkunci sebagai acuan jadwal harian setelah melewati checklist validasi mandiri; perubahan setelah `Published` dicatat sebagai revisi). Tahap `Review` oleh peran terpisah bersifat opsional untuk Fase 3 (multi-user).
- **Fitur Utama**:
  - Tampilan Kalender Bulanan & Matriks Kelas x Minggu.
  - Panel Samping Validator Real-Time: (a) Status 3x/minggu seluruh kelas, (b) Progres kuota mapel per kelas, (c) Rasio beban Tentor Kontrak vs Freelance.
  - Fitur *Copy Week / Copy Month* untuk mempercepat penyusunan pola berulang.
- **Kriteria Penerimaan**:
  - Menggeser atau menambah sesi di kalender bulanan langsung memperbarui hitungan minggu (`3x/minggu`), kuota mapel (`PK 4x, PM 4x`), dan beban tentor secara instan.
  - Jadwal berstatus `Draft` yang memiliki bentrok internal (ruang/kelas/tentor sama di cabang sendiri) tidak dapat dipublikasikan (`Published`).

### FR-03: Anti-Bentrok Tentor dengan Cabang Kebumen (Induk)
- **Tujuan**: Menjamin 0% tabrakan jadwal tentor antara cabang lokal dan Cabang Kebumen (induk), baik saat penyusunan bulanan maupun pada Hari H.
- **Aturan Bisnis**:
  1. **Mekanisme Data Jadwal Kebumen**:
     - *Utama di Fase 1 (Mode Offline / Input Cepat & Impor Excel-CSV)*: Admin mengimpor file Excel/CSV jadwal Cabang Kebumen atau menginput jadwal eksternal tentor secara manual ke database SQLite lokal (`TutorExternalSchedule`) sehingga pengecekan bentrok berjalan 100% offline di laptop pribadi.
     - *Ekspansi Fase 3 (Mode Hybrid Cloud / Shared Sync)*: Jika nantinya Cabang Kebumen mengoperasikan aplikasi yang sama, sistem melakukan sinkronisasi jadwal tentor lintas cabang secara otomatis saat terhubung ke internet (disertai stempel waktu sinkronisasi terakhir).
  2. **Aturan Bentrok & *Travel Buffer***:
     - **Hard Block (Dilarang Keras)**: Jika jam sesi tentor di cabang **overlap** (beririsan, bahkan 1 menit) dengan jadwal tentor tersebut di Cabang Kebumen pada tanggal yang sama, sistem **memblokir** penugasan dan menampilkan detail sesi Kebumen yang bertabrakan (jam, cabang, keterangan).
     - **Soft Warning (*Travel Buffer*)**: Jika tidak overlap namun jeda waktu antar sesi Kebumen dan cabang lokal lebih kecil dari parameter `travel_buffer_minutes` (default mis. `60 menit`), sistem menampilkan peringatan kuning yang meminta konfirmasi/alasan atau penggantian tentor.
  3. **Cek Ulang Otomatis H-1 & Hari H**: Selama aplikasi desktop berjalan (atau saat dibuka), sistem menjalankan validasi ulang terjadwal pada H-1 sore (mis. pukul 18.00 sebelum share jadwal) dan segera setelah ada impor/sinkronisasi baru dari Kebumen pada Hari H. Jika muncul konflik baru, sistem memunculkan *desktop alert* dan banner prioritas tinggi di panel Jadwal Harian.
- **Fitur Utama**:
  - Panel "Ketersediaan Lintas Cabang (Kebumen)" per tentor dan per tanggal.
  - Impor *drag-and-drop* file Excel/CSV jadwal Cabang Kebumen dengan pratinjau deteksi konflik.
  - Indikator status sinkronisasi Kebumen (`Terakhir diperbarui: DD/MM HH:mm`).
  - Alert banner konflik Hari H dengan tombol cepat "Cari Tentor Pengganti" (memprioritaskan Tentor Kontrak yang bebas bentrok).
- **Kriteria Penerimaan**:
  - Admin tidak dapat menyimpan sesi yang waktunya overlap dengan jadwal tentor yang sama di Cabang Kebumen (berjalan lancar bahkan tanpa internet).
  - Jika jadwal Cabang Kebumen yang baru diimpor/disinkronkan pada Hari H bertabrakan dengan jadwal cabang lokal yang sudah terbit, sistem menandai sesi lokal tersebut dengan status `Konflik Kebumen` dan memblokir pengiriman pesan WA sebelum diselesaikan.

### FR-04: Penjadwalan Harian (Daily Operations)
- **Tujuan**: Menurunkan rencana jadwal bulanan menjadi jadwal operasional harian yang siap dieksekusi serta menangani perubahan mendadak pada H-1 / Hari H secara terkontrol.
- **Aturan Bisnis**:
  1. Jadwal harian otomatis dihasilkan dari `ScheduleSession` pada jadwal bulanan yang berstatus `Published` (tidak perlu input ulang).
  2. Admin dapat melakukan penyesuaian cepat pada H-1 atau Hari H: ganti tentor, tukar mapel, ubah jam, pindah ruang, tandai libur/batal, atau *reschedule* ke hari lain dalam minggu yang sama.
  3. Setiap edit pada jadwal harian langsung memicu 4 pengecekan real-time:
     - Cek bentrok ruang/kelas/tentor internal + **cek bentrok Cabang Kebumen** (`FR-03`).
     - Cek dampak terhadap target **3x/minggu** kelas terkait (peringatan jika pembatalan membuat minggu kelas turun menjadi `< 3x` dan saran *reschedule*).
     - Cek dampak terhadap **komposisi mapel bulanan** (mis. jika mengganti mapel PK menjadi PM, sistem menunjukkan perubahan saldo kuota bulanan kelas tersebut).
     - Cek dampak terhadap rasio **Tentor Kontrak vs Freelance**.
  4. Setiap perubahan setelah jadwal harian dibagikan wajib mencatat *audit log* (siapa mengubah, kapan, nilai lama -> baru, alasan perubahan).
- **Fitur Utama**:
  - Tampilan Agenda Harian per Jam, per Kelas, dan per Ruangan.
  - Tombol cepat aksi Hari H: `Ganti Tentor`, `Ubah Jam/Ruang`, `Tukar Mapel`, `Reschedule`, `Batalkan Sesi`.
  - Checklist Kesiapan Harian (H-1) sebelum tombol `Share Jadwal` aktif: 0 konflik Kebumen, seluruh sesi punya tentor & ruang.
- **Kriteria Penerimaan**:
  - Jadwal harian untuk tanggal berjalan langsung tampil otomatis begitu jadwal bulanan dipublikasikan.
  - Mengubah mapel atau membatalkan sesi di jadwal harian langsung memperbarui angka progres komposisi mapel bulanan dan hitungan mingguan kelas pada layar yang sama.

### FR-05: Share Jadwal Harian ke Tentor & Siswa yang Bersangkutan
- **Tujuan**: Memastikan setiap tentor dan siswa menerima jadwal harian yang akurat, relevan hanya untuk dirinya/kelasnya, tepat waktu, dan terdokumentasi langsung dari perangkat desktop Admin.
- **Aturan Bisnis**:
  1. **Personalisasi Konten**:
     - **Tentor** hanya menerima daftar sesi yang ia ajar pada hari tersebut (jam, kelas, mapel, ruang, catatan khusus).
     - **Siswa / Perwakilan Kelas** hanya menerima jadwal sesi untuk kelasnya pada hari tersebut (jam, mapel, nama tentor, ruang, catatan persiapan).
  2. **Pencegahan Salah Kirim & Konflik**: Sistem mencegah pengiriman massal apabila masih ada sesi berstatus `Konflik Kebumen` atau belum memiliki tentor/ruang (kecuali admin menandai pengecualian per sesi).
  3. **Mekanisme Pengiriman Desktop-Native & Gateway**:
     - *Integrasi WhatsApp Desktop / Web (Offline-Friendly Prep)*: Tombol `Buka di WhatsApp` per penerima yang memanggil tautan protokol `whatsapp://send?phone=...&text=...` langsung ke aplikasi **WhatsApp Desktop** yang terpasang di PC Admin, serta tombol `Salin ke Clipboard` 1-klik.
     - *Batch Otomatis / Terjadwal via WhatsApp Gateway*: Saat internet aktif, Admin dapat mengirim seluruh pesan secara massal (1-klik atau terjadwal pukul `19.00 WIB` H-1). Jika PC sedang offline, pengiriman masuk antrean lokal dan muncul pengingat desktop.
     - *Pengingat Desktop OS*: Sistem memunculkan **notifikasi Windows/OS** pada jam H-1 (mis. `19.00 WIB`) jika jadwal besok belum dibagikan.
  4. **Revisi / Update Mendadak Hari H**: Jika terjadi perubahan setelah jadwal terkirim, sistem menyediakan tombol `Kirim Update Jadwal` khusus kepada tentor dan siswa pada kelas yang terdampak saja dengan label `[UPDATE JADWAL]`.
- **Fitur Utama**:
  - Template pesan WhatsApp yang dapat dikustomisasi dengan variabel dinamis (`{nama_tentor}`, `{nama_kelas}`, `{tanggal}`, `{daftar_sesi}`).
  - Panel Antrean Share Harian dengan pratinjau pesan dan tombol `Salin`, `Buka WhatsApp Desktop`, atau `Kirim Batch Gateway`.
  - Log status pengiriman lokal per penerima (`Menunggu`, `Terkirim`, `Gagal`, `Salin Manual`) lengkap dengan timestamp dan tombol `Kirim Ulang`.
- **Kriteria Penerimaan**:
  - Satu klik `Siapkan Share Jadwal Harian` menghasilkan pesan terpisah yang hanya memuat sesi milik masing-masing tentor dan kelas terkait, siap disalin atau dibuka langsung di WhatsApp Desktop.
  - Perubahan jadwal pada satu kelas setelah pengiriman tidak mengirim ulang ke kelas lain yang tidak terdampak saat menggunakan fitur `Kirim Update Jadwal`.

### FR-06: Penjaringan & Manajemen Request Siswa (Mapel / Ganti Jam)
- **Tujuan**: Menstandarkan proses menanyakan kebutuhan siswa (request mapel atau permintaan ganti jam), mencatatnya secara terpusat di aplikasi desktop, dan memvalidasi dampaknya terhadap aturan jadwal sebelum disetujui.
- **Aturan Bisnis**:
  1. **Pengingat / Broadcast Penjaringan Berkala**: Admin menerima pengingat desktop berkala (mis. setiap akhir pekan atau H-2) untuk mengirim pesan ajakan ke grup/perwakilan kelas guna menanyakan apakah ada *request mapel* atau *permintaan ganti jam*. Pesan dapat langsung dibuka via WhatsApp Desktop atau dikirim via Gateway (opsional menyertakan tautan form online ringan seperti Google Form).
  2. **Kanal Pencatatan Request ke Aplikasi Desktop**:
     - *Input Cepat Admin*: Admin menyalin/menginput request yang masuk dari chat WhatsApp siswa langsung ke form pencatatan di aplikasi desktop.
     - *Impor / Sinkronisasi Form Eksternal*: Jika cabang memakai form online ringan (mis. Google Form), hasil isian dapat diimpor via CSV atau disinkronkan saat online ke antrean request aplikasi desktop.
  3. **Jenis & Aturan Request**:
     - `Request Mapel`: Siswa meminta pendalaman mapel tertentu (mis. minta tambahan PK/PM). Sistem mengecek sisa kuota mapel bulanan kelas agar tidak merusak komposisi bulanan secara tak terkontrol.
     - `Ganti Jam / Reschedule`: Siswa meminta pemindahan jam pada hari yang sama atau hari lain. Sistem mengecek ketersediaan ruang, tentor (termasuk anti-bentrok Kebumen), serta menjaga frekuensi kelas tetap `3x/minggu`.
  4. **Alur Status**: `Menunggu Review` -> `Disetujui & Diterapkan` / `Disetujui Sebagian` / `Ditolak (dengan alasan)` -> Generator pesan balasan hasil ke siswa/perwakilan kelas.
- **Fitur Utama**:
  - Generator pesan ajakan/tanya request siswa (siap kirim via WhatsApp Desktop/Gateway).
  - Antrean Request Masuk di aplikasi desktop + tombol impor CSV dari form eksternal.
  - Simulator/Pratinjau Dampak: sebelum Admin klik `Setujui`, sistem menampilkan dampak perubahan terhadap komposisi mapel, target 3x/minggu, ketersediaan tentor kontrak, dan bebas bentrok Kebumen.
- **Kriteria Penerimaan**:
  - Request yang disetujui otomatis memperbarui/membuat draf perubahan pada Jadwal Harian terkait.
  - Request ganti jam yang membuat tentor bentrok dengan Cabang Kebumen ditandai merah pada pratinjau dampak sehingga Admin harus memilih jam atau tentor lain.

### FR-07: Persiapan Event Pusat (Try Out, Pembukaan Kelas Semester 2, dll.)
- **Tujuan**: Memastikan seluruh agenda dari pusat terencana, persiapannya termonitor hingga tuntas melalui aplikasi desktop, dan tidak bertabrakan dengan jadwal KBM reguler cabang.
- **Aturan Bisnis**:
  1. Setiap event pusat dicatat dalam Kalender Event Pusat dengan kategori standar: `Try Out (TO)`, `Pembukaan Kelas Baru (mis. Semester 2)`, `Sosialisasi / Seminar`, atau `Lainnya`.
  2. Setiap kategori memiliki **Template Checklist Persiapan** yang otomatis dibuat saat event ditambahkan:
     - *Contoh Template Try Out*: Konfirmasi kuota peserta cabang, booking/pengaturan ruang ujian, penugasan pengawas/tentor pendamping, pengecekan soal/akses aplikasi dari pusat, pengumuman ke siswa (H-3 & H-1), rekap kehadiran & pengiriman laporan ke pusat.
     - *Contoh Template Pembukaan Kelas Semester 2*: Terima pedoman kurikulum pusat, buka pendataan siswa baru/lanjutan, buat grup kelas & kuota mapel bulanan (`FR-01`), pemetaan kebutuhan tentor kontrak/freelance, penyusunan jadwal perdana (`FR-02`), publikasi ke siswa & orang tua.
  3. Setiap item checklist memiliki `PIC`, `Tenggat (Deadline)`, dan status (`Belum Mulai`, `Berjalan`, `Selesai`).
  4. **Integrasi Anti-Bentrok Event**: Event yang menggunakan ruang cabang atau tentor pada jam tertentu dapat ditandai sebagai *blocking event*. Sistem memberi tanda pada Jadwal Bulanan/Harian dan membantu menandai sesi reguler yang perlu di-*reschedule* agar target `3x/minggu` kelas terdampak tetap terjaga.
- **Fitur Utama**:
  - Kalender & Daftar Event Pusat dengan progress bar kesiapan (`mis. 6/8 tugas selesai`).
  - Pengelola Template Checklist Event.
  - Pengingat otomatis berbasis **Desktop Notification / System Tray Alert** pada `H-3` dan `H-1` untuk item checklist yang mendekati tenggat atau belum selesai.
  - Penanda konflik event terhadap KBM reguler + daftar kelas yang butuh jadwal pengganti.
- **Kriteria Penerimaan**:
  - Membuat event "Try Out Pusat" otomatis menghasilkan daftar checklist standar lengkap dengan PIC dan tanggal tenggat relatif terhadap tanggal event.
  - Penambahan event yang memblokir ruang/tentor pada jam KBM reguler otomatis memunculkan daftar sesi kelas reguler yang perlu dijadwalkan ulang.

### FR-08: Dashboard Monitoring & Laporan
- **Tujuan**: Memberikan visibilitas penuh bagi Admin dan Kepala Cabang terhadap kesehatan operasional harian dan kepatuhan aturan bulanan, beserta kemudahan ekspor & cetak dokumen lokal.
- **Fitur Utama**:
  1. **Ringkasan Operasional Hari Ini**: Total sesi hari ini, status kelengkapan tentor & ruang, alert konflik Cabang Kebumen, status pengiriman share jadwal WA, dan jumlah request siswa pending.
  2. **Monitor Kepatuhan 3x/Minggu**: Daftar kelas pada minggu berjalan yang masih berstatus `Kurang (< 3x)` agar segera dijadwalkan sebelum akhir minggu.
  3. **Matriks Komposisi Mapel Bulanan**: Tabel perbandingan `Target Kuota` vs `Terjadwal` vs `Terlaksana` per kelas dan per mapel (contoh: UTBK-1 -> PK `4/4`, PM `3/4`, PPU `4/4`).
  4. **Monitor Distribusi Tentor (Kontrak vs Freelance)**: Grafik dan tabel perbandingan jumlah sesi & jam mengajar antara Tentor Kontrak dan Tentor Freelance, lengkap dengan peringatan jika rasio freelance terlalu tinggi atau ada tentor kontrak di bawah target minimal.
  5. **Tracker Kesiapan Event Pusat**: Daftar event mendatang dan persentase penyelesaian checklist-nya.
  6. **Ekspor File Lokal & Cetak (Print)**: Simpan langsung (*Save As*) jadwal bulanan, jadwal harian, rekap mengajar tentor, dan laporan komposisi mapel ke folder lokal dalam format `Excel (.xlsx)` dan `PDF`, serta fitur **Cetak Langsung (Print)** untuk papan pengumuman ruang belajar cabang.
- **Kriteria Penerimaan**:
  - Seluruh angka pada dashboard diperbarui real-time secara lokal setelah perubahan data jadwal.
  - Admin/Kepala Cabang dapat menyimpan file Excel rekap sesi mengajar tentor per bulan (terpisah jelas antara Tentor Kontrak dan Freelance) maupun mencetak jadwal harian langsung dari aplikasi desktop tanpa koneksi internet.

---

## 7. Alur Kerja Utama (User Flows)

### 7.1 Siklus Penyusunan & Eksekusi Jadwal (Bulanan -> Harian -> Kebumen -> Request -> Share)

```mermaid
flowchart TD
    A["Setup Master Data dan Kuota Mapel Bulanan"] --> B["Susun Jadwal Bulanan (Draft)"]
    B --> C{"Validasi Aturan Otomatis"}
    C -->|"Kurang 3x/minggu atau Komposisi Mapel belum pas"| B
    C -->|"Tentor bentrok Kebumen (Hard Block)"| B
    C -->|"Peringatan Freelance > Kontrak / Travel Buffer"| D["Review dan Konfirmasi Admin / Kep. Cabang"]
    C -->|"Semua Aturan Terpenuhi"| D
    D -->|"Publish Jadwal Bulanan"| E["Generate Jadwal Harian Otomatis"]
    E --> F["H-2 / H-1: Broadcast Tanya Request Siswa"]
    F --> G["Proses Request Mapel / Ganti Jam dan Cek Dampak"]
    G --> H["H-1 Malam: Cek Ulang Bentrok Cabang Kebumen"]
    H -->|"Ada Konflik Baru"| I["Ganti Tentor (Prioritas Kontrak) / Ubah Jam"]
    I --> H
    H -->|"0 Konflik dan Lengkap"| J["Share Jadwal Harian via WA (Personal ke Tentor dan Kelas)"]
    J --> K{"Ada Perubahan Mendadak Hari H?"}
    K -->|"Ya"| L["Edit Jadwal Harian + Catat Audit Log + Kirim Update WA"]
    K -->|"Tidak"| M["Sesi Terlaksana dan Tercatat di Laporan"]
```

### 7.2 Siklus Persiapan Event Pusat

```mermaid
flowchart LR
    P1["Terima Info Event Pusat (Try Out / Kelas Semester 2)"] --> P2["Input ke Kalender Event dan Pilih Template Checklist"]
    P2 --> P3["Tetapkan PIC dan Tenggat Tiap Tugas"]
    P3 --> P4{"Apakah Memakai Jam / Ruang KBM Reguler?"}
    P4 -->|"Ya"| P5["Blokir Slot di Jadwal dan Reschedule Kelas agar Tetap 3x/Minggu"]
    P4 -->|"Tidak"| P6["Pantau Progres Checklist hingga H-1"]
    P5 --> P6
    P6 --> P7["Event Terlaksana dan Arsip Laporan ke Pusat"]
```

---

## 8. Model Data Konseptual

Berikut entitas inti yang dibutuhkan dalam desain basis data sistem:

| Entitas | Deskripsi | Field Kunci | Relasi Utama |
| :--- | :--- | :--- | :--- |
| `Branch` | Data cabang lokal dan cabang induk (Kebumen). | `id`, `name`, `is_parent` (true untuk Kebumen), `default_travel_buffer_min` | 1:N ke `ClassGroup`, `Room`, `ScheduleSession`, `TutorExternalSchedule` |
| `Program` | Program bimbingan (mis. UTBK, Reguler SMA, SMP). | `id`, `name`, `description` | 1:N ke `ClassGroup`, `MonthlySubjectQuota` |
| `Subject` | Mata pelajaran (mis. PK, PM, PPU, LBI, Fisika). | `id`, `code`, `name` | N:M ke `Tutor`, 1:N ke `MonthlySubjectQuota`, `ScheduleSession` |
| `ClassGroup` | Rombongan belajar / kelas. | `id`, `branch_id`, `program_id`, `name`, `target_weekly_sessions` (default `3`), `status` | N:1 ke `Branch` & `Program`; 1:N ke `Student`, `ScheduleSession` |
| `MonthlySubjectQuota` | Target jumlah sesi per mapel per bulan untuk kelas/program. | `id`, `class_group_id`, `month_year`, `subject_id`, `target_count` | N:1 ke `ClassGroup`, `Subject` |
| `Tutor` | Data tentor kontrak maupun freelance. | `id`, `name`, `phone_wa`, `employment_type` (`CONTRACT` \| `FREELANCE`), `is_shared_kebumen`, `min_monthly_sessions`, `max_monthly_sessions`, `status` | N:M ke `Subject`; 1:N ke `ScheduleSession`, `TutorExternalSchedule` |
| `TutorExternalSchedule` | Jadwal tentor di Cabang Kebumen (induk) untuk deteksi bentrok. | `id`, `tutor_id`, `branch_id` (Kebumen), `date`, `start_time`, `end_time`, `source` (`SYNC` \| `IMPORT` \| `MANUAL`), `notes` | N:1 ke `Tutor`, `Branch` |
| `Student` | Data siswa dan kontak pengiriman jadwal. | `id`, `class_group_id`, `name`, `student_wa`, `parent_wa`, `is_class_rep` | N:1 ke `ClassGroup`; 1:N ke `StudentRequest` |
| `ScheduleSession` | Catatan tiap sesi pembelajaran (bulanan hingga eksekusi harian). | `id`, `class_group_id`, `subject_id`, `tutor_id`, `room_id`, `date`, `start_time`, `end_time`, `week_index`, `month_status` (`DRAFT`\|`REVIEW`\|`PUBLISHED`), `execution_status` (`PLANNED`\|`COMPLETED`\|`CANCELLED`\|`RESCHEDULED`), `kebumen_conflict_status` | N:1 ke `ClassGroup`, `Subject`, `Tutor`, `Room` |
| `StudentRequest` | Pencatatan request mapel atau permohonan ganti jam dari siswa. | `id`, `class_group_id`, `student_id`, `request_type` (`SUBJECT_REQUEST` \| `RESCHEDULE`), `requested_subject_id`, `preferred_date`, `preferred_time`, `reason`, `status` (`PENDING`\|`APPROVED`\|`REJECTED`), `reviewed_by` | N:1 ke `ClassGroup`, `Student`, `Subject` |
| `ShareDeliveryLog` | Riwayat pengiriman pesan jadwal harian ke tentor dan siswa. | `id`, `target_date`, `recipient_type` (`TUTOR`\|`STUDENT`\|`CLASS_REP`), `recipient_id`, `phone_wa`, `message_body`, `is_update_notice`, `status` (`PENDING`\|`SENT`\|`FAILED`\|`MANUAL`), `sent_at` | Referensi ke `Tutor` / `Student` |
| `CentralEvent` | Agenda event dari pusat (Try Out, Pembukaan Kelas Semester 2, dll.). | `id`, `title`, `event_type`, `start_datetime`, `end_datetime`, `blocks_regular_schedule`, `status` | 1:N ke `EventChecklistItem` |
| `EventChecklistItem` | Daftar tugas persiapan untuk setiap event pusat. | `id`, `event_id`, `task_name`, `pic_name`, `due_datetime`, `status` (`TODO`\|`IN_PROGRESS`\|`DONE`) | N:1 ke `CentralEvent` |

---

## 9. Kebutuhan Non-Fungsional (NFR) — Aplikasi Desktop Windows 11

1. **Platform & Kompatibilitas**:
   - Berjalan native di **Windows 11 (64-bit)** memanfaatkan **Microsoft Edge WebView2** bawaan Windows 11 (tanpa perlu membundel browser terpisah).
   - Mendukung resolusi layar laptop/desktop mulai `1366×768` (layar laptop standar) hingga monitor eksternal lebar (`1920×1080+`).
2. **Usability Desktop**:
   - Tata letak multi-panel (*split view*) sehingga kalender jadwal dan panel validator (3x/minggu, kuota mapel, status Kebumen, prioritas kontrak) terlihat bersamaan dalam satu layar.
   - Mendukung interaksi cepat desktop: *drag-and-drop* penjadwalan sesi, klik kanan (*context menu*), *keyboard shortcuts* (`Ctrl+Z`/`Ctrl+Y` Undo/Redo, `Ctrl+S` simpan, navigasi tanggal), serta **Windows Toast / System Tray Notifications** untuk pengingat H-1 dan konflik Kebumen.
3. **Mode Offline-First & Database Lokal**:
   - Seluruh operasi inti (master data, jadwal bulanan, jadwal harian, validasi 3x/minggu, komposisi mapel, cek bentrok Kebumen, ekspor Excel/PDF, dan cetak) **berjalan 100% offline** di laptop pribadi menggunakan 1 file database **SQLite** lokal.
   - Fitur opsional yang memerlukan internet (WhatsApp Gateway otomatis atau Cloud Sync di fase lanjutan) bekerja asinkron dengan antrean lokal.
4. **Performa Lokal**:
   - Validasi bentrok jadwal internal, bentrok Cabang Kebumen, dan penghitungan ulang kuota mapel/mingguan berjalan di Go/SQLite lokal dengan waktu respons `< 200 ms`.
   - Waktu *cold start* aplikasi desktop `< 2 detik` dan ukuran binary installer ringan (`~10–20 MB`).
5. **Instalasi, Backup & Reliabilitas**:
   - Didistribusikan sebagai **single executable / installer mandiri Windows** (`.exe`) tanpa perlu instalasi database atau runtime server terpisah.
   - Fitur **Auto-Backup Database Harian** ke folder lokal pilihan pengguna (dapat diarahkan ke folder sinkronisasi **OneDrive / Google Drive** di laptop Windows 11 sebagai pengaman otomatis) serta tombol **Backup & Restore 1-Klik**.
   - Tersedia mekanisme **fallback manual** (*Salin ke Clipboard* dan *Buka WhatsApp Desktop* via `whatsapp://`) apabila tidak memakai WhatsApp Gateway atau saat offline.
6. **Keamanan & Jejak Audit Lokal**:
   - Untuk MVP pemakaian pribadi di single laptop, aplikasi langsung terbuka ke ruang kerja tanpa login rumit (opsional fitur kunci PIN/password aplikasi di pengaturan jika laptop dipakai bersama).
   - Tetap menyimpan *audit trail* lokal untuk setiap revisi jadwal `Published`, override peringatan, dan keputusan request siswa. Kontrol login RBAC penuh disiapkan untuk ekspansi Fase 3.

### 9.1 Arsitektur & Tech Stack Terpilih (Wails + Go + SQLite)

| Komponen | Teknologi Terpilih | Peran & Alasan Pemilihan |
| :--- | :--- | :--- |
| **Desktop Shell** | **Wails v2** (WebView2 Windows 11) | Menghasilkan aplikasi desktop Windows 11 ringan (`~10–20 MB`) dengan akses API sistem lokal (dialog file, tray, notifikasi, buka `whatsapp://`). |
| **Backend & Domain Logic** | **Go (`1.27+`)** | Menangani aturan bisnis (3x/minggu, kuota mapel bulanan, prioritas kontrak vs freelance, anti-bentrok Kebumen + *travel buffer*, generator pesan WA, auto-backup SQLite). |
| **Frontend UI** | **React + TypeScript + Tailwind CSS** | Membangun UI kalender bulanan, agenda harian *drag-and-drop*, matriks kuota mapel, dan dashboard analitik secara cepat dan responsif di layar laptop. |
| **Database Lokal** | **SQLite (`modernc.org/sqlite`)** | Single-file database offline-first; driver pure-Go menghindarkan kebutuhan compiler C/CGO (MinGW) saat build di Windows 11. |
| **Excel, CSV & Cetak** | **`excelize` (Go) + WebView2 Print/PDF** | Impor jadwal Kebumen / CSV request siswa dan ekspor rekap `.xlsx` secara cepat di Go; cetak langsung & simpan PDF jadwal via native print Windows 11. |

---

## 10. Rekomendasi Tahapan Implementasi (Roadmap)

| Fase | Fokus Utama | Deliverable Kunci |
| :--- | :--- | :--- |
| **Fase 1 (MVP — Single Laptop Windows 11 Pribadi)** | Aplikasi Wails (Go + SQLite) siap pakai pribadi tanpa server & tanpa login rumit. | Aplikasi Windows `.exe` + DB SQLite lokal (`modernc.org/sqlite`), Master data (aturan 3x/minggu, komposisi mapel bulanan, status tentor Kontrak/Freelance), Jadwal Bulanan (`Draft -> Published`) & Harian (*drag-and-drop* + validator), Deteksi Bentrok Kebumen (input manual & impor Excel `excelize` + *travel buffer*), Share instan via **WhatsApp Desktop (`whatsapp://`) & Clipboard**, Cetak jadwal, Ekspor `.xlsx`/`.pdf`, dan Auto-Backup SQLite. |
| **Fase 2 (Otomasi WA, Request Siswa & Event Pusat)** | Mengurangi pekerjaan manual harian dan menertibkan request & event. | Integrasi WhatsApp Gateway API opsional (auto-share terjadwal + antrean offline), Manajemen Request Siswa + impor CSV form online + pratinjau dampak, serta Modul Persiapan Event Pusat (Try Out, Pembukaan Kelas Semester 2) lengkap dengan *Windows Toast / System Tray Reminder*. |
| **Fase 3 (Ekspansi Multi-User/RBAC & Sync Cabang Kebumen)** | Kolaborasi tim cabang & sinkronisasi langsung dengan cabang induk. | Aktivasi login RBAC (Admin vs Kepala Cabang), alur `Review -> Published`, sinkronisasi hybrid cloud/LAN antar-PC & dengan aplikasi Cabang Kebumen secara real-time, analitik lanjutan, dan ekspor terstandar untuk rekap honor/payroll. |

---

## 11. Keputusan Terkunci & Default Operasional Prototype

### Keputusan Teknis yang Sudah Dikunci
- **Platform Target:** Windows 11 (64-bit), pemakaian pribadi di single laptop terlebih dahulu.
- **Arsitektur & Stack:** Aplikasi Desktop *Offline-First* menggunakan **Wails v2 (Go + React/TypeScript + Tailwind CSS)** dengan database lokal **SQLite (`modernc.org/sqlite`)**.

### Keputusan Default Prototype (Dapat Dikonfigurasi di Pengaturan Aplikasi)
Kelima pertanyaan operasional sebelumnya dikunci dengan rekomendasi default terbaik untuk prototype agar langsung siap dipakai:

1. **Format Jadwal Kebumen**: Mendukung 3 cara input sekaligus: **Input Cepat Manual**, **Impor Excel (`.xlsx`) / CSV** (tersedia tombol *Unduh Template Excel Kebumen* dengan kolom `Tanggal`, `Nama Tentor`, `Jam Mulai`, `Jam Selesai`, `Keterangan`), dan **Tempel Cepat (Quick Paste)** dari teks WhatsApp.
2. **Durasi *Travel Buffer* Kebumen**: Default **`60 menit`** (dapat diubah di Pengaturan pada rentang `0–180 menit`).
3. **Pengecualian Aturan 3x/Minggu (Libur/Try Out)**: Target default tetap **`3x/minggu`**, disertai tombol **Tandai Pengecualian Minggu (*Exempt Week*)** per minggu untuk kondisi libur nasional atau Try Out seharian penuh agar tidak menimbulkan peringatan palsu.
4. **Definisi Beban Tentor Kontrak vs Freelance**: Diukur berdasarkan **jumlah sesi mengajar per bulan** (selaras dengan kuota mapel seperti PK 4x, PM 4x), dengan target minimal tentor kontrak default **`24 sesi/bulan`** (dapat diatur per tentor), sambil tetap menampilkan total durasi jam sebagai informasi pendukung.
5. **Share WhatsApp & Request Siswa di Fase 1**: Memakai tombol **Buka WhatsApp Desktop (`whatsapp://send?phone=...&text=...`)** + **Salin Pesan ke Clipboard 1-klik** (tanpa biaya API eksternal) lengkap dengan log status kirim, serta pencatatan Request Siswa di aplikasi + impor CSV Google Form + generator pesan broadcast tanya request ke kelas.
