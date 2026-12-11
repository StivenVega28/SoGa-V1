# syntax=docker/dockerfile:1

# ---------- Build: instala dependencias, genera Prisma y compila API + web ----------
FROM node:24-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json
COPY packages/shared/package.json ./packages/shared/package.json

RUN npm ci

COPY . .
RUN npm run prisma:generate && npm run build

# ---------- Migraciones: usa el CLI de Prisma con el esquema versionado ----------
FROM build AS migrator
WORKDIR /app/apps/api
ENV NODE_ENV=production
CMD ["npx", "prisma", "migrate", "deploy"]

# ---------- Runtime: solo dependencias de la API, dist de API y web ----------
FROM node:24-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PRISMA_SKIP_POSTINSTALL_GENERATE=true

COPY apps/api/package.json ./package.json
RUN npm install --omit=dev --no-audit --no-fund

# Cliente Prisma generado en el build (misma plataforma Linux).
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=build /app/node_modules/@prisma/engines ./node_modules/@prisma/engines

COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/web/dist ./apps/web/dist

EXPOSE 3001

USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:3001/api/salud').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "apps/api/dist/main.js", "--web"]
