FROM node:24-alpine
RUN apk upgrade --no-cache
RUN npm install -g npm@11.21.3
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .

# Jalankan sebagai pengguna non-root bawaan image node
RUN chown -R node:node /app
USER node

EXPOSE 3000
CMD ["npm", "run", "dev"]