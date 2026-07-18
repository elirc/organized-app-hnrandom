# Build stage
FROM node:22-alpine AS builder
WORKDIR /app

COPY backend/package.json backend/package-lock.json ./backend/
COPY frontend/package.json frontend/package-lock.json ./frontend/

RUN cd backend && npm ci
RUN cd frontend && npm ci

COPY backend ./backend
COPY frontend ./frontend

RUN cd backend && npm run build
RUN cd frontend && npm run build

# Runtime stage
FROM node:22-alpine
WORKDIR /app

COPY --from=builder /app/backend/package.json /app/backend/package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/backend/dist ./dist
COPY --from=builder /app/backend/public ./public

ENV DATABASE_PATH=/data/ai-observer.duckdb
ENV API_PORT=8080
ENV OTLP_PORT=4318
ENV LOG_LEVEL=info

RUN mkdir -p /data
VOLUME ["/data"]

EXPOSE 8080 4318

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1

CMD ["node", "dist/index.js"]