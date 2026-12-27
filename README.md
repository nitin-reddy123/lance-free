# lance-free

**Hybrid Quantum–Classical Student Freelancing Platform for Skill Verification and Project Recommendation**

Students prove skills through AI screening, get a GenAI-style verified profile, are grouped by a
hybrid ML–QML clustering pipeline, and are recommended to client projects with match % and reasons.

- Frontend: React + Vite · Backend: Node.js + Express (serves the built frontend)
- Database: PostgreSQL via `DATABASE_URL` (Neon free) · SQLite fallback for local dev
- Auth: hashed passwords (bcrypt) + JWT · Roles: student / client / admin
- Quantum + GenAI: **simulator/demo** in this version (ZZFeatureMap-style fidelity kernel +
  spectral clustering in server code; GenAI-style summaries generated locally). No paid API,
  no real quantum hardware.
- Demo students/projects are seeded once and labelled **Demo**. Delete them in Admin/DB when going real.


## Run on your laptop

Need Node.js 22.5+.

```bash
npm run install:all
npm run build
npm start
```

Open http://localhost:4000 — health check: http://localhost:4000/api/health
(should show `"database":"sqlite"` locally, `"postgres"` on Render+Neon).

Frontend dev mode (hot reload): terminal 1 `npm start`, terminal 2 `npm --prefix frontend run dev`,
open http://localhost:5173.

Local demo admin: `admin@lance-free.local` / `change-this-admin-password` — **change before real use**
(set `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars; admin is created on first boot).

## Deploy free like Terraa (GitHub → Render + Neon)

### 1. Push to GitHub
Create a new empty repo named `lance-free` on GitHub, then in VS Code terminal inside this folder:

```bash
git init
git add .
git commit -m "Add lance-free platform"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/lance-free.git
git push -u origin main
```

Never commit `.env` — it is already in `.gitignore`.

### 2. Create free Neon database
1. Go to https://console.neon.tech → sign in → **New project** → name `lance-free`,
   region **AWS Asia Pacific 1 (Singapore)**, plan **Free**.
2. Open **Connect**, keep connection pooling ON, copy the connection string.
   It starts with `postgresql://`. Do not paste it in chat or code — only in Render (next step).

### 3. Create Render web service
1. https://dashboard.render.com → **New → Web Service** → connect the `lance-free` GitHub repo.
2. Settings:
   - Name: `lance-free` · Branch: `main` · Root directory: *(blank)* · Instance: **Free**
   - Build command:
     ```
     npm install --include=dev && npm --prefix backend install --include=dev && npm --prefix frontend install --include=dev && npm run build
     ```
   - Start command: `npm start`
3. **Environment** tab → add:
   | Key | Value |
   |---|---|
   | `DATABASE_URL` | Neon connection string (paste, starts `postgresql://`) |
   | `JWT_SECRET` | any long random text |
   | `ADMIN_EMAIL` | your admin email |
   | `ADMIN_PASSWORD` | your admin password (type it yourself) |
   | `NODE_ENV` | `production` |
4. **Save, rebuild, and deploy.** When live, open `https://lance-free.onrender.com`
   (your exact URL is shown in Render) and check `/api/health` shows `"database":"postgres"`.

### Free-tier warning
Render Free **sleeps after ~15 minutes** of no visitors; the next opening can take ~1 minute.
Neon data stays permanent across restarts/redeploys. A custom domain is a separate yearly purchase.

### Updating later
Push again to the same GitHub repo — Render auto-deploys. Do not delete the repo/folder.

## API summary
- `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me`
- `GET/POST /api/students` · `GET/DELETE /api/students/:id`
- `GET /api/screening/:domain` · `POST /api/screening/submit` (server-graded)
- `GET/POST /api/projects` · `POST /api/projects/extract-skills` · `DELETE /api/projects/:id`
- `POST /api/pipeline/run` · `GET /api/clusters` · `POST /api/projects/:id/recommendations`
- `POST /api/projects/:id/apply` · `GET /api/applications/mine`
- `POST/GET/DELETE /api/shortlists…` · `GET /api/dashboard` · `GET /api/admin/overview`
- `GET /api/health` · `GET /api/meta`

## Honest limits (Version 1)
- Quantum kernel + clustering = simulator; GenAI summary = local rule-based demo.
- No payments, chat, email verification, or resume file upload yet.
- Screening is MCQ-based; coding-task assessment from the PPT is future work.
