import type {CategoryFilter} from './Sidebar';

interface DashboardStatsProps {
  totalNotes: number;
  todayNotes: number;
  personalNotes: number;
  studyNotes: number;
  workNotes: number;
  activeCategory: CategoryFilter;
  onSelectCategory: (category: CategoryFilter) => void;
}

export function DashboardStats({
  totalNotes,
  todayNotes,
  personalNotes,
  studyNotes,
  workNotes,
  activeCategory,
  onSelectCategory,
}: DashboardStatsProps) {
  const metrics: Array<{
    label: string;
    value: number;
    filterTarget?: CategoryFilter;
    subtext: string;
  }> = [
    {
      label: 'Total Notes',
      value: totalNotes,
      filterTarget: 'All',
      subtext: 'Saved in SQLite',
    },
    {
      label: "Today's Notes",
      value: todayNotes,
      subtext: 'Created today',
    },
    {
      label: 'Personal Notes',
      value: personalNotes,
      filterTarget: 'Personal',
      subtext: 'Life & ideas',
    },
    {
      label: 'Study Notes',
      value: studyNotes,
      filterTarget: 'Study',
      subtext: 'Learning & research',
    },
    {
      label: 'Work Notes',
      value: workNotes,
      filterTarget: 'Work',
      subtext: 'Projects & tasks',
    },
  ];

  return (
    <section
      aria-label="Notes summary"
      className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-3 lg:grid-cols-5"
    >
      {metrics.map((metric, idx) => {
        const isInteractive = Boolean(metric.filterTarget);
        const isSelected =
          metric.filterTarget !== undefined && activeCategory === metric.filterTarget;

        const baseClasses = `flex flex-col justify-between p-4 text-left transition-colors duration-150 border-slate-200 dark:border-slate-800 ${
          idx > 0 ? 'border-t sm:border-t-0' : ''
        } ${
          idx % 2 === 1 ? 'border-l sm:border-l' : idx > 0 ? 'sm:border-l' : ''
        } ${idx === 4 ? 'col-span-2 sm:col-span-1 lg:border-l' : ''}`;

        if (isInteractive && metric.filterTarget) {
          const target = metric.filterTarget;
          return (
            <button
              key={metric.label}
              type="button"
              onClick={() => onSelectCategory(target)}
              className={`${baseClasses} focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-indigo-600 ${
                isSelected
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {metric.label}
              </span>
              <span className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {metric.value}
              </span>
              <span className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                {metric.subtext}
              </span>
            </button>
          );
        }

        return (
          <div key={metric.label} className={baseClasses}>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {metric.label}
            </span>
            <span className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {metric.value}
            </span>
            <span className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              {metric.subtext}
            </span>
          </div>
        );
      })}
    </section>
  );
}
