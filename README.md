# Doc Diane Clinic: Backend (API)

NestJS + Prisma API. Setup steps are in the [main README](../README.md).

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
