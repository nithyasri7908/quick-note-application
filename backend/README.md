# QUICK NOTE – Python Flask Backend

Standalone REST API built with **Python**, **Flask**, **Flask-CORS**, and **SQLite** for persistent note storage.

## Endpoints

- `GET /health` — Verifies database connectivity and returns JSON health status.
- `GET /notes` — Lists all notes ordered newest first (`created_at DESC, id DESC`). Supports `?category=` and `?search=` query parameters.
- `POST /notes` — Creates a note (`text`, `category`, `color`). Rejects empty notes with HTTP `400`.
- `PUT /notes/<id>` — Updates an existing note and refreshes `updated_at`.
- `DELETE /notes/<id>` — Deletes a note by ID.

## Local Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
python app.py
```

The API will listen on `http://127.0.0.1:5000`. Verify it with:

```bash
curl http://127.0.0.1:5000/health
```

## Production Deployment (Persistent SQLite Storage)

Deploying the frontend to Netlify only serves static files; this Flask backend must be hosted separately on a Python platform that supports **persistent disk storage** (so notes survive restarts and redeploys).

### Option A: Render Web Service + Persistent Disk

1. Create a **New Web Service** connected to your repository.
2. Set **Root Directory** to `backend`.
3. Set **Build Command** to `pip install -r requirements.txt`.
4. Set **Start Command** to `gunicorn --bind 0.0.0.0:$PORT app:app`.
5. Attach a **Persistent Disk** (e.g., mount path `/var/data`).
6. Configure Environment Variables:
   - `DATABASE_PATH=/var/data/notes.db`
   - `ALLOWED_ORIGINS=https://your-netlify-site.netlify.app`
   - `FLASK_ENV=production`

### Option B: Railway + Volume

1. Create a service from the `backend/` folder.
2. Add a **Volume** mounted at `/data`.
3. Set `DATABASE_PATH=/data/notes.db` and `ALLOWED_ORIGINS=https://your-netlify-site.netlify.app`.
4. Start command: `gunicorn --bind 0.0.0.0:$PORT app:app`.
