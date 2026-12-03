FROM node:22-bookworm-slim AS dependencies
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json .npmrc ./
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN --mount=type=cache,id=supplysphere-npm,target=/root/.npm npm ci --prefer-offline --fetch-retries=4 --fetch-timeout=90000 --maxsockets=8 --no-audit --no-fund && npx prisma generate

FROM dependencies AS api
COPY --chown=node:node api ./api
COPY --chown=node:node prisma ./prisma
COPY --chown=node:node test ./test
COPY --chown=node:node vitest.config.ts ./
ENV BIND_HOST=0.0.0.0 HOSTNAME=0.0.0.0
USER node
CMD ["node_modules/.bin/tsx", "api/start.ts"]

FROM dependencies AS web-builder
COPY app ./app
COPY tsconfig.json next.config.ts postcss.config.mjs ./
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-bookworm-slim AS web
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=web-builder --chown=node:node /app/.next/standalone ./
COPY --from=web-builder --chown=node:node /app/.next/static ./.next/static
USER node
CMD ["node","server.js"]
