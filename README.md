# QUICK NOTE – SMART NOTE MANAGER

**Tagline:** *Your thoughts, organized.*

QUICK NOTE is a full-stack smart note management dashboard built with **React + TypeScript + Vite + Tailwind CSS** for static hosting on **Netlify**, paired with an independently deployable **Python Flask + SQLite** REST API backend.

---

## Features

- **Dashboard Analytics**: Live counters for Total Notes, Today's Notes, Personal, Study, and Work notes.
- **Full Note CRUD**: Create, read, edit, and delete notes with confirmation dialogs and real-time UI updates.
- **Rich Note Customization**: Category assignment (`Personal`, `Study`, `Work`, `Others`), 6 accessible card color tones, and a live 5,000-character counter.
- **Instant Search & Filtering**: Filter by category from the sidebar or segmented bar and search note content in real time.
- **Light & Dark Themes**: Persistent light/dark mode toggle with WCAG-compliant contrast.
- **Strict API Resilience**: Detects network timeouts, offline backends, CORS failures, server validation errors, and accidental HTML responses without losing unsaved note drafts.
- **Persistent SQLite Storage**: Automatically initializes the `notes` table and preserves data across server restarts.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion
- **Frontend Hosting**: Netlify (`dist` static bundle + `netlify.toml` SPA redirects)
- **Backend**: Python 3.11+, Flask, Flask-CORS, Gunicorn
- **Database**: SQLite (`notes` table with WAL journaling and parameterized SQL queries)

---

## Project Structure

```text
quick-note-application/
├── backend/
│   ├── app.py              # Flask REST API + SQLite initialization & CRUD routes
│   ├── requirements.txt    # Python dependencies (Flask, flask-cors, gunicorn)
│   ├── .env.example        # Backend environment template (CORS, DB path, port)
│   └── README.md           # Backend-specific hosting & persistence guide
├── public/
│   └── favicon.svg         # Brand icon
├── src/
│   ├── components/         # Sidebar, DashboardStats, NoteCard, Modals, Toasts
│   ├── services/api.ts     # REST API client using VITE_API_BASE_URL
│   ├── types/note.ts       # Note models, categories, and color tokens
│   ├── App.tsx             # Main dashboard state & layout
│   ├── index.css           # Tailwind v4 configuration & dark custom-variant
│   └── main.tsx            # React entry point
├── server.ts               # Express + node:sqlite preview server for local unified preview
├── index.html              # HTML entry point & typography setup
├── netlify.toml            # Netlify build command, publish dir (dist), SPA redirect
├── package.json            # Frontend scripts & dependencies
├── .env.example            # Frontend environment template (VITE_API_BASE_URL)
├── .gitignore
└── README.md
```

---

## Environment Variables

### Frontend (`.env` / Netlify Environment Variables)

| Variable | Description | Example |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Base URL of your Python Flask backend (no trailing slash). Required for Netlify production builds. | `https://quick-note-api.onrender.com` |

### Backend (`backend/.env` / Hosting Service Variables)

| Variable | Description | Example |
| :--- | :--- | :--- |
| `DATABASE_PATH` | Absolute path to the persistent SQLite database file. Never store in `/tmp` in production. | `/var/data/notes.db` |
| `ALLOWED_ORIGINS` | Comma-separated list of allowed frontend origins for Flask-CORS (no trailing slash). | `https://your-site.netlify.app` |
| `FLASK_ENV` | Set to `development` locally; omit or set `production` in production. | `production` |
| `PORT` | HTTP port bound by Gunicorn/Flask. | `5000` |

---

## Local Development Instructions

### 1. Start the Python Flask Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
python app.py
```

The Flask API runs at `http://127.0.0.1:5000` and initializes `backend/data/notes.db` automatically.

Verify backend health:

```bash
curl http://127.0.0.1:5000/health
```

### 2. Start the Frontend (Connected to Flask)

In a separate terminal at the project root:

```bash
npm install
cp .env.example .env.local
```

Edit `.env.local` and set:

```env
VITE_API_BASE_URL=http://127.0.0.1:5000
```

Then run Vite directly or the unified dev server:

```bash
npx vite --port=3000 --host=0.0.0.0
```

*(Running `npm run dev` starts `server.ts` on port `3000`, which serves the frontend and `/api/*` backed by SQLite when `VITE_API_BASE_URL` is unset.)*

---

## Production Deployment

Deploying the frontend to Netlify only deploys static assets. You must deploy `backend/` separately to a Python host with persistent disk storage, then connect them via `VITE_API_BASE_URL` and `ALLOWED_ORIGINS`.

### Step 1: Deploy Python Flask Backend (Render with Persistent Disk)

1. Push this repository to GitHub/GitLab.
2. In **Render**, click **New + -> Web Service** and select your repository.
3. Configure service settings:
   - **Root Directory**: `backend`
   - **Runtime**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn --bind 0.0.0.0:$PORT app:app`
4. Under **Disks**, attach a **Persistent Disk**:
   - **Mount Path**: `/var/data`
5. Add **Environment Variables**:
   - `DATABASE_PATH=/var/data/notes.db`
   - `FLASK_ENV=production`
   - `ALLOWED_ORIGINS=https://your-netlify-site.netlify.app` *(update once Netlify gives you your final URL)*
6. Deploy and verify `https://your-flask-service.onrender.com/health` returns JSON `{"status":"ok","database":"connected",...}`.

### Step 2: Deploy Frontend to Netlify

1. In **Netlify**, click **Add new site -> Import an existing project** and select your repository.
2. Netlify reads `netlify.toml` automatically:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
3. Under **Site configuration -> Environment variables**, add:
   - `VITE_API_BASE_URL` = `https://your-flask-service.onrender.com` *(exact HTTPS URL of your deployed Flask backend, no trailing slash)*
4. Deploy the site.
5. Copy your Netlify site URL (e.g., `https://quick-note-manager.netlify.app`) and verify `ALLOWED_ORIGINS` on your Flask backend matches it exactly, then redeploy/restart the backend if you updated `ALLOWED_ORIGINS`.

### Live URLs

- **Frontend (Netlify)**: Deploy via Netlify and set `VITE_API_BASE_URL` to your backend URL.
- **Backend API (Flask)**: Deploy `backend/` to Render/Railway with persistent disk storage at `DATABASE_PATH`.

---

## Database Schema

Table: `notes` (SQLite)

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Unique note identifier |
| `text` | `TEXT` | `NOT NULL` | Trimmed note body (1–5,000 chars) |
| `category` | `TEXT` | `NOT NULL DEFAULT 'Personal'` | `Personal`, `Study`, `Work`, or `Others` |
| `color` | `TEXT` | `NOT NULL DEFAULT 'default'` | `default`, `amber`, `sage`, `sky`, `rose`, `lavender` |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 creation timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 last modified timestamp |

---

## API Documentation

All endpoints accept and return `application/json`.

### `GET /health`

Returns backend and SQLite database status.

```json
{
  "status": "ok",
  "database": "connected",
  "service": "quick-note-flask-api",
  "timestamp": "2026-12-14T16:15:00Z"
}
```

### `GET /notes`

Retrieves all notes sorted newest first (`created_at DESC, id DESC`). Optional query parameters: `category`, `search`.

```json
{
  "notes": [
    {
      "id": 1,
      "text": "Review Flask CORS settings before deploying to Render.",
      "category": "Work",
      "color": "sky",
      "created_at": "2026-12-14T16:15:00Z",
      "updated_at": "2026-12-14T16:15:00Z"
    }
  ],
  "total": 1
}
```

### `POST /notes`

Creates a new note (`201 Created`). Rejects empty/whitespace `text` with `400 Bad Request`.

Request body:

```json
{
  "text": "Prepare study outline for distributed systems.",
  "category": "Study",
  "color": "amber"
}
```

### `PUT /notes/<id>`

Updates an existing note (`200 OK`) and refreshes `updated_at`. Returns `404 Not Found` if missing or `400 Bad Request` if text is empty.

### `DELETE /notes/<id>`

Deletes a note by ID (`200 OK`) or returns `404 Not Found`.

---

## Verification Checklist

- `GET /health` returns JSON `status: ok` and confirms SQLite connectivity.
- Empty notes are rejected server-side with HTTP `400` and preserve the frontend draft.
- Notes persist across page refreshes and backend restarts in SQLite.
- No `localhost` API URLs are embedded in the production frontend build.
