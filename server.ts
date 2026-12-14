import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {DatabaseSync} from 'node:sqlite';
import dotenv from 'dotenv';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = path.resolve(
  process.env.DATABASE_PATH || path.join(__dirname, 'backend', 'data', 'notes.db'),
);

const VALID_CATEGORIES = ['Personal', 'Study', 'Work', 'Others'] as const;
const VALID_COLORS = ['default', 'amber', 'sage', 'sky', 'rose', 'lavender'] as const;
const MAX_NOTE_LENGTH = 5000;

interface NoteRow {
  id: number;
  text: string;
  category: string;
  color: string;
  created_at: string;
  updated_at: string;
}

function utcNowIso(): string {
  return new Date().toISOString();
}

function initDatabase(): DatabaseSync {
  fs.mkdirSync(path.dirname(DB_PATH), {recursive: true});
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Personal',
      color TEXT NOT NULL DEFAULT 'default',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notes_created_at
    ON notes (created_at DESC, id DESC);
  `);
  return db;
}

const db = initDatabase();

function serializeNote(row: Record<string, unknown>): NoteRow {
  return {
    id: Number(row.id),
    text: String(row.text),
    category: String(row.category),
    color: String(row.color),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function validateNoteBody(
  body: unknown,
  options: {requireText: boolean; existing?: NoteRow},
): {data?: {text: string; category: string; color: string}; error?: string} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {error: 'Request body must be a valid JSON object.'};
  }

  const record = body as Record<string, unknown>;
  let text = '';

  if ('text' in record) {
    if (typeof record.text !== 'string') {
      return {error: 'Note text must be a string.'};
    }
    const trimmed = record.text.trim();
    if (!trimmed) {
      return {error: 'Note cannot be empty. Please write something before saving.'};
    }
    if (trimmed.length > MAX_NOTE_LENGTH) {
      return {error: `Note exceeds the ${MAX_NOTE_LENGTH} character limit.`};
    }
    text = trimmed;
  } else if (options.requireText) {
    return {error: 'Note cannot be empty. Please write something before saving.'};
  } else if (options.existing) {
    text = options.existing.text;
  } else {
    return {error: 'Note text is required.'};
  }

  let category = options.existing?.category ?? 'Personal';
  if ('category' in record && record.category !== undefined && record.category !== null) {
    if (
      typeof record.category !== 'string' ||
      !(VALID_CATEGORIES as readonly string[]).includes(record.category)
    ) {
      return {error: `Invalid category. Choose one of: ${VALID_CATEGORIES.join(', ')}.`};
    }
    category = record.category;
  }

  let color = options.existing?.color ?? 'default';
  if ('color' in record && record.color !== undefined && record.color !== null) {
    if (
      typeof record.color !== 'string' ||
      !(VALID_COLORS as readonly string[]).includes(record.color)
    ) {
      return {error: `Invalid color. Choose one of: ${VALID_COLORS.join(', ')}.`};
    }
    color = record.color;
  }

  return {data: {text, category, color}};
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  const apiRouter = express.Router();

  apiRouter.get('/health', (_req: Request, res: Response) => {
    try {
      db.prepare('SELECT 1').get();
      res.status(200).json({
        status: 'ok',
        database: 'connected',
        service: 'quick-note-sqlite-api',
        timestamp: utcNowIso(),
      });
    } catch (error) {
      res.status(500).json({
        status: 'error',
        database: 'disconnected',
        error: error instanceof Error ? error.message : 'Database check failed.',
        timestamp: utcNowIso(),
      });
    }
  });

  apiRouter.get('/notes', (req: Request, res: Response) => {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    let sql = 'SELECT id, text, category, color, created_at, updated_at FROM notes';
    const conditions: string[] = [];
    const params: string[] = [];

    if (category && category.toLowerCase() !== 'all') {
      if (!(VALID_CATEGORIES as readonly string[]).includes(category)) {
        res.status(400).json({
          error: `Invalid category filter. Must be one of: ${VALID_CATEGORIES.join(', ')}.`,
        });
        return;
      }
      conditions.push('category = ?');
      params.push(category);
    }

    if (search) {
      conditions.push('LOWER(text) LIKE ?');
      params.push(`%${search.toLowerCase()}%`);
    }

    if (conditions.length > 0) {
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }
    sql += ' ORDER BY created_at DESC, id DESC';

    try {
      const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];
      const notes = rows.map(serializeNote);
      res.status(200).json({notes, total: notes.length});
    } catch {
      res.status(500).json({error: 'Failed to retrieve notes from the database.'});
    }
  });

  apiRouter.post('/notes', (req: Request, res: Response) => {
    const validation = validateNoteBody(req.body, {requireText: true});
    if (validation.error || !validation.data) {
      res.status(400).json({error: validation.error || 'Invalid note payload.'});
      return;
    }

    const now = utcNowIso();
    try {
      const insert = db.prepare(
        `INSERT INTO notes (text, category, color, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
      );
      const result = insert.run(
        validation.data.text,
        validation.data.category,
        validation.data.color,
        now,
        now,
      );
      const row = db
        .prepare('SELECT id, text, category, color, created_at, updated_at FROM notes WHERE id = ?')
        .get(Number(result.lastInsertRowid)) as Record<string, unknown> | undefined;

      if (!row) {
        res.status(500).json({error: 'Note was saved but could not be retrieved.'});
        return;
      }

      res.status(201).json({
        note: serializeNote(row),
        message: 'Note created successfully.',
      });
    } catch {
      res.status(500).json({error: 'Failed to save note to the database.'});
    }
  });

  apiRouter.put('/notes/:id', (req: Request, res: Response) => {
    const noteId = Number(req.params.id);
    if (!Number.isInteger(noteId) || noteId <= 0) {
      res.status(400).json({error: 'Invalid note ID.'});
      return;
    }

    try {
      const existingRaw = db
        .prepare('SELECT id, text, category, color, created_at, updated_at FROM notes WHERE id = ?')
        .get(noteId) as Record<string, unknown> | undefined;

      if (!existingRaw) {
        res.status(404).json({error: `Note with ID ${noteId} was not found.`});
        return;
      }

      const existing = serializeNote(existingRaw);
      const validation = validateNoteBody(req.body, {requireText: false, existing});
      if (validation.error || !validation.data) {
        res.status(400).json({error: validation.error || 'Invalid note payload.'});
        return;
      }

      const now = utcNowIso();
      db.prepare(
        `UPDATE notes
         SET text = ?, category = ?, color = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        validation.data.text,
        validation.data.category,
        validation.data.color,
        now,
        noteId,
      );

      const updatedRaw = db
        .prepare('SELECT id, text, category, color, created_at, updated_at FROM notes WHERE id = ?')
        .get(noteId) as Record<string, unknown> | undefined;

      if (!updatedRaw) {
        res.status(500).json({error: 'Failed to fetch updated note.'});
        return;
      }

      res.status(200).json({
        note: serializeNote(updatedRaw),
        message: 'Note updated successfully.',
      });
    } catch {
      res.status(500).json({error: 'Failed to update note in the database.'});
    }
  });

  apiRouter.delete('/notes/:id', (req: Request, res: Response) => {
    const noteId = Number(req.params.id);
    if (!Number.isInteger(noteId) || noteId <= 0) {
      res.status(400).json({error: 'Invalid note ID.'});
      return;
    }

    try {
      const existing = db.prepare('SELECT id FROM notes WHERE id = ?').get(noteId);
      if (!existing) {
        res.status(404).json({error: `Note with ID ${noteId} was not found.`});
        return;
      }

      db.prepare('DELETE FROM notes WHERE id = ?').run(noteId);
      res.status(200).json({
        deleted_id: noteId,
        message: 'Note deleted successfully.',
      });
    } catch {
      res.status(500).json({error: 'Failed to delete note from the database.'});
    }
  });

  apiRouter.use((_req: Request, res: Response) => {
    res.status(404).json({error: 'API endpoint not found.'});
  });

  app.use('/api', apiRouter);

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api')) {
      const message = err instanceof Error ? err.message : 'Invalid request payload.';
      res.status(400).json({error: message});
      return;
    }
    next(err);
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QUICK NOTE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
