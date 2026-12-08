# FoodBridge – Smart Surplus Food Redistribution System

FoodBridge connects food donors with NGOs and volunteers to redistribute surplus food, reduce waste, and track each donation from pickup to delivery.

React + Tailwind frontend · FastAPI backend · Supabase (PostgreSQL, Auth, Storage) · Leaflet/OpenStreetMap maps. Everything runs on free tiers; no credit card or API key is needed for maps.

```
foodbridge/
├── backend/            FastAPI app (app/main.py, routers/, core/, services/, schemas/, utils/), tests/, seed_admin.py
├── frontend/           React + Vite + Tailwind (src/pages, components, context, routes, api)
├── database/schema.sql Tables, constraints, RLS, storage bucket
└── docs/               SEPM documentation (SRS, SDLC, WBS, Gantt, UML, risks, tests, conclusion)
```

## 1. Install the tools
- **Node.js 18+** (https://nodejs.org) – check with `node -v`
- **Python 3.10+** (https://python.org; tick "Add to PATH" on Windows) – check with `python --version`

## 2. Create the Supabase project (free)
1. Sign up at https://supabase.com → **New project** (save the database password).
2. Open **SQL Editor → New query**, paste all of `database/schema.sql`, click **Run**.
3. Open **Project Settings → API** and copy: **Project URL**, **anon public key**, **service_role key**.
4. (Easiest for demos) **Authentication → Providers → Email**: you don't need to change anything; the backend creates users as already confirmed.

## 3. Run the backend
```bash
cd backend
python -m venv venv
# Windows:  venv\Scripts\activate        macOS/Linux:  source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # Windows: copy .env.example .env
```
Edit `backend/.env`: paste `SUPABASE_URL` and the **service_role** key.
Create your admin account, then start the server:
```bash
python seed_admin.py admin@foodbridge.com Admin@12345
uvicorn app.main:app --reload --port 8000
```
Open http://localhost:8000/docs to see the interactive API documentation.

## 4. Run the frontend (new terminal)
```bash
cd frontend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```
Edit `frontend/.env`: paste `VITE_SUPABASE_URL` and the **anon** key (never the service_role key here).
```bash
npm run dev
```
Open http://localhost:5173.

## 5. Demo script (about 5 minutes)
1. Register a **Donor** (pick a location on the map) and an **NGO** (a few km away) and a **Volunteer** in three browsers/incognito windows.
2. Log in as **admin@foodbridge.com** → *Users & verification* → verify the donor and NGO.
3. Donor: **Add food** (with photo, quantity, deadline). The NGO gets an alert.
4. NGO: **Find food** → nearest first, map markers → **Request food**.
5. Donor: **My donations → Requests → Accept**. A volunteer is alerted.
6. Volunteer: **Open pickups → Claim → Mark picked up → Mark delivered**.
7. NGO sees the tracking and history; the impact counters (meals, kg) update; Admin sees statistics. Use **Report issue** to show moderation.
8. Expiry: post food with a deadline 2 minutes ahead; the scheduler sends a warning, then marks it *expired*.

## 6. Run the automated tests
```bash
cd backend && pytest -v
```

## 7. Deploy (free tiers)
- **Backend → Render**: new Web Service, root `backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, add the env vars from `.env`; set `FRONTEND_URL` to your frontend URL.
- **Frontend → Vercel/Netlify**: root `frontend`, build `npm run build`, output `dist`; env vars `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL` (your Render URL). For Netlify add a `_redirects` file containing `/* /index.html 200`.

## Troubleshooting
| Problem | Fix |
|---|---|
| `Set SUPABASE_URL and SUPABASE_SERVICE_KEY` | `backend/.env` missing or not filled |
| CORS error in browser | `FRONTEND_URL` in backend `.env` must match the frontend address |
| "Waiting for admin verification" | Log in as admin and verify the user (or set `REQUIRE_VERIFICATION=false`) |
| Image upload fails | Re-run the last statement of `schema.sql` (creates the `food-images` bucket) |
| 401 after a long idle | Log out and in again (token refreshed automatically by supabase-js in most cases) |
| `relation "profiles" does not exist` | `schema.sql` was not run |

## Security summary (viva points)
- Passwords are handled only by Supabase Auth (hashed). The app issues **JWTs**; FastAPI verifies each one.
- **RBAC**: every endpoint uses `require_role(...)`; React `ProtectedRoute` mirrors this for UX, but the backend is the real gate.
- Public sign-up can never create an `admin` (validated by Pydantic `Literal`).
- The **service-role key lives only in the backend**; RLS is enabled with no public policies, so the browser cannot read tables directly.
- Input validation (Pydantic), image type/size checks, ownership checks on every donation action, atomic "claim pickup" to prevent double assignment.
