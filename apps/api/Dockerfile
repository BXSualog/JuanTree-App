FROM node:20-bookworm-slim AS base
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
COPY prisma ./prisma

RUN npm ci --workspace=@juantreeph/api --include-workspace-root

COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN npm run db:generate --workspace=@juantreeph/api || npx prisma generate

WORKDIR /app/apps/api
EXPOSE 3001
CMD ["npm", "run", "dev"]
