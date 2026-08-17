# AquillarAi

Tree investment monitoring platform. Investors track trees by hectare; stewards geotag field visits; admins manage the system.

See [documentation/](./documentation/) for project docs (plan, demo users, testing procedures, admin design, roadmap).

## Stack

- **Mobile** — Expo React Native + TypeScript + EAS Build (`apps/mobile`)
- **Admin web** — Next.js (`apps/admin-web`)
- **API** — Express + Prisma (`apps/api`)
- **Database** — MySQL 8

## Prerequisites

- Node.js 20+
- Docker (for MySQL)
- npm

## Setup

1. **Start MySQL**

```bash
docker compose up -d
```

2. **Environment**

```bash
copy .env.example .env
copy apps\api\.env.example apps\api\.env
copy apps\admin-web\.env.example apps\admin-web\.env.local
```

3. **Install dependencies**

```bash
npm install
npm run db:generate
npm run db:push
```

4. **Run services** (separate terminals)

```bash
npm run dev:api
npm run dev:admin
npm run dev:mobile
```

## Mobile

- Login / signup with **7-day session** (Grab-style skip login via `expo-secure-store`)
- Investor tabs: Home, Trees, Map, Messages
- Steward tabs: Home, Visits, Map, Messages
- Profile from Home header menu

Set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` for physical devices (use your machine LAN IP, not `localhost`).

## EAS Build

```bash
cd apps/mobile
npx eas build --profile preview
```

## Create admin user

After DB is running, register via API then update role in MySQL:

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'your@email.com';
```

Or use Prisma Studio: `npm run db:studio`
