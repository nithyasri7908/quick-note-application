import {
  BookOpen,
  Briefcase,
  CheckCircle2,
  FolderOpen,
  Layers,
  Moon,
  NotebookPen,
  Plus,
  RefreshCw,
  Sun,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import {isConfiguredExternalApi} from '../services/api';
import {NOTE_CATEGORIES} from '../types/note';
import type {NoteCategory} from '../types/note';

export type CategoryFilter = 'All' | NoteCategory;

export type ConnectionState = 'checking' | 'connected' | 'offline';

interface SidebarProps {
  activeCategory: CategoryFilter;
  onSelectCategory: (category: CategoryFilter) => void;
  categoryCounts: Record<CategoryFilter, number>;
  onOpenNewNote: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  connectionState: ConnectionState;
  connectionDetail: string;
  onRetryConnection: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const CATEGORY_ICON_MAP: Record<CategoryFilter, typeof Layers> = {
  All: Layers,
  Personal: User,
  Study: BookOpen,
  Work: Briefcase,
  Others: FolderOpen,
};

export function Sidebar({
  activeCategory,
  onSelectCategory,
  categoryCounts,
  onOpenNewNote,
  theme,
  onToggleTheme,
  connectionState,
  connectionDetail,
  onRetryConnection,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const filterItems: CategoryFilter[] = ['All', ...NOTE_CATEGORIES];

  const handleCategoryClick = (category: CategoryFilter) => {
    onSelectCategory(category);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-4 py-5 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-2 px-1">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <NotebookPen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                QUICK NOTE
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your thoughts, organized.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onOpenNewNote();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add New Note</span>
        </button>

        <nav aria-label="Note categories" className="space-y-1">
          <p className="px-2 pb-1.5 text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
            Categories
          </p>
          {filterItems.map((category) => {
            const Icon = CATEGORY_ICON_MAP[category];
            const isActive = activeCategory === category;
            const label = category === 'All' ? 'All Notes' : category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => handleCategoryClick(category)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive
                      ? 'text-indigo-700 dark:text-indigo-300'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {categoryCounts[category]}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {connectionState === 'connected' && (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
              )}
              {connectionState === 'checking' && (
                <RefreshCw
                  className="h-4 w-4 shrink-0 animate-spin text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
              )}
              {connectionState === 'offline' && (
                <WifiOff
                  className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                  aria-hidden="true"
                />
              )}
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                {connectionState === 'connected'
                  ? 'Backend Connected'
                  : connectionState === 'checking'
                    ? 'Checking Backend'
                    : 'Backend Offline'}
              </span>
            </div>
            <button
              type="button"
              onClick={onRetryConnection}
              title="Verify backend connection"
              aria-label="Check backend connection"
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  connectionState === 'checking' ? 'animate-spin' : ''
                }`}
              />
            </button>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400 break-words">
            {connectionDetail}
          </p>
          <p className="mt-1.5 font-mono text-[11px] text-slate-400 dark:text-slate-500">
            {isConfiguredExternalApi() ? 'External REST API' : 'Local SQLite API'}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <span className="flex items-center gap-2.5 whitespace-nowrap">
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-slate-500" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
          </span>
          <span className="text-xs text-slate-400 dark:text-slate-500">
            {theme === 'dark' ? 'On' : 'Off'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] border-r border-slate-200 shadow-xl dark:border-slate-800">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
