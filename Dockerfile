# The hosted app in one container: the API also serves the built frontend. Settings: docs/HOSTING.md
FROM node:24-alpine AS frontend
WORKDIR /app
COPY frontend/package*.json ./
RUN npm ci
COPY frontend .
RUN npm run build

FROM node:24-alpine AS backend
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci
COPY backend .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production WEB_ROOT=/app/web CHECKPOINT_DISABLE=1
COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=backend /app/node_modules/.prisma ./node_modules/.prisma
COPY backend/prisma ./prisma
COPY backend/prisma.config.ts ./
COPY --from=backend /app/dist ./dist
COPY --from=frontend /app/dist ./web
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=60s --retries=12 CMD ["wget", "-q", "--spider", "http://127.0.0.1:3000/api/health"]
# One after the other, so that the three never need memory at the same time.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && { [ \"$RUN_SEED\" != true ] || node dist/prisma/seed.js; } && exec node dist/index.js"]
