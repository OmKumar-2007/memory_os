FROM node:20-alpine

WORKDIR /app

RUN apk add --no-cache libc6-compat
RUN npm install -g bun

COPY apps/web/package.json* ./
COPY apps/web/bun.lock* ./
RUN bun install || npm install

COPY apps/web/ .

EXPOSE 3000

CMD ["bun", "run", "dev"]
