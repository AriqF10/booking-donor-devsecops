# Donorly — Booking Sesi Donor Darah dan Medical Checkup

Donorly adalah aplikasi web untuk memesan sesi donor darah dan medical checkup. Pendonor dapat melihat jadwal sesi, memesan sesi, dan memantau status pesanannya. Admin mengelola jadwal dan menyetujui pesanan.

Proyek ini dibuat untuk mata kuliah DevSecOps (S1 Teknik Komputer, Telkom University). Keamanan dimasukkan ke setiap tahap: kode diperiksa otomatis sebelum digabung, rilis ke server kembali sendiri ke versi lama bila gagal, dan aplikasi yang berjalan dipantau lewat log, metrik, dan alert.

## Teknologi

| Komponen | Teknologi |
| --- | --- |
| Frontend | Next.js 16, React 19 |
| Backend API | CodeIgniter 4 (PHP 8.3), JWT |
| Database | PostgreSQL 16 |
| Gateway | nginx + ModSecurity + OWASP CRS (WAF) |
| Monitoring | Prometheus, Grafana, Loki, Promtail, cAdvisor, node-exporter |
| CI | GitHub Actions: Gitleaks, npm audit, Retire.js, composer audit, Semgrep, KICS, ansible-lint, Trivy, OWASP ZAP |
| Deploy | Docker Compose, Ansible, VM Azure (Ubuntu 22.04) |

Semua request masuk lewat nginx + WAF. Container dipisah ke empat jaringan Docker: `edge_net` (nginx), `app_net` (nginx, frontend, backend), `db_net` (backend, database), dan `mon_net` (monitoring). Database hanya dapat dijangkau dari backend.

## Menjalankan di Laptop

Kebutuhan: Git, Docker dengan Docker Compose v2, dan OpenSSL. Di Windows, jalankan perintah berikut dari WSL.

```bash
git clone https://github.com/AriqF10/booking-donor-devsecops.git
cd booking-donor-devsecops

# Buat secret lokal
cp .env.example .env
sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 16)/" .env
sed -i "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
sed -i "s/^GRAFANA_PASSWORD=.*/GRAFANA_PASSWORD=$(openssl rand -hex 16)/" .env

# Jalankan aplikasi, buat tabel, dan isi data demo
docker compose up -d --build --wait db backend frontend nginx
docker compose exec -T backend php spark migrate --all
docker compose exec -T backend php spark db:seed DatabaseSeeder

# Opsional: stack monitoring
docker compose up -d --wait prometheus grafana loki promtail node-exporter cadvisor
```

| Layanan | Alamat | Login |
| --- | --- | --- |
| Aplikasi | http://localhost | `admin@donor.test` / `Admin123!` atau `budi@donor.test` / `User123!` |
| Grafana | http://127.0.0.1:3001 | `admin` / nilai `GRAFANA_PASSWORD` di `.env` |
| Prometheus | http://127.0.0.1:9090 | — |

Akun demo di atas hanya untuk lingkungan lokal. Hentikan aplikasi dengan `docker compose down`; tambahkan `-v` untuk menghapus isi database.

## Pipeline Keamanan

Setiap pull request ke `main` menjalankan `.github/workflows/security.yml`: secret scanning, SCA, SAST, IaC scan, container scan, dan DAST. Job **Security Gate** menggabungkan hasilnya, dan ruleset branch `main` mewajibkan pull request serta Security Gate lulus sebelum merge.

## Deploy ke Server

Deploy dijalankan dengan Ansible dari laptop:

| Playbook | Fungsi |
| --- | --- |
| `ansible/provision.yml` | Hardening server: SSH, UFW, fail2ban, auditd, Docker |
| `ansible/deploy.yml` | Ambil kode, tulis `.env` dari ansible-vault, HTTPS Let's Encrypt, lalu rilis |
| `ansible/release.yml` | Backup database, build image, healthcheck, dan smoke test, dengan rollback otomatis bila gagal |
| `ansible/compliance.yml` | Audit CIS Docker Benchmark |

```bash
cp ansible/inventory-azure.ini.example ansible/inventory-azure.ini   # isi IP dan domain server
ansible-galaxy collection install -r ansible/requirements.yml
ansible-playbook -i ansible/inventory-azure.ini ansible/provision.yml
ansible-playbook -i ansible/inventory-azure.ini ansible/deploy.yml --ask-vault-pass
```

Secret produksi disimpan terenkripsi di `ansible/vault-azure.yml`. Pengembang baru membuat vault sendiri dari `ansible/vault-azure.example.yml`.

## Struktur Repository

| Folder | Isi |
| --- | --- |
| `frontend/`, `backend/` | Kode aplikasi dan Dockerfile |
| `nginx/` | Konfigurasi reverse proxy dan pengecualian WAF |
| `prometheus/`, `promtail/`, `grafana/provisioning/` | Konfigurasi monitoring, logging, dan alert |
| `ansible/` | Provisioning, deploy, rilis dengan rollback, dan audit |
| `.github/workflows/` | Pipeline CI keamanan |
| `docs/` | [SOP penanganan insiden](docs/SOP-insiden.md) dan [laporan insiden](docs/laporan-insiden.md) |
| `evidence/` | Bukti hasil scan dan pengujian |

Penjelasan lengkap tentang perancangan, threat model, instalasi, konfigurasi, rollback, dan logging ada di developer manual proyek ini.

## Oleh

- Muhammad Ariq Fauzy Shidqi (1103220217)
- M Rafi A Syifaa (1103223190)
