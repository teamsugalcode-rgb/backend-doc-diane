# Doc Diane Clinic

Web version of the clinic's desktop app: patients, prescriptions (with A5 printing) and the medicine list.

- **Backend:** NestJS + Prisma + PostgreSQL ([Supabase](https://supabase.com)), JWT access + refresh tokens
- **Frontend:** Next.js 14 (App Router) + TanStack Query + Zustand + Tailwind
- **Deploy targets:** frontend → Vercel, backend → Render ([render.yaml](render.yaml))

```
DOC DIANE APP/
├── backend-doc-diane/    NestJS API (feature modules per domain), this README
├── frontend-doc-diane/   Next.js UI
└── docs/                 Architecture and rules
```

## Screens

| Screen | Path | Desktop app equivalent |
|---|---|---|
| Dashboard | `/dashboard` | Tile menu |
| Patients | `/patients`, `/patients/:id` | Patients, Prev Prescription |
| Prescriptions | `/prescriptions`, `/prescriptions/new`, `/prescriptions/:id` | Prescription, Load Previous Prescription |
| Print (A5) | `/prescriptions/:id/print` | Print Preview, Print |
| Medicines | `/medicines` | Medicines |
| Users, Roles | `/users`, `/roles/permissions` | Users, user tiles |
| Settings | `/settings` | *New:* doctor, license, PTR, clinic text, logo, watermark and QR code on the printout |
| Audit log | `/audit-log` | *New:* who changed what |

## 1. First-time setup

Prerequisites: Node.js 20+.

**Database password.** Open the Supabase project → **Connect** → **ORMs** → **Prisma**. Copy the `DIRECT_URL` value (port 5432) into `backend-doc-diane/.env` as both `DATABASE_URL` and `DIRECT_URL`, with the database password in place of `[YOUR-PASSWORD]`. Add `?connection_limit=5` to the end of `DATABASE_URL`. If you don't have the password, reset it under **Project Settings → Database**. If it contains `@ # / ? %`, URL-encode it (`@` → `%40`).

```bash
# Backend
cd backend-doc-diane
npm install
npm run db:setup              # creates and locks the tables, adds roles, the admin login and 2,178 medicines
npm run start:dev             # http://localhost:4000/api

# Frontend (second terminal)
cd frontend-doc-diane
npm install
npm run dev                   # http://localhost:3000
```

On a new computer, first copy `.env.example` to `.env` (backend) and to `.env.local` (frontend) and fill them in.

**Admin login.** The username is `admin`. On a new database, the password is the `SEED_ADMIN_PASSWORD` in `backend-doc-diane/.env`. Change it before putting the app online, and never write it in this file. Create one account per person under **Users**.

## 2. Bring over patients and prescriptions from the desktop app

On the computer that has the desktop app's SQL Server database:

```bash
cd backend-doc-diane
npm run desktop:export        # reads MMCH_Data, writes prisma/data/private/*.json
npm run desktop:import        # loads them into the database set in .env
```

For another server: `powershell -File scripts/export-desktop-data.ps1 -Server NAME`. The desktop database is only read. Importing twice does not create duplicates. **Delete `prisma/data/private` afterwards:** it holds patient data in plain text. Desktop user accounts are not imported.

## 3. Printing

Printing uses the browser's dialog. Set it once per computer: the prescription printer, paper **A5**, margins **None**, scale **100%**, and **Headers and footers** off. The browser remembers this.

## 4. Deploy

**Backend → Render.** Create a Blueprint from `backend-doc-diane/render.yaml`, then set `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `CORS_ORIGINS` (your Vercel URL). Run the seed once from your own computer (step 1).

**Frontend → Vercel.** Import the frontend folder and set `NEXT_PUBLIC_API_URL` to `https://<your-render-service>.onrender.com/api`.

## Backend commands

- API: `http://localhost:4000/api` · Swagger: `/api/docs` (development only) · Health: `/api/health`

| Command | What it does |
|---|---|
| `npm run db:setup` | Create tables, lock them, load starting data (safe to repeat) |
| `npm run prisma:push` | Apply changes in `prisma/schema.prisma`, then lock the tables |
| `npm run start:dev` | Development, restarts on file changes |
| `npm run build`, `npm run start:prod` | Production |
| `npm run prisma:studio` | Browse the tables |
| `npm run desktop:export`, `npm run desktop:import` | Bring over desktop app data |

## Troubleshooting

| Problem | Fix |
|---|---|
| `P1000: Authentication failed` | Wrong database password, or `<DB_PASSWORD>` still in `.env`. URL-encode special characters. |
| `P1001: Can't reach database server` | Use the **pooler** host from the Connect dialog. Free Supabase projects pause when idle: open the dashboard and restore it. |
| `Tenant or user not found` | The pooler host is not the one shown in the Connect dialog (`aws-0` / `aws-1`, region). |
| `prepared statement "s0" already exists` | `DATABASE_URL` uses port 6543. Use 5432 (see `.env.example`). |
| CORS errors in the browser | Add the frontend's exact address to `CORS_ORIGINS` and restart. |

## Secrets

`.env` files are gitignored. Never commit them. The backend uses the database connection strings and the Supabase **secret** key (image uploads to `clinic-bucket`). The publishable key is not used. `clinic-bucket` is public: never put patient files in it.

More detail: `docs/ARCHITECTURE.md` in the project folder (not in this repo).
