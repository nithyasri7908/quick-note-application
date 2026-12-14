export type NoteCategory = 'Personal' | 'Study' | 'Work' | 'Others';

export type NoteColor =
  | 'default'
  | 'amber'
  | 'sage'
  | 'sky'
  | 'rose'
  | 'lavender';

export interface Note {
  id: number;
  text: string;
  category: NoteCategory;
  color: NoteColor;
  created_at: string;
  updated_at: string;
}

export interface NotePayload {
  text: string;
  category: NoteCategory;
  color: NoteColor;
}

export interface HealthResponse {
  status: 'ok' | 'error';
  database: string;
  service?: string;
  timestamp: string;
  error?: string;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error';
  title: string;
  message: string;
}

export const NOTE_CATEGORIES: NoteCategory[] = [
  'Personal',
  'Study',
  'Work',
  'Others',
];

export const MAX_NOTE_LENGTH = 5000;

export interface NoteColorOption {
  id: NoteColor;
  label: string;
  swatchClass: string;
  cardClass: string;
}

export const NOTE_COLOR_OPTIONS: NoteColorOption[] = [
  {
    id: 'default',
    label: 'Paper',
    swatchClass: 'bg-white border-slate-300 dark:bg-slate-900 dark:border-slate-600',
    cardClass:
      'bg-white border-slate-200 hover:border-slate-300 dark:bg-slate-900 dark:border-slate-800 dark:hover:border-slate-700',
  },
  {
    id: 'amber',
    label: 'Warm Sand',
    swatchClass: 'bg-amber-100 border-amber-300 dark:bg-amber-950/60 dark:border-amber-700',
    cardClass:
      'bg-amber-50/90 border-amber-200 hover:border-amber-300 dark:bg-amber-950/35 dark:border-amber-900/70 dark:hover:border-amber-800',
  },
  {
    id: 'sage',
    label: 'Sage Mint',
    swatchClass: 'bg-emerald-100 border-emerald-300 dark:bg-emerald-950/60 dark:border-emerald-700',
    cardClass:
      'bg-emerald-50/85 border-emerald-200 hover:border-emerald-300 dark:bg-emerald-950/35 dark:border-emerald-900/70 dark:hover:border-emerald-800',
  },
  {
    id: 'sky',
    label: 'Cool Sky',
    swatchClass: 'bg-sky-100 border-sky-300 dark:bg-sky-950/60 dark:border-sky-700',
    cardClass:
      'bg-sky-50/90 border-sky-200 hover:border-sky-300 dark:bg-sky-950/35 dark:border-sky-900/70 dark:hover:border-sky-800',
  },
  {
    id: 'rose',
    label: 'Soft Rose',
    swatchClass: 'bg-rose-100 border-rose-300 dark:bg-rose-950/60 dark:border-rose-700',
    cardClass:
      'bg-rose-50/85 border-rose-200 hover:border-rose-300 dark:bg-rose-950/35 dark:border-rose-900/70 dark:hover:border-rose-800',
  },
  {
    id: 'lavender',
    label: 'Lavender',
    swatchClass: 'bg-indigo-100 border-indigo-300 dark:bg-indigo-950/60 dark:border-indigo-700',
    cardClass:
      'bg-indigo-50/85 border-indigo-200 hover:border-indigo-300 dark:bg-indigo-950/35 dark:border-indigo-900/70 dark:hover:border-indigo-800',
  },
];

export function getNoteColorStyle(color: NoteColor | string): NoteColorOption {
  return (
    NOTE_COLOR_OPTIONS.find((option) => option.id === color) ??
    NOTE_COLOR_OPTIONS[0]
  );
}
