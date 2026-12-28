import { useEffect, useState } from 'react';
import { Plus, Trash2, Circle, TimerReset, Car } from 'lucide-react';
import { getAutoHabits, saveAutoHabit, deleteAutoHabit } from '../db';
import { formatDuration, getTimeZone } from '../alert/time';

export default function AutoTracker() {
  const [habits, setHabits] = useState([]);
  const [newHabitName, setNewHabitName] = useState('');
  const [now, setNow] = useState(new Date());

  const loadHabits = async () => {
    setHabits(await getAutoHabits());
  };

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      const data = await getAutoHabits();
      if (mounted) setHabits(data);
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
  }, []);

  const available = habits.filter(habit => !habit.completed && !habit.onCooldown);
  const coolingDown = habits.filter(habit => habit.completed && habit.onCooldown);

  const toggleHabit = async (habit) => {
    if (habit.onCooldown) return;
    await saveAutoHabit({ ...habit, completed: !habit.completed });
    await loadHabits();
  };

  const removeHabit = async (id) => {
    await deleteAutoHabit(id);
    await loadHabits();
  };

  const addHabit = async () => {
    if (!newHabitName.trim()) return;
    await saveAutoHabit({ name: newHabitName.trim(), completed: false });
    setNewHabitName('');
    await loadHabits();
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
        <Car size={18} className="text-orange-500" />
        Automobile Habits
        <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full border border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800">
          3-day cooldown
        </span>
      </h3>

      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 space-y-3">
        {available.map(habit => (
          <div key={habit.id} className="flex items-center gap-3 group relative p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors border border-transparent hover:border-gray-100 dark:hover:border-gray-600">
            <button onClick={() => toggleHabit(habit)} className="text-blue-500 hover:text-blue-600 transition-colors flex-shrink-0">
              <Circle size={24} className="text-gray-300 dark:text-gray-500" />
            </button>

            <div className="flex-1 min-w-0">
              <span className="block truncate text-gray-800 dark:text-gray-200 font-medium">
                {habit.name}
              </span>
              <span className="text-[10px] text-gray-500 flex items-center gap-1 mt-0.5 uppercase font-bold tracking-wider">
                <TimerReset size={10} /> Available now
              </span>
            </div>

            <button
              onClick={() => removeHabit(habit.id)}
              className="text-gray-300 hover:text-red-500 transition-colors flex-shrink-0 p-1"
              title="Delete habit"
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}

        {coolingDown.length > 0 && (
          <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2">
              Cooldown · {coolingDown.length}
            </p>
            <ul className="space-y-2">
              {coolingDown.map(habit => (
                <li key={habit.id} className="flex items-center gap-3 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900">
                  <TimerReset size={20} className="text-amber-500 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="block truncate text-sm font-medium line-through text-gray-500 dark:text-gray-400">
                      {habit.name}
                    </span>
                    <span className="block text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                      Cooldown · {formatDuration(Math.max(0, habit.cooldownUntil - now.getTime()))} left
                      {' · '}ready {new Date(habit.cooldownUntil).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: getTimeZone(),
                      })}
                    </span>
                  </div>
                  <button
                    onClick={() => removeHabit(habit.id)}
                    className="text-gray-300 hover:text-red-500 transition-colors flex-shrink-0 p-1"
                    title="Delete habit"
                  >
                    <Trash2 size={18} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {available.length === 0 && coolingDown.length === 0 && (
          <p className="text-center text-gray-400 py-4 italic">No active automobile habits. Add one below!</p>
        )}

        <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-gray-700 mt-2">
          <input
            type="text"
            value={newHabitName}
            onChange={(e) => setNewHabitName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') addHabit(); }}
            placeholder="Add new auto habit..."
            className="flex-1 bg-transparent border-b border-gray-200 dark:border-gray-700 focus:border-blue-500 outline-none py-1 text-sm text-gray-800 dark:text-gray-200"
          />
          <button onClick={addHabit} className="text-blue-500 hover:text-blue-600 transition-colors">
            <Plus size={24} />
          </button>
        </div>
      </div>
    </div>
  );
}