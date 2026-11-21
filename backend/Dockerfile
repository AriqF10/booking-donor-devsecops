FROM php:8.3-cli-alpine
RUN apk upgrade --no-cache

# Ekstensi yang dibutuhkan CodeIgniter 4 + PostgreSQL
RUN apk add --no-cache postgresql-dev icu-dev oniguruma-dev \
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
CMD ["php", "spark", "serve", "--host", "0.0.0.0", "--port", "8080"]