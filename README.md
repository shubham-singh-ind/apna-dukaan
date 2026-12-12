# Apna Dukaan

Hyperlocal neighborhood shop discovery platform (MVP). See [PROJECT.md](PROJECT.md) for the PRD + HLD.

**AI agents / new contributors: start with [AGENTS.md](AGENTS.md)** (codebase map + rules),
[docs/API.md](docs/API.md) and [docs/HISTORY.md](docs/HISTORY.md). Deploy: [PLESK.md](PLESK.md).

## Stack

- **Next.js 15** (App Router, SSR) — public site + admin panel + versioned API routes
- **MySQL** via **Prisma**, hosted on **Plesk**
- Shop photos on local disk (`UPLOAD_DIR`)
- **JWT** cookie auth for the admin panel; Bearer JWT for the owner mobile app (`/api/v1/owner/*`)

> Note: The HLD describes a separate Node/Express backend. The MVP ships the API as
> Next.js route handlers under `/api/v1/*` for speed; it can be extracted into a
> standalone service later without changing the data model.

## Project structure

```
prisma/
  schema.prisma        # data model (PROJECT.md §7)
  seed.ts              # default admin + sample shop
src/
  app/
    (public)/          # homepage, listing, shop detail, search
    admin/             # dashboard, login, shops, approvals, owners, categories, localities
    api/v1/            # public, /admin (cookie) and /owner (Bearer) route handlers
    uploads/           # serves photos from UPLOAD_DIR
  components/          # public/ and admin/ UI components
  lib/                 # db, auth, owner-auth, owner-api, shops, storage, env, api helpers
  types/
```

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env      # then fill in DATABASE_URL (MySQL), JWT_SECRET, UPLOAD_DIR

# 3. Set up the database
npm run db:generate       # generate Prisma client
npm run db:push           # create tables (or db:migrate for migrations)
npm run db:seed           # seed default admin + sample data

# 4. Run
npm run dev               # http://localhost:3000  (admin at /admin)
```

Default seeded admin: `admin@apnadukaan.local` / `changeme123` (override with
`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`).

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start dev server |
| `npm run build` / `start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | Next.js ESLint |
| `npm run db:migrate` | Create + apply a migration |
| `npm run db:studio` | Prisma Studio |
| `npm run db:seed` | Seed data |
```
# apna-dukaan
