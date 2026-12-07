# Stage 1: Build React + Vite + Tailwind frontend (including /embed.js)
FROM node:22-alpine AS web-builder
WORKDIR /src/web
COPY web/package.json web/package-lock.json* ./
RUN apk add --no-cache python3 make g++ && npm ci
COPY web/ ./
RUN npm run build

# Stage 2: Build pure-Go single binary (CGO_ENABLED=0, embedded web/dist)
FROM golang:1.26-alpine AS go-builder
ARG BUILD_TAGS=""
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . ./
COPY --from=web-builder /src/web/dist ./web/dist
RUN CGO_ENABLED=0 GOOS=linux go build -tags "${BUILD_TAGS}" -trimpath -ldflags="-s -w" -o /out/mintrail ./cmd/mintrail

# Stage 3: Minimal production runtime (Railway / Render / Fly.io ready)
FROM alpine:3.21
RUN apk add --no-cache ca-certificates tzdata && adduser -D -H -u 10001 mintrail
WORKDIR /app
COPY --from=go-builder /out/mintrail /usr/local/bin/mintrail
RUN mkdir -p /data && chown -R mintrail:mintrail /data

USER mintrail
ENV MINTRAIL_ADDR=":8080" \
    MINTRAIL_DB="/data/mintrail.db"
EXPOSE 8080
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1

ENTRYPOINT ["/usr/local/bin/mintrail"]
