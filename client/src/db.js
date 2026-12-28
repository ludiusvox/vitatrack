import { get, set } from 'idb-keyval';
import { BEDROOM_SLOTS, normalizeBedroomSlot } from './bedroomSlots';

const DB_KEY = 'health_tracker_v2';
const DAY_MS = 24 * 60 * 60 * 1000;

const timestampOfLog = (log) => {
  if (log.completedAt) {
    const ts = new Date(log.completedAt).getTime();
    if (!Number.isNaN(ts)) return ts;
  }
  return new Date(`${log.date}T12:00:00`).getTime();
};

const startOfDayMs = (dateStr) => {
  const [year, month, day] = String(dateStr).split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 0, 0, 0, 0).getTime();
};

// Helper to safely initialize and return DB state
export const getDB = async () => {
  try {
    const data = await get(DB_KEY);
    // Ensure all expected keys exist with safe defaults
    return { 
      hygiene: Array.isArray(data?.hygiene) ? data.hygiene : [],
      medications: Array.isArray(data?.medications) ? data.medications : [],
      prescriptions: Array.isArray(data?.prescriptions) ? data.prescriptions : [],
      logs: Array.isArray(data?.logs) ? data.logs : [],
      bedroom: Array.isArray(data?.bedroom) ? data.bedroom : [],
      autoHabits: Array.isArray(data?.autoHabits) ? data.autoHabits : [],
      laundryData: typeof data?.laundryData === 'object' && data.laundryData !== null ? data.laundryData : {},
      chores: Array.isArray(data?.chores) ? data.chores : [],
      mentalHealth: Array.isArray(data?.mentalHealth) ? data.mentalHealth : []
    };
  } catch (e) {
    console.error('Failed to load IndexedDB:', e);
    return { hygiene: [], medications: [], prescriptions: [], logs: [], bedroom: [], autoHabits: [], laundryData: {}, chores: [], mentalHealth: [] };
  }
};

export const saveDB = async (data) => {
  try {
    await set(DB_KEY, data);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('vitatrack:data-changed'));
    }
  } catch (e) {
    console.error('Failed to save IndexedDB:', e);
    throw e; // Propagate error so components can handle it if needed
  }
};

// Logs
export const getLogsByDate = async (date) => {
  const db = await getDB();
  return (db.logs || []).filter(l => l.date === date);
};

export const saveLog = async (date, type, itemId, completed) => {
  try {
    const db = await getDB();
    if (!Array.isArray(db.logs)) db.logs = [];
    const idx = db.logs.findIndex(l => l.date === date && l.type === type && String(l.itemId) === String(itemId));
    if (idx >= 0) {
      db.logs[idx].completed = completed;
    } else {
      db.logs.push({ date, type, itemId: String(itemId), completed });
    }
    await saveDB(db);
  } catch (e) {
    console.error('Failed to save log:', e);
  }
};

// Hygiene Tasks
export const getHygieneByDate = async (date) => {
  const db = await getDB();
  const logs = db.logs || [];
  const todayLogs = new Map(
    logs
      .filter(l => l.type === 'hygiene' && l.date === date)
      .map(l => [String(l.itemId), l])
  );

  // Most recent completion on or before the selected date. Newer entries keep
  // a completedAt timestamp; older ones fall back to midday of their date.
  const lastCompletion = new Map();
  for (const log of logs) {
    if (log.type !== 'hygiene' || !log.completed || log.date > date) continue;
    const key = String(log.itemId);
    const ts = timestampOfLog(log);
    const prev = lastCompletion.get(key);
    if (!prev || ts > prev.ts) lastCompletion.set(key, { ts, date: log.date });
  }

  return (db.hygiene || []).map(h => {
    const repeatPeriod = Math.max(1, Number(h.repeatPeriod) || 1);
    const last = lastCompletion.get(String(h.task_name));
    const lastCompletedAt = last?.ts ?? null;
    const nextDueAt = lastCompletedAt == null
      ? startOfDayMs(date)
      : lastCompletedAt + repeatPeriod * DAY_MS;

    return {
      ...h,
      repeatPeriod,
      completed: todayLogs.get(String(h.task_name))?.completed || false,
      lastCompletedAt,
      lastCompletedDate: last?.date || null,
      nextDueAt,
    };
  });
};

export const saveHygieneTask = async (task) => {
  try {
    const db = await getDB();
    if (!Array.isArray(db.hygiene)) db.hygiene = [];
    if (!Array.isArray(db.logs)) db.logs = [];

    const idx = db.hygiene.findIndex(t => t.task_name === task.task_name);
    const repeatPeriod = task.repeatPeriod === undefined
      ? undefined
      : Math.max(1, Number(task.repeatPeriod) || 1);

    if (idx >= 0) {
      if (repeatPeriod !== undefined) db.hygiene[idx].repeatPeriod = repeatPeriod;
    } else {
      db.hygiene.push({
        task_name: task.task_name,
        repeatPeriod: repeatPeriod ?? 1,
      });
    }

    if (task.completed !== undefined) {
      const logIdx = db.logs.findIndex(
        l => l.date === task.date && l.type === 'hygiene' && String(l.itemId) === String(task.task_name)
      );
      const completedAt = task.completed ? (task.completedAt || new Date().toISOString()) : null;

      if (logIdx >= 0) {
        db.logs[logIdx].completed = task.completed;
        if (completedAt) db.logs[logIdx].completedAt = completedAt;
      } else {
        db.logs.push({
          date: task.date,
          type: 'hygiene',
          itemId: String(task.task_name),
          completed: task.completed,
          ...(completedAt ? { completedAt } : {}),
        });
      }
    }

    await saveDB(db);
  } catch (e) {
    console.error('Failed to save hygiene task:', e);
  }
};

export const updateHygieneRepeat = async (taskName, repeatPeriod) => {
  try {
    const days = Math.max(1, Number(repeatPeriod) || 1);
    const db = await getDB();
    if (!Array.isArray(db.hygiene)) db.hygiene = [];
    const idx = db.hygiene.findIndex(t => t.task_name === taskName);
    if (idx < 0) return;
    db.hygiene[idx].repeatPeriod = days;
    await saveDB(db);
  } catch (e) {
    console.error('Failed to update hygiene repeat period:', e);
  }
};

export const deleteHygieneTask = async (taskName) => {
  try {
    const db = await getDB();
    db.hygiene = (db.hygiene || []).filter(t => t.task_name !== taskName);
    db.logs = (db.logs || []).filter(l => !(l.type === 'hygiene' && String(l.itemId) === String(taskName)));
    await saveDB(db);
  } catch (e) {
    console.error('Failed to delete hygiene task:', e);
  }
};

// Medications
export const getMedsByDate = async (date) => {
  const db = await getDB();
  const logs = (db.logs || []).filter(l => l.date === date && l.type === 'medication');
  return (db.medications || []).map(m => ({
    ...m,
    completed: logs.find(l => String(l.itemId) === String(m.id))?.completed || false
  }));
};

export const saveMed = async (med, date) => {
  try {
    const db = await getDB();
    if (!Array.isArray(db.medications)) db.medications = [];
    const idx = db.medications.findIndex(m => String(m.id) === String(med.id));
    if (idx >= 0) {
      db.medications[idx] = { ...db.medications[idx], ...med };
    } else {
      db.medications.push({ id: String(Date.now()), ...med });
    }
    await saveDB(db);
    if (date) {
      await saveLog(date, 'medication', med.id, med.completed);
    }
  } catch (e) {
    console.error('Failed to save medication:', e);
  }
};

export const deleteMed = async (id) => {
  try {
    const db = await getDB();
    db.medications = (db.medications || []).filter(m => String(m.id) !== String(id));
    db.logs = (db.logs || []).filter(l => !(l.type === 'medication' && String(l.itemId) === String(id)));
    await saveDB(db);
  } catch (e) {
    console.error('Failed to delete medication:', e);
  }
};

// Prescriptions (Enhanced with photo & daily completion tracking)
export const getPrescriptionsByDate = async () => {
  const db = await getDB();
  return db.prescriptions || [];
};

export const getPrescriptionsForDate = async (date) => {
  const db = await getDB();
  return (db.prescriptions || [])
    .map(rx => ({
      ...rx,
      completedToday: Array.isArray(rx.completedDates) && rx.completedDates.includes(date)
    }))
    .filter(rx => !rx.completedToday && rx.nextDate && rx.nextDate <= date);
};

export const savePrescription = async (rx) => {
  try {
    const db = await getDB();
    if (!Array.isArray(db.prescriptions)) db.prescriptions = [];
    
    // Ensure daily completion array exists for new items
    if (!Array.isArray(rx.completedDates)) rx.completedDates = [];
    
    const idx = db.prescriptions.findIndex(p => String(p.id) === String(rx.id));
    if (idx >= 0) {
      db.prescriptions[idx] = { ...db.prescriptions[idx], ...rx };
    } else {
      db.prescriptions.push({ id: String(Date.now()), completedDates: [], ...rx });
    }
    await saveDB(db);
  } catch (e) {
    console.error('Failed to save prescription:', e);
  }
};

export const deletePrescription = async (id) => {
  try {
    const db = await getDB();
    db.prescriptions = (db.prescriptions || []).filter(p => String(p.id) !== String(id));
    await saveDB(db);
  } catch (e) {
    console.error('Failed to delete prescription:', e);
  }
};

// Bedroom Tasks (Recurring Daily Habits)
export const getBedroomTasksByDate = async (date) => {
  const db = await getDB();
  if (!Array.isArray(db.bedroom)) db.bedroom = [];

  // One-time migration from the old "12:00 AM" bucket label to "12:00 PM".
  let migrated = false;
  db.bedroom = db.bedroom.map(task => {
    const timeSlot = normalizeBedroomSlot(task.timeSlot);
    if (timeSlot === task.timeSlot) return task;
    migrated = true;
    return { ...task, timeSlot };
  });
  if (migrated) await saveDB(db);

  const logs = (db.logs || []).filter(l => l.date === date && l.type === 'bedroom');

  return BEDROOM_SLOTS.map(slot => ({
    timeSlot: slot,
    items: db.bedroom
      .filter(t => t.timeSlot === slot)
      .map(t => ({
        id: String(t.id),
        text: t.name || '',
        completed: logs.find(l => String(l.itemId) === String(t.id))?.completed || false
      }))
  }));
};

export const saveBedroomTask = async (task) => {
  try {
    const db = await getDB();
    if (!Array.isArray(db.bedroom)) db.bedroom = [];
    
    if (task.id) {
      const idx = db.bedroom.findIndex(t => String(t.id) === String(task.id));
      if (idx >= 0) {
        // If we are just toggling completion for a specific date
        if (task.date && task.completed !== undefined) {
           await saveLog(task.date, 'bedroom', task.id, task.completed);
           return;
        }
        // Otherwise update the habit definition
        db.bedroom[idx] = { ...db.bedroom[idx], name: task.text || db.bedroom[idx].name };
      }
    } else {
      // Create new recurring habit definition
      db.bedroom.push({ id: String(Date.now()), timeSlot: task.timeSlot, name: task.text || '', completed: false });
    }
    await saveDB(db);
  } catch (e) {
    console.error('Failed to save bedroom task:', e);
  }
};

export const deleteBedroomTask = async (id) => {
  try {
    const db = await getDB();
    db.bedroom = (db.bedroom || []).filter(t => String(t.id) !== String(id));
    // Also clean up all daily completion logs for this specific recurring habit
    db.logs = (db.logs || []).filter(l => !(l.type === 'bedroom' && String(l.itemId) === String(id)));
    await saveDB(db);
  } catch (e) {
    console.error('Failed to delete bedroom task:', e);
  }
};

// Auto Habits (with a 3-day completion cooldown)
export const getAutoHabits = async () => {
  try {
    const db = await getDB();
    const now = Date.now();
    let dirty = false;

    const habits = (Array.isArray(db.autoHabits) ? db.autoHabits : [])
      .map(habit => {
        // Habits completed before the cooldown existed get a fresh 3-day
        // cooldown so they don't vanish from the Auto tab on upgrade.
        const storedCooldown = habit.cooldownUntil ? Number(habit.cooldownUntil) : null;
        const cooldownUntil = habit.completed && storedCooldown == null
          ? now + 3 * DAY_MS
          : storedCooldown;
        const onCooldown = cooldownUntil != null && cooldownUntil > now;

        // A finished cooldown puts the habit back in rotation.
        if (habit.completed && cooldownUntil != null && cooldownUntil <= now) {
          dirty = true;
          return { ...habit, completed: false, cooldownUntil: null, onCooldown: false };
        }

        return { ...habit, onCooldown, cooldownUntil };
      })
      .filter(Boolean);

    if (dirty) {
      db.autoHabits = habits;
      await saveDB(db);
    }

    return habits;
  } catch (e) {
    console.error('Failed to get auto habits:', e);
    return [];
  }
};

export const saveAutoHabit = async (habit) => {
  try {
    const db = await getDB();
    if (!Array.isArray(db.autoHabits)) db.autoHabits = [];

    const now = Date.now();
    const idx = db.autoHabits.findIndex(h => String(h.id) === String(habit.id));

    if (idx >= 0) {
      const previous = db.autoHabits[idx];
      const updated = { ...previous, ...habit };

      // Completing an available habit starts a 3-day cooldown by default.
      if (updated.completed === true && previous.completed !== true) {
        const cooldownDays = Math.max(1, Number(updated.cooldownDays ?? 3));
        updated.cooldownUntil = now + cooldownDays * DAY_MS;
      }
      if (updated.completed === false) {
        updated.cooldownUntil = null;
        updated.onCooldown = false;
      }

      db.autoHabits[idx] = updated;
    } else {
      const id = habit.id ? String(habit.id) : String(Date.now());
      const cooldownDays = Math.max(1, Number(habit.cooldownDays ?? 3));
      db.autoHabits.push({
        id,
        name: habit.name,
        completed: habit.completed === true,
        cooldownDays,
        cooldownUntil: habit.completed === true ? now + cooldownDays * DAY_MS : null,
        onCooldown: habit.completed === true,
      });
    }

    await saveDB(db);
  } catch (e) {
    console.error('Failed to save auto habit:', e);
  }
};

export const deleteAutoHabit = async (id) => {
  try {
    const db = await getDB();
    db.autoHabits = (db.autoHabits || []).filter(h => String(h.id) !== String(id));
    await saveDB(db);
  } catch (e) {
    console.error('Failed to delete auto habit:', e);
  }
};

// Laundry Countdown & Tasks
export const getLaundryData = async () => {
  try {
    const db = await getDB();
    const raw = db.laundryData || {};
    
    // Return a fresh copy of items to prevent React reference equality issues across unmount/remount cycles
    return { 
      count: typeof raw.count === 'number' ? raw.count : (typeof raw.count === 'string' ? parseInt(raw.count, 10) : 0), 
      targetCount: typeof raw.targetCount === 'number' ? raw.targetCount : 4, 
      lastUpdated: raw.lastUpdated || new Date().toISOString(), 
      items: Array.isArray(raw.items) ? [...raw.items] : [] 
    };
  } catch (e) {
    console.error('Failed to get laundry data:', e);
    return { count: 0, targetCount: 4, lastUpdated: new Date().toISOString(), items: [] };
  }
};

export const updateLaundryCount = async (count) => {
  try {
    if (typeof count !== 'number' || isNaN(count)) return;
    const db = await getDB();
    if (!db.laundryData) db.laundryData = {};
    db.laundryData.count = count;
    db.laundryData.lastUpdated = new Date().toISOString();
    await saveDB(db);
  } catch (e) {
    console.error('Failed to update laundry count:', e);
  }
};

export const addLaundryItem = async (text) => {
  try {
    const db = await getDB();
    if (!db.laundryData) db.laundryData = {};
    if (!Array.isArray(db.laundryData.items)) db.laundryData.items = [];
    const newItem = { id: String(Date.now()), text, completed: false };
    db.laundryData.items.push(newItem);
    await saveDB(db);
    return newItem;
  } catch (e) {
    console.error('Failed to add laundry item:', e);
    return null;
  }
};

export const toggleLaundryItem = async (id, completed) => {
  try {
    const db = await getDB();
    if (!db.laundryData) db.laundryData = {};
    if (!Array.isArray(db.laundryData.items)) db.laundryData.items = [];
    
    const item = db.laundryData.items.find(i => String(i.id) === String(id));
    if (item) {
      item.completed = completed;
      await saveDB(db);
    }
  } catch (e) {
    console.error('Failed to toggle laundry item:', e);
  }
};

export const deleteLaundryItem = async (id) => {
  try {
    const db = await getDB();
    if (!Array.isArray(db.laundryData?.items)) return;
    db.laundryData.items = db.laundryData.items.filter(i => String(i.id) !== String(id));
    await saveDB(db);
  } catch (e) {
    console.error('Failed to delete laundry item:', e);
  }
};

// House Chores Checklist (Enhanced with Recurrence)
export const getChoresByDate = async (date) => {
  try {
    const db = await getDB();
    // Filter chores that are scheduled for this specific date
    return (db.chores || []).filter(c => c.nextDueDate === date).map(c => ({ ...c, completed: !!c.completed }));
  } catch (e) {
    console.error('Failed to get chores:', e);
    return [];
  }
};

export const saveChore = async (chore) => {
  try {
    const db = await getDB();
    if (!Array.isArray(db.chores)) db.chores = [];
    
    // Ensure recurrence fields exist
    if (!chore.recurrence) chore.recurrence = 'none';
    if (!chore.nextDueDate) chore.nextDueDate = chore.date;

    const idx = db.chores.findIndex(c => String(c.id) === String(chore.id));
    if (idx >= 0) {
      db.chores[idx] = { ...db.chores[idx], ...chore };
    } else {
      db.chores.push({ id: String(Date.now()), name: chore.name, recurrence: chore.recurrence, nextDueDate: chore.nextDueDate, completedDates: [] });
    }
    await saveDB(db);
  } catch (e) {
    console.error('Failed to save chore:', e);
  }
};

export const deleteChore = async (id) => {
  try {
    const db = await getDB();
    db.chores = (db.chores || []).filter(c => String(c.id) !== String(id));
    await saveDB(db);
  } catch (e) {
    console.error('Failed to delete chore:', e);
  }
};

// Helper to calculate next due date based on recurrence
export const getNextDueDate = (currentDateStr, recurrence) => {
  if (!recurrence || recurrence === 'none') return null;
  
  const d = new Date(currentDateStr + 'T12:00:00');
  if (recurrence === 'daily') d.setDate(d.getDate() + 1);
  else if (recurrence === 'weekly') d.setDate(d.getDate() + 7);
  else if (recurrence === 'monthly') d.setMonth(d.getMonth() + 1);
  
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
};

// Mental Health Tracking
export const getMentalHealthByDate = async (date) => {
  const db = await getDB();
  return (db.mentalHealth || []).find(m => m.date === date) || { date, checks: {} };
};

export const saveMentalHealthCheck = async (date, timeOfDay, mood, brain) => {
  try {
    const db = await getDB();
    if (!Array.isArray(db.mentalHealth)) db.mentalHealth = [];
    let idx = db.mentalHealth.findIndex(m => m.date === date);
    if (idx < 0) {
      db.mentalHealth.push({ date, checks: {} });
      idx = db.mentalHealth.length - 1;
    }
    db.mentalHealth[idx].checks[timeOfDay] = { mood, brain };
    await saveDB(db);
  } catch (e) {
    console.error('Failed to save mental health check:', e);
  }
};

export const getWeeklyMentalHealth = async (endDate) => {
  const db = await getDB();
  const end = new Date(endDate + 'T12:00:00');
  const weekDates = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(d.getDate() - i);
    weekDates.push(new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(d));
  }

  return weekDates.map(date => {
    const entry = (db.mentalHealth || []).find(m => m.date === date);
    return entry || { date, checks: {} };
  });
};

// Combined snapshot used by the Android today-alert and its in-app panel.
export const getTodayAlertData = async (date) => {
  const [hygiene, bedroom, chores, auto, meds, prescriptions] = await Promise.all([
    getHygieneByDate(date),
    getBedroomTasksByDate(date),
    getChoresByDate(date),
    getAutoHabits(),
    getMedsByDate(date),
    getPrescriptionsForDate(date),
  ]);

  return { hygiene, bedroom, chores, auto, meds, prescriptions };
};
