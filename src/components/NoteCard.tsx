import {Pencil, Trash2} from 'lucide-react';
import {motion} from 'motion/react';
import {getNoteColorStyle} from '../types/note';
import type {Note} from '../types/note';

interface NoteCardProps {
  note: Note;
  onEdit: (note: Note) => void;
  onDelete: (note: Note) => void;
}

function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function NoteCard({note, onEdit, onDelete}: NoteCardProps) {
  const colorStyle = getNoteColorStyle(note.color);
  const wasEdited =
    note.updated_at &&
    note.created_at &&
    note.updated_at !== note.created_at;

  return (
    <motion.article
      layout="position"
      initial={{opacity: 0, y: 6}}
      animate={{opacity: 1, y: 0}}
      exit={{opacity: 0, scale: 0.98}}
      transition={{duration: 0.16, ease: [0.16, 1, 0.3, 1]}}
      className={`group flex flex-col justify-between rounded-xl border p-5 transition-colors duration-150 ${colorStyle.cardClass}`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {note.category}
            </span>
            <span aria-hidden="true">·</span>
            <time
              dateTime={note.created_at}
              className="font-mono text-[11px] tabular-nums"
            >
              {formatDateTime(note.created_at)}
            </time>
            {wasEdited && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  title={`Updated ${formatDateTime(note.updated_at)}`}
                  className="text-slate-400 dark:text-slate-500"
                >
                  Edited
                </span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(note)}
              aria-label={`Edit note from ${note.category}`}
              title="Edit note"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-slate-900/5 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(note)}
              aria-label={`Delete note from ${note.category}`}
              title="Delete note"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-rose-500/10 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800 dark:text-slate-100">
          {note.text}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-900/5 pt-3 text-xs text-slate-400 dark:border-white/5 dark:text-slate-500">
        <span className="font-mono tabular-nums">
          {note.text.length} {note.text.length === 1 ? 'char' : 'chars'}
        </span>
        <span>{colorStyle.label}</span>
      </div>
    </motion.article>
  );
}
