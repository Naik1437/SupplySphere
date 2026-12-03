FROM node:25-bookworm-slim AS dependencies
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json .npmrc ./
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN --mount=type=cache,id=supplysphere-npm,target=/root/.npm npm ci --prefer-offline --fetch-retries=4 --fetch-timeout=90000 --maxsockets=8 --no-audit --no-fund && npx prisma generate

# API runtime dependencies only: no test runner or browser tooling, and none of the frontend packages
# (they are bundled into the web image at build time). The repository package.json is not modified.
FROM dependencies AS runtime-modules
# Uninstall first: npm reinstalls the full tree, so prune afterwards or the dev dependencies (newman and its tree) stay in the image.
RUN npm uninstall next react react-dom lucide-react @tanstack/react-query --no-audit --no-fund && npm prune --omit=dev --no-audit --no-fund && npx prisma generate

# Lean production image for the API, worker, migrations and demo seed. Tests are not copied in.
FROM node:25-bookworm-slim AS api
WORKDIR /app
ENV NODE_ENV=production BIND_HOST=0.0.0.0
# The package manager CLI is not needed at runtime (commands call node and tsx directly) and carries its own vulnerable dependencies.
RUN apt-get update && apt-get upgrade -y --no-install-recommends && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/* \n && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
COPY --from=runtime-modules --chown=root:root /app/node_modules ./node_modules
COPY --chown=root:root package.json tsconfig.json ./
COPY --chown=root:root api ./api
COPY --chown=root:root prisma ./prisma
USER node
CMD ["node_modules/.bin/tsx", "api/start.ts"]

# Test image: the full dependency set plus the suites. Used only by compose.test.yaml.
FROM dependencies AS test
COPY tsconfig.json vitest.config.ts ./
COPY api ./api
COPY app ./app
COPY prisma ./prisma
COPY test ./test
# Repository files that the governance, CI and deployment-script tests inspect.
COPY .github ./.github
COPY ops ./ops
COPY scripts ./scripts
COPY Dockerfile compose.yaml compose.production.yaml compose.staging.yaml compose.test.yaml ./
# Windows checkouts may carry CRLF; the scripts run on Linux (repository policy is LF via .gitattributes).
RUN find ops scripts -name '*.sh' -exec sed -i 's/\o15$//' {} +
# tmpfs in the runtime services is noexec, so tests that build executable stubs use the home directory.
ENV EXEC_TMP=/home/node
ENV BIND_HOST=0.0.0.0
USER node
CMD ["npm", "test"]

FROM dependencies AS web-builder
COPY app ./app
COPY tsconfig.json next.config.ts postcss.config.mjs ./
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:25-bookworm-slim AS web
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/* \n && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
COPY --from=web-builder --chown=root:root /app/.next/standalone ./
COPY --from=web-builder --chown=root:root /app/.next/static ./.next/static
USER node
CMD ["node","server.js"]
