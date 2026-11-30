# ---------- Tahap 1: build ----------
FROM node:24-alpine AS build
RUN apk upgrade --no-cache
WORKDIR /app
COPY package*.json ./
# npm ci memasang versi persis dari package-lock.json (build yang bisa diulang)
RUN npm ci --no-audit --no-fund
COPY . .
# Di mode produksi, variabel NEXT_PUBLIC_* dibakar ke bundle saat build
ENV NEXT_PUBLIC_API_BASE_URL=/api \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---------- Tahap 2: runtime (image yang dijalankan dan dipindai Trivy) ----------
FROM node:24-alpine
# Perbarui paket OS dan buang npm/yarn/corepack yang tidak dibutuhkan saat runtime
RUN apk upgrade --no-cache \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
              /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
              /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1
CMD ["node", "server.js"]