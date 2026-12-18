# ---- Build stage: install everything and compile TypeScript ----------------
FROM node:22-bookworm-slim AS build
WORKDIR /app

# openssl/ca-certificates: Prisma + TLS. python3/make/g++: fallback if the
# better-sqlite3 prebuilt binary is unavailable for the platform.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates python3 make g++ \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- Runtime stage: production dependencies + compiled output ---------------
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev

COPY --from=build /app/dist ./dist

RUN mkdir -p data logs && chown -R node:node /app
USER node

# Apply database migrations, then start the bot.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
