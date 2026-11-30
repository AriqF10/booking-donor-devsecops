# Laporan Insiden – Donorly

Dokumen ini mencatat setiap insiden dan drill sesuai bagian 10 [SOP Penanganan Insiden](SOP-insiden.md). Semua waktu dalam WIB. Nilai secret tidak pernah ditulis di sini.

| ID | Tanggal | Kejadian | Jenis | Level | Status |
|---|---|---|---|---|---|
| INC-03 | 1 Des 2026 | Backend dihentikan untuk menguji alert dan eskalasi | Uji terencana | Critical | Selesai |
| INC-02 | 30 Nov 2026 | Password database produksi terlihat di screenshot terminal | Kebocoran secret | Warning | Terbuka (rotasi dijadwalkan) |
| INC-01 | 30 Nov 2026 | Rilis membuka API tanpa autentikasi, di-rollback otomatis | Drill terencana | Critical | Selesai |
| INC-00 | November 2026 | `JWT_SECRET` tertulis di `docker-compose.yml` yang ter-push | Kebocoran secret | Critical | Selesai |

---

## INC-01 – Rilis membuka API tanpa autentikasi (drill)

| | |
|---|---|
| Tanggal | Senin, 30 November 2026 |
| Jenis | Drill terencana untuk menguji rollback otomatis (Runbook C) |
| Level | Critical sampai rollback terverifikasi |
| Penanggung jawab | Ariq |
| Lingkungan | Produksi, Azure VM `vm-donorly` |
| Status | Selesai |

### Ringkasan

Versi `d2e78bf` dari branch `drill/auth-bypass` sengaja mematikan pemeriksaan autentikasi API. Smoke test di `ansible/release.yml` mendeteksi bahwa `/api/slots` menjawab `200` tanpa token, padahal seharusnya `401`. Sistem langsung mengembalikan kode, image, dan database ke versi `3b42a14`, tanpa campur tangan manusia. Insiden terdeteksi 30 detik setelah rilis dimulai dan pulih 31 detik setelah terdeteksi.

### Kronologi

| Waktu (WIB) | Kejadian |
|---|---|
| 15:37:48 | Rilis `d2e78bf` dimulai: backup database (`pg_dump`), build image, jalankan versi baru |
| 15:38:01 | Versi baru mulai melayani; pemantau eksternal mencatat `200` pertama dari `/api/slots` tanpa token |
| 15:38:17 | Smoke test ketiga gagal: `Status code was 200 and not [401]` |
| 15:38:18 | Insiden tercatat; rollback dimulai: backend versi gagal dihentikan, kode dikembalikan, database dipulihkan dari backup, versi `3b42a14` dijalankan |
| 15:38:30 | Pemantau kembali mendapat `401`, API tertutup lagi |
| 15:38:49 | Verifikasi rollback lulus; catatan insiden JSON disimpan, notifikasi dikirim ke webhook |
| 15:42:49 – 15:43:51 | Drill diulang untuk memastikan hasilnya konsisten: TTD 31 detik, MTTR 31 detik |

### Deteksi

Insiden dideteksi otomatis oleh smoke test keamanan di playbook rilis, bukan oleh pengguna atau alert Grafana. Grafana belum punya alert untuk endpoint terlindung yang menjawab `200` tanpa token, jadi smoke test adalah satu-satunya lapisan yang menangkap kejadian ini.

### Dampak

| Ukuran | Nilai |
|---|---|
| Waktu deteksi (TTD) | 30 detik sejak rilis dimulai |
| Waktu pemulihan (MTTR) | 31 detik sejak terdeteksi |
| API terbuka tanpa login | ±30 detik (15:38:01–15:38:30); 21 dari 200 sampel pemantau mendapat `200` |
| Data yang terekspos | Daftar slot jadwal (tanggal, jam, kuota). Tidak ada data pribadi pendonor |
| Error 5xx | 0 |
| Database | Dipulihkan ke kondisi sebelum rilis (`database_restored: true`); tidak ada transaksi selama drill, jadi tidak ada data yang hilang |

### Akar masalah

Perubahan yang disengaja di branch `drill/auth-bypass` untuk keperluan drill. Branch ini tidak pernah dibuat PR ke `main`. Di alur normal, perubahan seperti ini juga harus lolos review PR dan Security Gate sebelum bisa dirilis.

### Yang berjalan baik

- Celah keamanan tertangkap otomatis oleh smoke test, bukan oleh pengguna.
- Rollback kode, image, dan database berjalan tanpa campur tangan manusia, dan hasilnya sama pada percobaan kedua.
- Catatan insiden (TTD, MTTR, langkah gagal) dan notifikasi terbentuk otomatis.

### Yang perlu diperbaiki

- Versi rusak sempat melayani lalu lintas ±30 detik, karena smoke test baru berjalan setelah versi baru aktif.
- Monitoring tidak punya sinyal untuk API terlindung yang terbuka.

### Tindak lanjut

| Tindakan | Pemilik | Status |
|---|---|---|
| Blue-green deployment: versi baru diuji di samping versi lama sebelum lalu lintas dipindah | Ariq | Terbuka |
| Pemeriksaan berkala `/api/slots` tanpa token, dengan alert bila jawabannya bukan `401` | Ariq | Terbuka |
| SOP insiden diperbarui dengan hasil drill | Ariq | Selesai |

### Bukti

- `evidence/5.3-incident-rollback/sesudah/drill-azure-output.txt` – output playbook (`rescued=1`)
- `evidence/5.3-incident-rollback/sesudah/drill-azure-incident-mttr.json` – catatan insiden otomatis
- `evidence/5.3-incident-rollback/sesudah/drill-azure-pemantau-api.txt` – 200 sampel status `/api/slots`
- `evidence/5.3-incident-rollback/sesudah/webhook-insiden.png` – notifikasi insiden

---

## INC-02 – Password database produksi terlihat di screenshot

| | |
|---|---|
| Tanggal | Senin, 30 November 2026, ±22:31 |
| Jenis | Kebocoran secret (Runbook A) |
| Level | Warning |
| Penanggung jawab | Ariq |
| Status | Terbuka, rotasi dijadwalkan |

**Ringkasan.** Saat memeriksa konfigurasi webhook, perintah `ansible-vault view` dijalankan tanpa filter. Screenshot terminalnya, yang memuat `vault_postgres_password` dalam teks biasa, terkirim ke luar lingkungan tim.

**Dampak.** Rendah. PostgreSQL hanya bisa dijangkau dari jaringan internal `db_net`, port-nya tidak dipublikasikan, dan SSH ke server hanya dari IP admin dengan kunci. Tidak ada tanda penyalahgunaan.

**Akar masalah.** Isi vault ditampilkan seluruhnya, padahal yang dibutuhkan hanya satu baris.

**Tindak lanjut.**

| Tindakan | Pemilik | Status |
|---|---|---|
| Selalu memakai `ansible-vault view ... \| grep <nama>`; jangan screenshot terminal berisi secret | Tim | Selesai (masuk panduan demo) |
| Rotasi password database sesuai Runbook A: `ALTER USER`, perbarui vault, deploy, buat ulang backend | Ariq | Terbuka |

---

## INC-03 – Uji alert: backend dihentikan

| | |
|---|---|
| Tanggal | Selasa, 1 Desember 2026 |
| Jenis | Uji terencana untuk alert dan eskalasi (Runbook D) |
| Level | Critical |
| Penanggung jawab | Ariq |
| Status | Selesai |

**Ringkasan.** Backend dihentikan dengan sengaja, lalu 15 request dikirim ke `/api/slots` dan semuanya mendapat `502`. Kedua alert menyala dan masuk ke kanal yang benar, lalu pesan `resolved` diterima setelah backend dinyalakan kembali.

| Waktu (WIB) | Kejadian |
|---|---|
| ±00:58 | Backend dihentikan; 15 request mendapat `502` |
| 00:59:10 | `Lonjakan error 5xx` Firing (Warning) |
| 00:59:45 | Notifikasi Warning diterima kanal `webhook-demo` |
| 01:00:10 | `Container Donorly mati` (`name: backend`) Firing setelah masa tunggu 2 menit |
| 01:00:23 | Notifikasi Critical diterima kanal `eskalasi-critical` |
| ±01:01 | Backend dinyalakan kembali |
| 01:04:23 | Pesan `resolved` diterima kanal Critical; ketujuh rule kembali Normal |

**Temuan saat persiapan uji.** Sebelum uji ini berhasil, ternyata alert produksi belum pernah benar-benar mengirim notifikasi. Empat masalah ditemukan dan diperbaiki:

| Masalah | Akibat | Perbaikan |
|---|---|---|
| URL webhook Warning belum ada di vault | Notifikasi dikirim ke alamat cadangan `127.0.0.1:9` dan gagal | URL ditambahkan ke vault |
| URL Warning dan Critical di vault sama | Alert Critical masuk ke kanal Warning | Vault diperbaiki (PR #13) |
| cAdvisor v0.49 tidak melihat container di Docker 29 | Alert container selalu *NoData* | Status container ditulis skrip host tiap 15 detik, dibaca node-exporter (PR #12) |
| Metrik daemon Docker salah hitung setelah restart dengan `live-restore` | Nilai 1 container berjalan, padahal 9 | Metrik dicabut (PR #12) |

**Pelajaran.** Alert yang belum pernah diuji dari ujung ke ujung tidak bisa dianggap bekerja. Uji ini sebaiknya diulang setiap kali konfigurasi alert atau vault berubah.

**Bukti.** `evidence/5.2-monitoring-alert/sesudah/`: `alert-rules-container-firing.png`, `alert-rules-5xx-firing.png`, `webhook-critical-container-backend.png`, `webhook-warning-5xx.png`, `webhook-critical-resolved.png`, `alert-rules-pulih.png`.

---

## INC-00 – `JWT_SECRET` ter-push ke GitHub

| | |
|---|---|
| Tanggal | November 2026 (tahap pengembangan lokal) |
| Jenis | Kebocoran secret (Runbook A) |
| Level | Critical |
| Status | Selesai |

**Ringkasan.** `JWT_SECRET` tertulis langsung di `docker-compose.yml` dan ter-push ke GitHub. Secret dipindah ke `.env` (tidak di-commit) dan dirotasi, sehingga semua token lama tidak berlaku. Commit diperbaiki dengan `--amend` + `--force-with-lease`, lalu `origin/main` diverifikasi bersih. Laporan Gitleaks yang ikut memuat secret dihapus dari folder evidence.

**Pencegahan yang kemudian dipasang.** Gitleaks wajib lulus di setiap PR. Ruleset `main` memblokir merge tanpa Security Gate. Secret produksi hanya disimpan di ansible-vault.
