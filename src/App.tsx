import {
  AlertTriangle,
  Menu,
  Moon,
  NotebookPen,
  Plus,
  RefreshCw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import {AnimatePresence} from 'motion/react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {DashboardStats} from './components/DashboardStats';
import {DeleteConfirmModal} from './components/DeleteConfirmModal';
import {NoteCard} from './components/NoteCard';
import {NoteEditorModal} from './components/NoteEditorModal';
import {Sidebar} from './components/Sidebar';
import type {CategoryFilter, ConnectionState} from './components/Sidebar';
import {ToastContainer} from './components/ToastContainer';
import {
  checkBackendHealth,
  createNote,
  deleteNote,
  fetchNotes,
  updateNote,
} from './services/api';
import {NOTE_CATEGORIES} from './types/note';
import type {Note, NotePayload, ToastItem} from './types/note';

const THEME_STORAGE_KEY = 'quicknote_theme';

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') {
    return saved;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function isCreatedToday(isoDate: string): boolean {
  const created = new Date(isoDate);
  if (Number.isNaN(created.getTime())) return false;
  const now = new Date();
  return (
    created.getFullYear() === now.getFullYear() &&
    created.getMonth() === now.getMonth() &&
    created.getDate() === now.getDate()
  );
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [notes, setNotes] = useState<Note[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [connectionState, setConnectionState] =
    useState<ConnectionState>('checking');
  const [connectionDetail, setConnectionDetail] = useState<string>(
    'Verifying connection to backend...',
  );

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('All');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [notePendingDelete, setNotePendingDelete] = useState<Note | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const addToast = useCallback(
    (type: 'success' | 'error', title: string, message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev, {id, type, title, message}]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const loadWorkspace = useCallback(async () => {
    setIsLoading(true);
    setConnectionState('checking');
    setConnectionDetail('Checking backend health...');
    setLoadError(null);

    try {
      const health = await checkBackendHealth();
      if (health.status !== 'ok') {
        throw new Error(health.error || 'Backend health check failed.');
      }

      const fetchedNotes = await fetchNotes();
      setNotes(fetchedNotes);
      setConnectionState('connected');
      setConnectionDetail(`SQLite ${health.database} · Ready`);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to connect to the backend server.';
      setConnectionState('offline');
      setConnectionDetail(message);
      setLoadError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleOpenCreate = () => {
    setEditingNote(null);
    setEditorOpen(true);
  };

  const handleOpenEdit = (note: Note) => {
    setEditingNote(note);
    setEditorOpen(true);
  };

  const handleSaveNote = async (payload: NotePayload, existingId?: number) => {
    try {
      if (existingId !== undefined) {
        const updated = await updateNote(existingId, payload);
        setNotes((prev) =>
          prev.map((item) => (item.id === existingId ? updated : item)),
        );
        setConnectionState('connected');
        setConnectionDetail('SQLite connected · Ready');
        addToast(
          'success',
          'Note updated',
          'Your changes have been saved to the database.',
        );
      } else {
        const created = await createNote(payload);
        setNotes((prev) => [created, ...prev]);
        setConnectionState('connected');
        setConnectionDetail('SQLite connected · Ready');
        addToast(
          'success',
          'Note saved',
          'Your new note has been added to Quick Note.',
        );
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Could not save your note.';
      addToast('error', 'Save failed', message);
      throw error;
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    try {
      await deleteNote(noteId);
      setNotes((prev) => prev.filter((item) => item.id !== noteId));
      setNotePendingDelete(null);
      setConnectionState('connected');
      setConnectionDetail('SQLite connected · Ready');
      addToast('success', 'Note deleted', 'The note was permanently removed.');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Could not delete the note.';
      addToast('error', 'Delete failed', message);
      throw error;
    }
  };

  const categoryCounts = useMemo<Record<CategoryFilter, number>>(() => {
    const counts: Record<CategoryFilter, number> = {
      All: notes.length,
      Personal: 0,
      Study: 0,
      Work: 0,
      Others: 0,
    };
    for (const note of notes) {
      if (note.category in counts) {
        counts[note.category] += 1;
      }
    }
    return counts;
  }, [notes]);

  const todayNotesCount = useMemo(
    () => notes.filter((note) => isCreatedToday(note.created_at)).length,
    [notes],
  );

  const filteredNotes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      const matchesCategory =
        activeCategory === 'All' || note.category === activeCategory;
      const matchesQuery =
        !query ||
        note.text.toLowerCase().includes(query) ||
        note.category.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  }, [notes, activeCategory, searchQuery]);

  const hasActiveFilters =
    activeCategory !== 'All' || searchQuery.trim().length > 0;

  const filterTabs: CategoryFilter[] = ['All', ...NOTE_CATEGORIES];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        categoryCounts={categoryCounts}
        onOpenNewNote={handleOpenCreate}
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
        connectionState={connectionState}
        connectionDetail={connectionDetail}
        onRetryConnection={() => void loadWorkspace()}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <NotebookPen className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                QUICK NOTE
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
              }
              aria-label={
                theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
              }
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-sm font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 text-balance dark:text-white sm:text-3xl">
                {getGreeting()} — Your thoughts, organized.
              </h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Capture ideas, study notes, and work reminders with instant search and persistent storage.
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenCreate}
              className="hidden shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 lg:inline-flex whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add New Note</span>
            </button>
          </section>

          {loadError && (
            <div
              role="alert"
              className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-100 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold">Backend unavailable</p>
                  <p className="mt-0.5 text-sm text-rose-700 dark:text-rose-200">
                    {loadError}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100 dark:hover:bg-rose-900 sm:self-center whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry Connection</span>
              </button>
            </div>
          )}

          <DashboardStats
            totalNotes={notes.length}
            todayNotes={todayNotesCount}
            personalNotes={categoryCounts.Personal}
            studyNotes={categoryCounts.Study}
            workNotes={categoryCounts.Work}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
          />

          <section
            aria-label="Search and filter notes"
            className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
          >
            <div className="relative flex-1 md:max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search notes by content..."
                aria-label="Search notes"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div
              role="tablist"
              aria-label="Filter notes by category"
              className="flex items-center gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
            >
              {filterTabs.map((tab) => {
                const isActive = activeCategory === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(tab)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="recent-notes-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex items-baseline gap-2.5">
                <h2
                  id="recent-notes-heading"
                  className="font-display text-lg font-bold text-slate-900 dark:text-white"
                >
                  {activeCategory === 'All'
                    ? 'Recent Notes'
                    : `${activeCategory} Notes`}
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {filteredNotes.length}{' '}
                  {filteredNotes.length === 1 ? 'note' : 'notes'}
                </span>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('All');
                    setSearchQuery('');
                  }}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline dark:text-indigo-400 dark:hover:text-indigo-300"
                >
                  Clear filters
                </button>
              )}
            </div>

            {isLoading ? (
              <div
                aria-label="Loading notes"
                className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
              >
                {Array.from({length: 6}).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="mt-4 space-y-2">
                      <div className="h-3.5 w-full rounded bg-slate-100 dark:bg-slate-800/80" />
                      <div className="h-3.5 w-5/6 rounded bg-slate-100 dark:bg-slate-800/80" />
                      <div className="h-3.5 w-2/3 rounded bg-slate-100 dark:bg-slate-800/80" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900/70">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <NotebookPen className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-slate-900 dark:text-white">
                  {loadError
                    ? 'Could not load notes'
                    : hasActiveFilters
                      ? 'No matching notes found'
                      : 'Your notebook is empty'}
                </h3>
                <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  {loadError
                    ? 'Reconnect to the backend API and try loading your saved notes again.'
                    : hasActiveFilters
                      ? 'Try a different search keyword or switch back to All Notes.'
                      : 'Create your first note to store personal ideas, study takeaways, or work tasks.'}
                </p>
                <div className="mt-5 flex items-center gap-3">
                  {loadError ? (
                    <button
                      type="button"
                      onClick={() => void loadWorkspace()}
                      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Retry Connection</span>
                    </button>
                  ) : hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory('All');
                        setSearchQuery('');
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      Reset Filters
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Create First Note</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                <AnimatePresence mode="popLayout">
                  {filteredNotes.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      onEdit={handleOpenEdit}
                      onDelete={setNotePendingDelete}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </section>
        </main>
      </div>

      <NoteEditorModal
        isOpen={editorOpen}
        editingNote={editingNote}
        onClose={() => setEditorOpen(false)}
        onSave={handleSaveNote}
      />

      <DeleteConfirmModal
        note={notePendingDelete}
        onCancel={() => setNotePendingDelete(null)}
        onConfirm={handleDeleteNote}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
