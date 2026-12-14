import {AlertCircle, Check, Loader2, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import type {FormEvent, KeyboardEvent} from 'react';
import {
  MAX_NOTE_LENGTH,
  NOTE_CATEGORIES,
  NOTE_COLOR_OPTIONS,
} from '../types/note';
import type {Note, NoteCategory, NoteColor, NotePayload} from '../types/note';

interface NoteEditorModalProps {
  isOpen: boolean;
  editingNote: Note | null;
  onClose: () => void;
  onSave: (payload: NotePayload, existingId?: number) => Promise<void>;
}

export function NoteEditorModal({
  isOpen,
  editingNote,
  onClose,
  onSave,
}: NoteEditorModalProps) {
  const [text, setText] = useState('');
  const [category, setCategory] = useState<NoteCategory>('Personal');
  const [color, setColor] = useState<NoteColor>('default');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingNote) {
      setText(editingNote.text);
      setCategory(editingNote.category);
      setColor(editingNote.color);
    } else {
      setText('');
      setCategory('Personal');
      setColor('default');
    }
    setValidationError(null);
    setIsSaving(false);

    const timer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [isOpen, editingNote]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) {
    return null;
  }

  const trimmedLength = text.trim().length;
  const charCount = text.length;
  const isOverLimit = charCount > MAX_NOTE_LENGTH;

  const submitNote = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setValidationError('Note cannot be empty. Write your thoughts before saving.');
      textareaRef.current?.focus();
      return;
    }
    if (trimmed.length > MAX_NOTE_LENGTH) {
      setValidationError(`Note cannot exceed ${MAX_NOTE_LENGTH} characters.`);
      return;
    }

    setValidationError(null);
    setIsSaving(true);
    try {
      await onSave(
        {
          text: trimmed,
          category,
          color,
        },
        editingNote?.id,
      );
      // Only reached when backend save succeeds; modal closes cleanly.
      onClose();
    } catch (error) {
      // Keep the user's note content intact on failure!
      setValidationError(
        error instanceof Error
          ? error.message
          : 'Failed to save note. Your draft has been preserved.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await submitNote();
  };

  const handleTextareaKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && !isSaving) {
      event.preventDefault();
      void submitNote();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-editor-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
        onClick={() => {
          if (!isSaving) onClose();
        }}
        aria-hidden="true"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2
              id="note-editor-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              {editingNote ? 'Edit Note' : 'New Note'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {editingNote
                ? 'Update your note and save changes directly to the database.'
                : 'Capture a thought, choose a category, and pick a card tone.'}
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Close note editor"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {validationError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="note-content-input"
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Note content
              </label>
              <span
                className={`font-mono text-xs tabular-nums ${
                  isOverLimit
                    ? 'font-semibold text-rose-600 dark:text-rose-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {charCount} / {MAX_NOTE_LENGTH}
              </span>
            </div>
            <textarea
              ref={textareaRef}
              id="note-content-input"
              rows={6}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                if (validationError && event.target.value.trim()) {
                  setValidationError(null);
                }
              }}
              onKeyDown={handleTextareaKeyDown}
              placeholder="Write your note here... (Ctrl/Cmd + Enter to save)"
              className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:bg-slate-950"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Category
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {NOTE_CATEGORIES.map((item) => {
                const selected = category === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-indigo-600 whitespace-nowrap ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Card color
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              {NOTE_COLOR_OPTIONS.map((option) => {
                const selected = color === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setColor(option.id)}
                    aria-label={`Card color ${option.label}`}
                    title={option.label}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-indigo-600 ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50/70 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border ${option.swatchClass}`}
                    >
                      {selected && (
                        <Check
                          className="h-2.5 w-2.5 text-slate-800 dark:text-slate-100"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className="whitespace-nowrap">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <span className="text-xs text-slate-400 dark:text-slate-500">
            {trimmedLength === 0 ? 'Enter text to enable saving' : 'Ready to save'}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isOverLimit}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 whitespace-nowrap"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{isSaving ? 'Saving...' : editingNote ? 'Save Changes' : 'Save Note'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
