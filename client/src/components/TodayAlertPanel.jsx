import { RefreshCw, X } from 'lucide-react';
import { formatDueText, formatTime } from '../alert/time';

const progressPercent = (item) => {
  if (!item.recurring || !item.periodMs) return 0;
  const raw = 1 - item.remainingMs / item.periodMs;
  return Math.min(100, Math.max(0, raw * 100));
};

const barColor = (item) => {
  if (!item.recurring) return 'bg-blue-500';
  if (item.remainingMs > item.periodMs * 0.5) return 'bg-green-500';
  if (item.remainingMs > 0) return 'bg-amber-500';
  return 'bg-red-500';
};

export default function TodayAlertPanel({
  groups,
  summary,
  date,
  lastUpdated,
  enabled,
  native,
  status,
  error,
  onClose,
  onRefresh,
  onToggleEnabled,
}) {
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Today's remaining tasks"
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl dark:bg-gray-900 sm:max-w-lg sm:rounded-2xl"
      >
        <div className="border-b border-gray-200 px-5 py-4 dark:border-gray-700">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-gray-900 dark:text-white">
                Today’s remaining
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {date} · {summary.remaining} left · {summary.completed} done
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onRefresh}
                className="rounded-lg border border-gray-200 p-2 text-gray-500 transition-colors hover:bg-gray-100 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800"
                aria-label="Refresh tasks"
                title="Refresh"
              >
                <RefreshCw size={18} />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-gray-200 p-2 text-gray-500 transition-colors hover:bg-gray-100 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800"
                aria-label="Close alert"
                title="Close"
              >
                <X size={20} />
              </button>
            </div>
          </div>
        </div>

        {!enabled && (
          <div className="mx-5 mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            <p className="font-medium">{native ? 'Notifications are off' : 'Notifications are unavailable in this browser'}</p>
            <p className="mt-1 text-xs">
              {native
                ? 'Enable alerts to pin this list to the Android shade. It updates as you complete tasks.'
                : 'Open the Android app to pin this list to the shade and get live updates.'}
            </p>
            {native && (
              <button
                type="button"
                onClick={onToggleEnabled}
                className="mt-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
              >
                Enable today’s alert
              </button>
            )}
          </div>
        )}

        {status === 'error' && error && (
          <div className="mx-5 mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-3xl dark:bg-green-900/40">
                ✓
              </div>
              <p className="mt-4 text-lg font-semibold text-gray-800 dark:text-gray-100">All caught up</p>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">No tasks left for today.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {groups.map((group) => (
                <section
                  key={group.id}
                  className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-gray-100 bg-gray-50 px-4 py-2.5 dark:border-gray-700 dark:bg-gray-800/60">
                    <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">{group.label}</h3>
                    <span className="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                      {group.items.length} left
                    </span>
                  </div>
                  <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
                    {group.items.map((item) => (
                      <li key={item.id} className="px-4 py-3">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{item.title}</p>
                          <span className="shrink-0 text-xs font-semibold text-gray-500 dark:text-gray-400">
                            {formatDueText(item)}
                          </span>
                        </div>

                        {item.recurring && (
                          <>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${barColor(item)}`}
                                style={{ width: `${progressPercent(item)}%` }}
                              />
                            </div>
                            <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                              {item.meta} · {Math.round(progressPercent(item))}% of the way to due
                            </p>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-gray-200 px-5 py-3 text-xs text-gray-500 dark:border-gray-700 dark:text-gray-400">
          <span>
            {lastUpdated ? `Updated ${formatTime(lastUpdated)}` : 'Loading…'}
            {!enabled && ' · notifications off'}
          </span>
          <div className="flex items-center gap-3">
            {enabled && (
              <button
                type="button"
                onClick={onToggleEnabled}
                className="font-semibold text-amber-700 transition-colors hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300"
                title="Clear the shade notifications and turn alerts off"
              >
                Disable alerts
              </button>
            )}
            <button
              type="button"
              onClick={onRefresh}
              className="font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}