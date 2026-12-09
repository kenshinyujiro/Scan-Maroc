# Multi-stage full-stack Node.js 22 container for Google Cloud Run
# Serves both the built Vite React SPA (dist/) and Express geospatial/AI backend on $PORT (default 8080)
FROM node:22-slim AS builder

WORKDIR /app

# Install dependencies first for Docker layer caching
COPY package.json ./
RUN npm install --no-audit --no-fund

# Copy application source (filtered by .dockerignore)
COPY . .

# Verify TypeScript types and build production frontend bundle (dist/)
RUN npm run lint && npm run build

# Strip devDependencies for a smaller, faster-starting Cloud Run image
RUN npm prune --omit=dev

FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY --from=builder --chown=node:node /app/package.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/server.ts ./server.ts
COPY --from=builder --chown=node:node /app/server ./server
COPY --from=builder --chown=node:node /app/src/services ./src/services
COPY --from=builder --chown=node:node /app/src/utils ./src/utils
COPY --from=builder --chown=node:node /app/src/types ./src/types
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/firebase-applet-config.json ./firebase-applet-config.json

USER node

EXPOSE 8080

# Cloud Run injects $PORT dynamically at runtime; server.ts binds 0.0.0.0:$PORT
CMD ["node", "server.ts"]
