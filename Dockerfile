# Full-stack Dockerfile (Express API + Vite Dist) untuk Ubuntu Server (x86_64) & CasaOS
FROM node:22-alpine

WORKDIR /app

COPY package.json bun.lock* package-lock.json* ./
RUN npm install --legacy-peer-deps --no-audit --no-fund && npm install --no-save --legacy-peer-deps react-is --no-audit --no-fund

COPY . .
RUN npm run build && mkdir -p /app/data

ENV NODE_ENV=production
ENV PORT=80
ENV DATA_DIR=/app/data

EXPOSE 80

CMD ["node", "server.ts"]
