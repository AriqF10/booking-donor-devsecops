FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .

# Jalanin sebagai pengguna non-root bawaan image node
RUN chown -R node:node /app
USER node

EXPOSE 3000
CMD ["npm", "run", "dev"]