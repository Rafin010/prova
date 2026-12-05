# Prova API - production image.
# Node 20 plus a real python3 interpreter, because the sandbox in
# src/sandbox/runner.ts spawns python3/python to execute task code.

FROM node:20-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:20-slim AS runtime
WORKDIR /app

# python3 is the sandbox runtime; ca-certificates keeps outbound HTTPS sane.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    PORT=10000

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# repository.ts resolves the versioned seed as <dist>/seed/tasks.seed.json
COPY --from=build /app/src/seed ./dist/seed
COPY package.json ./

# The JSON stores live in data/ and are seeded on first boot from seed/.
RUN mkdir -p /app/data

EXPOSE 10000
CMD ["node", "dist/index.js"]
