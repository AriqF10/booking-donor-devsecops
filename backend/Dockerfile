FROM php:8.3-cli-alpine

# Perbarui paket OS lalu pasang ekstensi yang dibutuhkan CodeIgniter 4 + PostgreSQL.
# RISIKO DITERIMA (KICS "Unpinned Package Version"): versi paket apk tidak dipin
# karena repositori Alpine menghapus versi lama setiap ada patch keamanan, sehingga
# build akan gagal. Kontrol pengganti: apk upgrade di setiap build + Trivy gate.

# kics-scan ignore-line
RUN apk upgrade --no-cache \
    && apk add --no-cache postgresql-dev icu-dev oniguruma-dev \
    && docker-php-ext-install pdo_pgsql pgsql intl mbstring

# Pasang Composer dari image resmi
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app
COPY . /app
RUN composer install --no-dev --no-interaction --optimize-autoloader

# Jalanin sebagai pengguna non-root (least privilege)
RUN adduser -D -u 1000 appuser && chown -R appuser:appuser /app
USER appuser

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
CMD ["php", "spark", "serve", "--host", "0.0.0.0", "--port", "8080"]