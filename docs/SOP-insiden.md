# SOP Penanganan Insiden – Donorly

| | |
|---|---|
| Sistem | Donorly, produksi di Azure VM `vm-donorly` (eastasia), `https://20-2-193-63.sslip.io` |
| Pemilik | Ariq (infrastruktur, rilis), Rafi (aplikasi backend) |
| Berlaku sejak | 30 November 2026 |
| Diuji dengan | Drill rilis rusak di server Azure, 30 November 2026 (bagian 10); uji alert dengan mematikan backend, 1 Desember 2026 |
| Laporan insiden | `docs/laporan-insiden.md` |

## 1. Tujuan dan ruang lingkup

SOP ini mengatur siapa melakukan apa, dan dalam urutan apa, ketika terjadi insiden keamanan atau gangguan pada Donorly. Tujuannya agar insiden cepat terdeteksi, dampaknya dibatasi, layanan kembali ke kondisi aman, dan pelajarannya tercatat.

Ruang lingkupnya:

| Lapisan | Komponen |
|---|---|
| Jaringan Azure | NSG `vm-donorlyNSG`: SSH hanya dari IP admin, publik hanya port 80/443 |
| Host | Ubuntu 22.04, UFW, fail2ban, auditd, SSH hanya kunci publik |
| Aplikasi (Docker Compose) | 10 container di 4 jaringan: `edge_net` (nginx + WAF), `app_net` (frontend, backend), `db_net` (PostgreSQL), `mon_net` (Prometheus, Grafana, Loki, Promtail, cAdvisor, node-exporter) |
| Rantai rilis | Repositori GitHub (branch `main` terkunci ruleset), pipeline Security Gate, playbook Ansible |

Yang dianggap **insiden** adalah kejadian yang mengancam kerahasiaan, integritas, atau ketersediaan sistem, misalnya:

- secret (password database, JWT secret, password vault) terekspos di repositori atau log;
- serangan aktif terhadap aplikasi yang terdeteksi WAF;
- rilis baru yang membuat aplikasi tidak sehat atau membuka celah keamanan;
- kehabisan resource (memori, disk) yang mengganggu layanan;
- akses SSH mencurigakan ke VM.

## 2. Peran dan eskalasi

Setiap insiden dipegang oleh satu **penanggung jawab insiden**, yaitu orang pertama yang menerima atau melihat peringatan, sampai ia menyerahkannya secara eksplisit kepada anggota lain.

| Peran | Orang | Tanggung jawab |
|---|---|---|
| Penanggung jawab insiden | Penerima alert pertama | Memastikan insiden, menentukan level, mengoordinasi langkah, mencatat kronologi |
| Infrastruktur & rilis | Ariq | VM Azure, NSG, nginx/WAF, container, pipeline, monitoring, rilis dan rollback, rotasi secret |
| Aplikasi backend | Rafi | Analisis dan perbaikan bug atau kerentanan di kode backend |

Aturan eskalasi:

- Notifikasi otomatis dari Grafana memakai dua kanal: **Warning** ke contact point `webhook-demo` (diulang tiap 4 jam) dan **Critical** ke `eskalasi-critical` (diulang tiap 15 menit sampai pulih). URL keduanya hanya tersimpan di vault.
- **Critical**: kedua anggota dihubungi lewat grup WhatsApp tim paling lambat 15 menit setelah alert.
- **Warning**: ditangani penerima alert. Dinaikkan ke Critical bila serangan berlanjut, ada indikasi data bocor, atau layanan terganggu.
- Indikasi data pengguna bocor dilaporkan ke dosen pengampu mata kuliah.

## 3. Tingkat keparahan

Level memakai dua nilai yang sama dengan label `severity` pada alert Grafana, sehingga notifikasi otomatis langsung menunjukkan level insiden.

| Level | Kriteria | Pemicu otomatis | Mulai ditangani |
|---|---|---|---|
| Critical | Layanan tidak tersedia, celah keamanan aktif, data mungkin bocor, atau serangan masif | Alert `Container Donorly mati` (container mati atau unhealthy selama 2 menit; menyebut nama container); alert `WAF - Attack Detected (critical)` (>20 serangan diblokir dalam 5 menit); event `release_failed_rolled_back`; Gitleaks menemukan secret | ≤ 15 menit |
| Warning | Ancaman terdeteksi dan tertahan, atau tanda awal gangguan; layanan masih berjalan | Alert `WAF - Attack Detected` (≥1 serangan diblokir per menit); `Lonjakan error 5xx` (>10 dalam 5 menit); `high memory usage` (>85% selama 5 menit); `Disk hampir penuh` (>80% selama 5 menit); `Target monitoring mati` (2 menit); `Percobaan login SSH berulang` (>10 gagal dalam 5 menit); `IP diblokir fail2ban` | ≤ 24 jam |

Secret yang sudah ter-push ke GitHub, termasuk ke branch PR yang belum di-merge, selalu **Critical** walaupun belum ada bukti disalahgunakan.

## 4. Persiapan

Kontrol yang sudah ada sebelum insiden terjadi:

| Fungsi | Kontrol |
|---|---|
| Pencegahan | Ruleset `main`: perubahan wajib lewat PR dan check **Security Gate** (Gitleaks, npm audit, Retire.js, composer audit, Semgrep, KICS, ansible-lint, Trivy, OWASP ZAP); WAF ModSecurity + OWASP CRS; TLS 1.2/1.3 + HSTS; segmentasi 4 jaringan; container non-root, `cap_drop: ALL`, `no-new-privileges`, batas memori/CPU/PID; secret produksi hanya di `ansible/vault-azure.yml` (terenkripsi) dan `.env` server (mode 0600) |
| Deteksi | Healthcheck di 10 service; status setiap container ditulis host tiap 15 detik dan dibaca node-exporter; 9 alert Grafana dengan kanal Warning dan Critical terpisah (dimuat dari repo); dashboard *Ringkasan Layanan* dan *Keamanan*; log semua container serta log SSH, fail2ban, dan auditd host terpusat di Loki |
| Pemulihan | `ansible/release.yml`: backup database sebelum rilis, image bertag hash commit, smoke test, rollback otomatis (kode, image, database), catatan insiden JSON berisi TTD dan MTTR |

Syarat agar pemulihan bisa dijalankan:

- Ansible dijalankan dari WSL di folder repo, dengan kunci SSH dimuat: `eval "$(ssh-agent -s)" && ssh-add ~/.ssh/donorly_azure`.
- IP laptop admin terdaftar di aturan NSG `allow-ssh-admin`. Wi-Fi kampus memblokir port 22, jadi gunakan hotspot atau internet rumah.
- Password vault Ansible dipegang tim, tidak pernah disimpan di repositori atau CI.
- Folder `backups/` dan `incidents/` tidak di-commit dan diperlakukan sebagai data rahasia.
- Image versi lama **tidak boleh** dihapus (`docker image prune -a` dilarang), karena menjadi tujuan rollback.
- Di server, `docker compose up` selalu disertai `APP_VERSION=<tag>`; tanpa itu compose akan memakai tag yang salah.

## 5. Deteksi dan analisis

Insiden diketahui dari salah satu sumber: alert Grafana di webhook, notifikasi rilis gagal, job pipeline merah, container `unhealthy`, atau laporan pengguna. Penanggung jawab menjawab dan mencatat (beserta jamnya):

1. Apa yang terjadi, dan sejak kapan?
2. Komponen mana yang terdampak?
3. Apakah masih berlangsung?
4. Apakah ada data yang terekspos atau berubah?
5. Level berapa (Critical / Warning)?

Masuk ke server dan memeriksa container:

```bash
ssh -i ~/.ssh/donorly_azure donorly@20.2.193.63
cd /opt/donorly
docker compose ps
docker compose logs <service> --tail 50
docker compose images backend frontend
```

Grafana dibuka di `https://20-2-193-63.sslip.io/grafana/` (login user `admin`; password di vault). Akses ini melewati nginx + WAF, wajib login, dan percobaan login dibatasi 10 per menit per IP. Halaman pertama setelah login adalah dashboard *Donorly – Ringkasan Layanan*; dashboard *Donorly – Keamanan* merangkum serangan WAF, login SSH gagal, blokir fail2ban, dan jejak audit Docker. Prometheus dan Loki tetap tidak dibuka ke internet.

Bila akses HTTPS bermasalah, Grafana tetap bisa dibuka lewat tunnel SSH, lalu `http://localhost:3301/grafana/`:

```bash
ssh -i ~/.ssh/donorly_azure -L 3301:127.0.0.1:3001 donorly@20.2.193.63
```

Query Loki (Explore → Loki):

```logql
# semua request yang diblokir WAF
{container=~".*nginx.*"} |= "Access denied with code 403"

# jumlah blokir per IP sumber (15 menit terakhir)
sum by (client) (count_over_time({container=~".*nginx.*"} |= "Access denied with code 403" | regexp `\[client (?P<client>[^\]]+)\]` [15m]))

# jumlah blokir per endpoint
sum by (uri) (count_over_time({container=~".*nginx.*"} |= "Access denied with code 403" | regexp `\[uri "(?P<uri>[^"]+)"\]` [15m]))
```

## 6. Runbook A: kebocoran secret

**Pemicu:** job Gitleaks merah, atau secret ditemukan di file yang ter-push. **Level:** Critical bila sudah sampai GitHub.

Prinsipnya: secret yang sudah sampai GitHub dianggap **sudah bocor**. Membersihkan riwayat Git saja tidak cukup; perbaikan yang sebenarnya adalah **rotasi**.

1. **Tahan.** Jangan merge PR terkait. Ruleset `main` sudah mencegah PR dengan Gitleaks merah masuk.
2. **Tentukan cakupan.** `git fetch --all` lalu `git log --all -S "<potongan secret>" --oneline`. Hasil kosong di semua branch remote berarti belum sampai GitHub; cukup hapus dari lokal dan lanjut ke langkah 4.
3. **Rotasi di produksi.** Secret produksi ada di vault:
   ```bash
   ansible-vault edit ansible/vault-azure.yml
   ```
   - JWT secret: ganti `vault_jwt_secret` dengan nilai baru (`openssl rand -hex 32`). Semua token lama tidak berlaku; pengguna perlu login ulang.
   - Password database: ubah dulu di PostgreSQL, karena `.env` hanya dipakai saat database pertama kali dibuat:
     ```bash
     docker compose exec db psql -U postgres -c "ALTER USER postgres PASSWORD '<baru>';"
     ```
     lalu ganti `vault_postgres_password` dengan nilai yang sama.
   - Terapkan: jalankan `deploy.yml`, lalu buat ulang backend agar membaca `.env` baru:
     ```bash
     APP_VERSION=<tag-yang-berjalan> docker compose up -d --no-build --wait backend
     ```
4. **Bersihkan kode.** Ganti nilai di file dengan referensi variabel (`${JWT_SECRET}`), pastikan `.env` ada di `.gitignore`.
5. **Bersihkan riwayat.** Di branch PR: perbaiki commit lalu `git push --force-with-lease` (force push ke `main` diblokir ruleset). Bila sudah masuk `main`: gunakan `git filter-repo` dengan menonaktifkan ruleset sementara, lalu semua anggota clone ulang.
6. **Bersihkan artefak lain**, misalnya laporan scanner di folder evidence yang ikut memuat secret.
7. **Verifikasi.** Ulangi pencarian langkah 2 (harus kosong) dan pastikan Gitleaks hijau.

**Kasus nyata (November 2026):** `JWT_SECRET` sempat tertulis langsung di `docker-compose.yml` yang ter-push ke GitHub. Secret dipindah ke `.env`, dirotasi, commit diperbaiki dengan `--amend` + `--force-with-lease`, dan `origin/main` diverifikasi bersih.

## 7. Runbook B: serangan terdeteksi WAF

**Pemicu:** alert `WAF - Attack Detected` (Warning) atau `WAF - Attack Detected (critical)` (Critical).

Alert berarti WAF **sudah memblokir** serangan. Tugas runbook ini memastikan tidak ada yang lolos dan memutuskan apakah sumbernya perlu ditahan.

1. **Catat** jam alert, level, dan jumlah serangan di notifikasi.
2. **Analisis di Loki** (bagian 5): IP sumber, endpoint yang diincar, dan jenis serangan.
3. **Cek yang lolos:**
   ```logql
   {container=~".*nginx.*"} |~ "(?i)(union|select|%27|<script)" != "Access denied"
   ```
   Bila ada yang berstatus 200, naikkan ke Critical dan libatkan Rafi.
4. **Tahan bila serangan berlanjut.** Blokir IP di NSG Azure, karena aturan UFW tidak berlaku untuk port yang dipublikasikan Docker:
   ```bash
   az network nsg rule create -g rg-donorly --nsg-name vm-donorlyNSG \
     -n blokir-penyerang --priority 90 --direction Inbound --access Deny \
     --protocol Tcp --source-address-prefixes <IP> --destination-port-ranges 80 443
   ```
   Bila serangan beragam dan masif, naikkan `BLOCKING_PARANOIA` dari `1` ke `2` di `docker-compose.yml` lewat PR, lalu deploy. Risikonya false positive bertambah, jadi uji login dan booking setelahnya.
5. **Berantas.** Bila serangan mengincar celah nyata, Rafi memperbaiki kode; rilis lewat PR dan playbook (Runbook C menjamin rilis rusak tidak bertahan).
6. **Pulihkan.** Hapus aturan NSG (`az network nsg rule delete -g rg-donorly --nsg-name vm-donorlyNSG -n blokir-penyerang`) dan kembalikan `BLOCKING_PARANOIA` ke `1` setelah 24 jam tanpa serangan baru.
7. **Verifikasi.** Alert kembali **Normal** di Grafana, dan payload SQLi uji tetap mendapat `403`.

## 8. Runbook C: rilis gagal dan rollback otomatis

**Pemicu:** playbook berakhir dengan pesan `Rilis <versi> gagal di '<langkah>' dan sudah di-rollback ke <versi lama>`, dan webhook menerima event `release_failed_rolled_back`. **Level:** Critical sampai rollback terverifikasi, lalu turun ke Warning.

Rilis hanya dinyatakan berhasil bila semua healthcheck lolos dan ketiga smoke test memberi jawaban yang diharapkan: `/healthz` 200, `/login` 200, dan `/api/slots` **401 tanpa token**. Smoke test terakhir adalah uji keamanan: rilis yang membuka API tanpa login akan ditolak. Bila salah satu gagal, playbook otomatis mengembalikan kode, image, dan database ke versi sebelumnya, mencatat TTD dan MTTR, lalu mengirim notifikasi.

Tindakan manusia setelah notifikasi masuk:

1. **Pastikan layanan pulih.** `docker compose ps` menunjukkan semua container `healthy`, dan `docker compose images backend` menunjukkan versi `rolled_back_to` dari notifikasi.
2. **Baca penyebabnya.** Field `failed_step` menunjukkan langkah yang gagal. Catatan lengkap ada di `incidents/<waktu>_<versi>.json` (di server dan laptop). Log versi gagal tetap ada di Loki: `{container="donorly-backend-1"}` pada rentang waktu rilis.
3. **Cek dampak ke data.** Bila `database_restored: true`, data yang masuk antara backup dan rollback hilang. Catat rentang waktunya dan informasikan ke pengguna terdampak bila ada.
4. **Perbaiki dan rilis ulang** lewat PR dan playbook yang sama.
5. **Bila rollback ikut gagal:** tetap Critical. Jalankan rollback manual dan, bila perlu, pulihkan database dari backup terbaru (bagian 11).

## 9. Runbook D: container mati atau layanan tidak tersedia

**Pemicu:** alert `Container Donorly mati` (Critical) dengan label `name` berisi container yang bermasalah, sering bersamaan dengan `Lonjakan error 5xx` (Warning). **Level:** Critical.

1. **Pastikan kondisinya.** Di server (`cd /opt/donorly`):
   ```bash
   docker compose ps -a --format "table {{.Name}}\t{{.Status}}"
   cat /var/lib/node_exporter/textfile/donorly.prom
   ```
   Status `Exited` berarti container mati; `(unhealthy)` berarti container berjalan tetapi gagal healthcheck.
2. **Cari penyebabnya.** `docker compose logs <service> --tail 100`, lalu cek apakah baru saja ada rilis (`git log --oneline -1`, folder `incidents/`). Kalau penyebabnya rilis, lanjut ke Runbook C.
3. **Cek resource.** `free -m` dan `df -h /`. Container yang dihentikan karena kehabisan memori terlihat dari `docker inspect -f '{{.State.OOMKilled}}' donorly-<service>-1`.
4. **Nyalakan kembali dengan versi yang sedang berjalan.**
   ```bash
   TAG=$(docker inspect -f '{{.Config.Image}}' donorly-frontend-1 | cut -d: -f2)
   APP_VERSION=$TAG docker compose up -d --no-build --wait <service>
   ```
   Untuk container yang hanya dihentikan (tidak rusak), cukup `docker compose start <service>`.
5. **Verifikasi.** Semua container `healthy`, `curl https://20-2-193-63.sslip.io/api/slots` menjawab `401`, dan kanal Critical menerima pesan `resolved`.

**Uji 1 Desember 2026:** backend dihentikan dengan sengaja. `Lonjakan error 5xx` masuk ke kanal Warning ±1 menit kemudian, `Container Donorly mati` (`name: backend`) masuk ke kanal Critical ±3 menit kemudian, dan pesan `resolved` masuk setelah backend dinyalakan kembali.

## 10. Pascainsiden (post-mortem)

Setiap insiden Critical ditutup dengan post-mortem paling lambat 3 hari setelah pulih. Post-mortem mencari penyebab di sistem dan proses, bukan menyalahkan orang. Contoh di bawah diisi dari **drill di server Azure, 30 November 2026**.

| Bagian | Isi |
|---|---|
| Ringkasan | Rilis `d2e78bf` mematikan pemeriksaan autentikasi API (`/api/slots` menjawab 200 tanpa token). Smoke test menolak rilis, lalu sistem otomatis kembali ke `3b42a14` |
| Kronologi (WIB) | 15:37:48 rilis dimulai → 15:38:01 API mulai terbuka tanpa login → 15:38:18 smoke test 401 gagal, rollback dimulai → 15:38:30 API kembali menolak tanpa token → 15:38:49 verifikasi pulih, notifikasi terkirim |
| Akar masalah | Perubahan disengaja untuk drill (branch `drill/auth-bypass`, tidak pernah di-merge) |
| Dampak | API terbuka tanpa autentikasi sekitar 30 detik (21 dari 200 sampel pemantau menjawab 200). Tidak ada error 5xx. Database dikembalikan ke kondisi sebelum rilis (`database_restored: true`) |
| Waktu deteksi (TTD) | 30 detik sejak rilis dimulai |
| Waktu pemulihan (MTTR) | 31 detik sejak terdeteksi |
| Yang berjalan baik | Celah keamanan terdeteksi otomatis oleh smoke test; rollback kode, image, dan database berjalan tanpa campur tangan manusia; catatan insiden dan notifikasi terbentuk otomatis |
| Yang perlu diperbaiki | Versi rusak sempat melayani lalu lintas selama ±30 detik sebelum smoke test berjalan |
| Tindak lanjut | Pertimbangkan *blue-green deployment*: versi baru diuji dulu di samping versi lama, lalu lalu lintas dipindah setelah lolos smoke test |

Tindak lanjut dicatat sebagai tugas dengan pemilik dan tenggat, lalu ditinjau pada insiden berikutnya. Laporan lengkap setiap insiden disimpan di `docs/laporan-insiden.md`.

## 11. Lampiran: perintah penting

Dari WSL di folder repo, setelah kunci SSH dimuat:

```bash
# rilis versi baru (rollback otomatis bila gagal)
export INCIDENT_WEBHOOK_URL="<url webhook>"
ansible-playbook -i ansible/inventory-azure.ini ansible/deploy.yml --ask-vault-pass
```

Di server (`cd /opt/donorly`):

```bash
# versi yang berjalan dan versi yang tersedia untuk rollback
docker compose images backend frontend
docker image ls | grep donorly

# rollback manual ke versi tertentu
APP_VERSION=<tag-sehat> docker compose up -d --no-build --wait backend frontend nginx

# backup database manual
docker compose exec -T db pg_dump -U postgres -d donorly -Fc > backups/donorly_manual_$(date +%Y%m%d-%H%M%S).dump

# pemulihan database dari backup (hentikan backend dulu)
docker compose stop backend
docker compose exec -T db pg_restore -U postgres -d donorly --clean --if-exists < backups/<file>.dump
APP_VERSION=<tag-sehat> docker compose up -d --no-build --wait backend
```
