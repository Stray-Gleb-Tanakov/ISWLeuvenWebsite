# Node instead of Bun: Bun needs SSE4.2, which the cluster's CPUs don't have.
# Node >= 22.18 runs the .ts sources directly (type stripping), so no build step.

# Install stage
# Pinned: node:24-slim moved to Node 24.23.0 on 3 Dec 2026 and those images never came up on the cluster
# (its old CPUs are picky, see the Bun note). 24.22.3 is what runs there fine. Raise it on purpose, and check.
FROM node:24.22.3-slim AS deps

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev

# Runtime stage
FROM node:24.22.3-slim

WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src

USER node
EXPOSE 3000

CMD ["node", "src/index.ts"]
