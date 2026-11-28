FROM node:22-bookworm-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
  ffmpeg \
  ca-certificates \
  curl \
  && rm -rf /var/lib/apt/lists/*

ARG LITESTREAM_VERSION=v0.3.13
RUN curl -fsSL "https://github.com/benbjohnson/litestream/releases/download/${LITESTREAM_VERSION}/litestream-${LITESTREAM_VERSION}-linux-amd64.tar.gz" \
  | tar -xz -C /usr/local/bin

ENV NODE_ENV=production
ENV PORT=3000
ENV CLIPSTUDIO_DB_PATH=/app/data/clipstudio.db

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/litestream.yml ./litestream.yml
COPY --from=builder /app/pipeline.config.json ./pipeline.config.json

RUN mkdir -p /app/data/backups /app/data/exports /app/data/renders

EXPOSE 3000

CMD ["/bin/sh", "-c", "if [ -n \"$LITESTREAM_BUCKET\" ] && [ ! -f \"$CLIPSTUDIO_DB_PATH\" ]; then litestream restore -if-replica-exists -config /app/litestream.yml \"$CLIPSTUDIO_DB_PATH\"; fi; if [ -n \"$LITESTREAM_BUCKET\" ]; then exec litestream replicate -config /app/litestream.yml -exec \"npx tsx src/server/index.ts\"; else exec npx tsx src/server/index.ts; fi"]
