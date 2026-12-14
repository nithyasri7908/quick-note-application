"""
QUICK NOTE - SMART NOTE MANAGER
Production Python Flask + SQLite REST API
"""

from __future__ import annotations

import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "data" / "notes.db"
DATABASE_PATH = Path(os.environ.get("DATABASE_PATH", str(DEFAULT_DB_PATH))).expanduser().resolve()

VALID_CATEGORIES = ("Personal", "Study", "Work", "Others")
VALID_COLORS = ("default", "amber", "sage", "sky", "rose", "lavender")
MAX_NOTE_LENGTH = 5000


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def get_db_connection() -> sqlite3.Connection:
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DATABASE_PATH), timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db() -> None:
    with get_db_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                text TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'Personal',
                color TEXT NOT NULL DEFAULT 'default',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_notes_created_at
            ON notes (created_at DESC, id DESC)
            """
        )
        conn.commit()


def serialize_note(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "text": row["text"],
        "category": row["category"],
        "color": row["color"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def parse_allowed_origins() -> list[str]:
    raw_origins = os.environ.get("ALLOWED_ORIGINS", "").strip()
    if raw_origins:
        return [origin.strip().rstrip("/") for origin in raw_origins.split(",") if origin.strip()]

    frontend_url = os.environ.get("FRONTEND_URL", "").strip()
    if frontend_url:
        return [frontend_url.rstrip("/")]

    is_dev = (
        os.environ.get("FLASK_ENV", "").lower() == "development"
        or os.environ.get("FLASK_DEBUG", "").lower() in ("1", "true")
    )
    if is_dev:
        return [
            "http://localhost:3000",
            "http://localhost:5173",
            "http://127.0.0.1:3000",
            "http://127.0.0.1:5173",
        ]

    # In production without ALLOWED_ORIGINS configured, keep origins empty
    # so cross-origin requests are safely denied until explicitly configured.
    return []


def validate_note_payload(
    payload: Any,
    *,
    require_text: bool = True,
    existing: sqlite3.Row | None = None,
) -> tuple[dict[str, str] | None, str | None]:
    if not isinstance(payload, dict):
        return None, "Request body must be a valid JSON object."

    if "text" in payload:
        raw_text = payload.get("text")
        if not isinstance(raw_text, str):
            return None, "Note text must be a string."
        trimmed_text = raw_text.strip()
        if not trimmed_text:
            return None, "Note cannot be empty. Please write something before saving."
        if len(trimmed_text) > MAX_NOTE_LENGTH:
            return None, f"Note exceeds the {MAX_NOTE_LENGTH} character limit."
    elif require_text:
        return None, "Note cannot be empty. Please write something before saving."
    elif existing is not None:
        trimmed_text = existing["text"]
    else:
        return None, "Note text is required."

    if "category" in payload and payload.get("category") is not None:
        category = payload.get("category")
        if not isinstance(category, str) or category not in VALID_CATEGORIES:
            return None, f"Invalid category. Choose one of: {', '.join(VALID_CATEGORIES)}."
    elif existing is not None:
        category = existing["category"]
    else:
        category = "Personal"

    if "color" in payload and payload.get("color") is not None:
        color = payload.get("color")
        if not isinstance(color, str) or color not in VALID_COLORS:
            return None, f"Invalid color. Choose one of: {', '.join(VALID_COLORS)}."
    elif existing is not None:
        color = existing["color"]
    else:
        color = "default"

    return {"text": trimmed_text, "category": category, "color": color}, None


def create_app() -> Flask:
    app = Flask(__name__)
    init_db()

    allowed_origins = parse_allowed_origins()
    CORS(
        app,
        resources={
            r"/*": {
                "origins": allowed_origins,
                "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
                "allow_headers": ["Content-Type", "Authorization"],
            }
        },
        supports_credentials=False,
    )

    @app.get("/health")
    def health_check():
        try:
            with get_db_connection() as conn:
                conn.execute("SELECT 1").fetchone()
            return (
                jsonify(
                    {
                        "status": "ok",
                        "database": "connected",
                        "service": "quick-note-flask-api",
                        "timestamp": utc_now_iso(),
                    }
                ),
                200,
            )
        except sqlite3.Error as exc:
            return (
                jsonify(
                    {
                        "status": "error",
                        "database": "disconnected",
                        "error": f"Database health check failed: {exc}",
                        "timestamp": utc_now_iso(),
                    }
                ),
                500,
            )

    @app.get("/notes")
    def get_notes():
        category_filter = request.args.get("category", "").strip()
        search_query = request.args.get("search", "").strip()

        sql = "SELECT id, text, category, color, created_at, updated_at FROM notes"
        conditions: list[str] = []
        params: list[Any] = []

        if category_filter and category_filter.lower() != "all":
            if category_filter not in VALID_CATEGORIES:
                return (
                    jsonify(
                        {
                            "error": f"Invalid category filter. Must be one of: {', '.join(VALID_CATEGORIES)}."
                        }
                    ),
                    400,
                )
            conditions.append("category = ?")
            params.append(category_filter)

        if search_query:
            conditions.append("LOWER(text) LIKE ?")
            params.append(f"%{search_query.lower()}%")

        if conditions:
            sql += " WHERE " + " AND ".join(conditions)

        sql += " ORDER BY created_at DESC, id DESC"

        try:
            with get_db_connection() as conn:
                rows = conn.execute(sql, params).fetchall()
            notes = [serialize_note(row) for row in rows]
            return jsonify({"notes": notes, "total": len(notes)}), 200
        except sqlite3.Error:
            return jsonify({"error": "Failed to retrieve notes from the database."}), 500

    @app.post("/notes")
    def create_note():
        payload = request.get_json(silent=True)
        if payload is None:
            return jsonify({"error": "Invalid or missing JSON payload."}), 400

        validated, error_msg = validate_note_payload(payload, require_text=True)
        if error_msg or validated is None:
            return jsonify({"error": error_msg or "Invalid note payload."}), 400

        now = utc_now_iso()
        try:
            with get_db_connection() as conn:
                cursor = conn.execute(
                    """
                    INSERT INTO notes (text, category, color, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (
                        validated["text"],
                        validated["category"],
                        validated["color"],
                        now,
                        now,
                    ),
                )
                note_id = cursor.lastrowid
                row = conn.execute(
                    "SELECT id, text, category, color, created_at, updated_at FROM notes WHERE id = ?",
                    (note_id,),
                ).fetchone()
                conn.commit()

            if row is None:
                return jsonify({"error": "Note was saved but could not be retrieved."}), 500

            return (
                jsonify(
                    {
                        "note": serialize_note(row),
                        "message": "Note created successfully.",
                    }
                ),
                201,
            )
        except sqlite3.Error:
            return jsonify({"error": "Failed to save note to the database."}), 500

    @app.put("/notes/<int:note_id>")
    def update_note(note_id: int):
        payload = request.get_json(silent=True)
        if payload is None:
            return jsonify({"error": "Invalid or missing JSON payload."}), 400

        try:
            with get_db_connection() as conn:
                existing = conn.execute(
                    "SELECT id, text, category, color, created_at, updated_at FROM notes WHERE id = ?",
                    (note_id,),
                ).fetchone()
                if existing is None:
                    return jsonify({"error": f"Note with ID {note_id} was not found."}), 404

                validated, error_msg = validate_note_payload(
                    payload,
                    require_text=False,
                    existing=existing,
                )
                if error_msg or validated is None:
                    return jsonify({"error": error_msg or "Invalid note payload."}), 400

                now = utc_now_iso()
                conn.execute(
                    """
                    UPDATE notes
                    SET text = ?, category = ?, color = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        validated["text"],
                        validated["category"],
                        validated["color"],
                        now,
                        note_id,
                    ),
                )
                updated_row = conn.execute(
                    "SELECT id, text, category, color, created_at, updated_at FROM notes WHERE id = ?",
                    (note_id,),
                ).fetchone()
                conn.commit()

            if updated_row is None:
                return jsonify({"error": "Failed to fetch updated note."}), 500

            return (
                jsonify(
                    {
                        "note": serialize_note(updated_row),
                        "message": "Note updated successfully.",
                    }
                ),
                200,
            )
        except sqlite3.Error:
            return jsonify({"error": "Failed to update note in the database."}), 500

    @app.delete("/notes/<int:note_id>")
    def delete_note(note_id: int):
        try:
            with get_db_connection() as conn:
                existing = conn.execute(
                    "SELECT id FROM notes WHERE id = ?",
                    (note_id,),
                ).fetchone()
                if existing is None:
                    return jsonify({"error": f"Note with ID {note_id} was not found."}), 404

                conn.execute("DELETE FROM notes WHERE id = ?", (note_id,))
                conn.commit()

            return (
                jsonify(
                    {
                        "deleted_id": note_id,
                        "message": "Note deleted successfully.",
                    }
                ),
                200,
            )
        except sqlite3.Error:
            return jsonify({"error": "Failed to delete note from the database."}), 500

    @app.errorhandler(HTTPException)
    def handle_http_exception(exc: HTTPException):
        return jsonify({"error": exc.description or exc.name}), exc.code or 500

    @app.errorhandler(Exception)
    def handle_unexpected_exception(_exc: Exception):
        return jsonify({"error": "An unexpected server error occurred."}), 500

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    debug = os.environ.get("FLASK_DEBUG", "").lower() in ("1", "true")
    app.run(host="0.0.0.0", port=port, debug=debug)
