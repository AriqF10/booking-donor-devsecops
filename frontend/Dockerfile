FROM node:24-alpine
RUN apk upgrade --no-cache && npm install -g npm@11.21.3
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .

# Jalankan sebagai pengguna non-root bawaan image node
RUN chown -R node:node /app
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1
CMD ["npm", "run", "dev"]