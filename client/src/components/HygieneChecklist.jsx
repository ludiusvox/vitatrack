import { useEffect, useState } from 'react';
import { CheckSquare, Square, Plus, Trash2, Repeat } from 'lucide-react';
import { getHygieneByDate, saveHygieneTask, deleteHygieneTask, updateHygieneRepeat } from '../db';
import { formatDueText } from '../alert/time';

const DAY_MS = 24 * 60 * 60 * 1000;

const remainingFor = (task, now) => task.nextDueAt - now.getTime();

const progressFor = (task, now) => {
  const periodMs = task.repeatPeriod * DAY_MS;
  if (!periodMs) return 0;
  return Math.min(100, Math.max(0, (1 - remainingFor(task, now) / periodMs) * 100));
};

const barClass = (task, now) => {
  const remaining = remainingFor(task, now);
  const periodMs = task.repeatPeriod * DAY_MS;
  if (remaining > periodMs * 0.5) return 'bg-green-500';
  if (remaining > 0) return 'bg-amber-500';
  return 'bg-red-500';
};

export default function HygieneChecklist({ date }) {
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState('');
  const [newRepeat, setNewRepeat] = useState(1);
  const [repeatDrafts, setRepeatDrafts] = useState({});
  const [now, setNow] = useState(new Date());

  const loadTasks = async () => {
    setTasks(await getHygieneByDate(date));
  };

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      const data = await getHygieneByDate(date);
      if (mounted) setTasks(data);
    };

    load();
    const interval = setInterval(() => {
      setNow(new Date());
      load();
    }, 30000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [date]);

  const toggleTask = async (taskName, completed) => {
    await saveHygieneTask({ date, task_name: taskName, completed });
    await loadTasks();
  };

  const addTask = async () => {
    if (!newTask.trim()) return;
    await saveHygieneTask({
      date,
      task_name: newTask.trim(),
      completed: false,
      repeatPeriod: newRepeat,
    });
    setNewTask('');
    setNewRepeat(1);
    await loadTasks();
  };

  const removeTask = async (taskName) => {
    if (window.confirm(`Remove "${taskName}"?`)) {
      await deleteHygieneTask(taskName);
      await loadTasks();
    }
  };

  const commitRepeat = async (task, value) => {
    const days = Number(value);
    if (!Number.isFinite(days) || days < 1) {
      setRepeatDrafts(prev => ({ ...prev, [task.task_name]: task.repeatPeriod }));
      return;
    }

    setRepeatDrafts(prev => ({ ...prev, [task.task_name]: days }));
    if (days !== task.repeatPeriod) {
      await updateHygieneRepeat(task.task_name, days);
      await loadTasks();
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 p-5 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 h-full">
      <h3 className="font-semibold mb-4 text-lg text-gray-800 dark:text-gray-100 flex items-center gap-2">
        <span className="w-2 h-6 bg-blue-500 rounded-full"></span>
        Hygiene Checklist
      </h3>

      <ul className="space-y-3 mb-4 max-h-[380px] overflow-y-auto pr-1">
        {tasks.map(task => {
          const remaining = remainingFor(task, now);
          const draft = repeatDrafts[task.task_name] ?? task.repeatPeriod;

          return (
            <li key={task.task_name} className="p-2 border border-gray-100 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-700/50 hover:bg-white dark:hover:bg-gray-700 transition-colors">
              <div className="flex items-start gap-3">
                <button onClick={() => toggleTask(task.task_name, !task.completed)} className="mt-0.5 flex-shrink-0">
                  {task.completed
                    ? <CheckSquare className="text-blue-500" size={22} />
                    : <Square className="text-gray-300 dark:text-gray-500" size={22} />}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-sm font-medium truncate ${task.completed ? 'text-gray-400 dark:text-gray-500 line-through' : 'text-gray-800 dark:text-gray-100'}`}>
                      {task.task_name}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gray-500 dark:bg-gray-700 dark:text-gray-400">
                      <Repeat size={10} />
                      {task.repeatPeriod === 1 ? 'Daily' : `Every ${task.repeatPeriod}d`}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barClass(task, now)}`}
                        style={{ width: `${progressFor(task, now)}%` }}
                      />
                    </div>
                    <span className={`w-36 shrink-0 text-right text-[11px] font-medium ${task.completed ? 'text-gray-400 dark:text-gray-500' : 'text-gray-600 dark:text-gray-300'}`}>
                      {task.completed ? 'Done · ' : ''}
                      {formatDueText({ recurring: true, remainingMs: remaining })}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <label className="flex items-center gap-1 text-[10px] font-medium text-gray-400 dark:text-gray-500">
                    <Repeat size={11} />
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={draft}
                      onChange={(e) => setRepeatDrafts(prev => ({ ...prev, [task.task_name]: e.target.value }))}
                      onBlur={(e) => commitRepeat(task, e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                      className="w-14 rounded border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-1 py-0.5 text-right text-xs text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      aria-label={`Repeat period in days for ${task.task_name}`}
                    />
                    <span>days</span>
                  </label>
                  <button
                    onClick={() => removeTask(task.task_name)}
                    className="text-gray-400 hover:text-red-500 transition-colors p-1"
                    aria-label={`Remove ${task.task_name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="space-y-2 border-t dark:border-gray-700 pt-3">
        <div className="flex gap-2">
          <input
            value={newTask}
            onChange={e => setNewTask(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') addTask(); }}
            placeholder="Add custom task..."
            className="flex-1 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white p-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="number"
            min={1}
            max={365}
            value={newRepeat}
            onChange={(e) => setNewRepeat(Math.max(1, Number(e.target.value) || 1))}
            aria-label="Repeat every N days"
            className="w-20 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white p-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={addTask}
            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg transition-colors font-medium text-sm flex items-center gap-1"
          >
            <Plus size={18} /> Add
          </button>
        </div>
        <p className="text-[11px] text-gray-500 dark:text-gray-400">
          Repeat every <span className="font-semibold">{newRepeat}</span> {newRepeat === 1 ? 'day' : 'days'} · 1 = daily
        </p>
      </div>
    </div>
  );
}