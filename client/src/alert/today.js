import { startOfDayMs } from './time';

const DAY_MS = 24 * 60 * 60 * 1000;

const recurringItem = ({ id, title, periodMs, lastCompletedAt, now, date, meta }) => {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const base = lastCompletedAt ? new Date(Number(lastCompletedAt)) : new Date(startOfDayMs(date));
  const nextDueAt = new Date(base.getTime() + periodMs);
  const remainingMs = nextDueAt.getTime() - nowMs;

  return {
    id,
    title,
    recurring: true,
    periodMs,
    nextDueAt: nextDueAt.toISOString(),
    remainingMs,
    due: remainingMs <= 0,
    meta,
  };
};

const simpleItem = ({ id, title, meta }) => ({
  id,
  title,
  recurring: false,
  remainingMs: 0,
  due: true,
  meta,
});

const buildHygieneItems = (hygiene, now, date) => (hygiene || [])
  .filter((task) => !task.completed)
  .map((task) => {
    const periodDays = Math.max(1, Number(task.repeatPeriod) || 1);
    return recurringItem({
      id: `hygiene:${task.task_name}`,
      title: task.task_name,
      periodMs: periodDays * DAY_MS,
      lastCompletedAt: task.lastCompletedAt,
      now,
      date,
      meta: periodDays === 1 ? 'Daily' : `Every ${periodDays} days`,
    });
  });

const buildBedroomGroups = (bedroom) => (bedroom || [])
  .map((slot) => ({
    id: `bedroom:${slot.timeSlot}`,
    label: `Bedroom · ${slot.timeSlot}`,
    items: (slot.items || [])
      .filter((item) => !item.completed)
      .map((item) => simpleItem({
        id: `bedroom:${slot.timeSlot}:${item.id}`,
        title: item.text,
        meta: 'Bedroom',
      })),
  }))
  .filter((group) => group.items.length > 0);

const buildChoreItems = (chores, date) => (chores || [])
  .filter((chore) => !chore.completed && (!chore.nextDueDate || chore.nextDueDate <= date))
  .map((chore) => simpleItem({
    id: `chore:${chore.id}`,
    title: chore.name,
    meta: chore.recurrence && chore.recurrence !== 'none'
      ? `Recurring · ${chore.recurrence}`
      : 'Due today',
  }));

const buildAutoItems = (auto) => (auto || [])
  .filter((habit) => !habit.completed && !habit.onCooldown)
  .map((habit) => simpleItem({
    id: `auto:${habit.id}`,
    title: habit.name,
    meta: 'Auto habit',
  }));

const buildMedicationItems = (meds) => (meds || [])
  .filter((med) => !med.completed)
  .map((med) => simpleItem({
    id: `med:${med.id}`,
    title: med.name,
    meta: 'Medication',
  }));

const buildPrescriptionItems = (prescriptions, date) => (prescriptions || [])
  .filter((rx) => !rx.completedToday && rx.nextDate && rx.nextDate <= date)
  .map((rx) => simpleItem({
    id: `rx:${rx.id}`,
    title: rx.name,
    meta: 'Prescription',
  }));

export const buildTodayGroups = ({
  date,
  now,
  hygiene = [],
  bedroom = [],
  chores = [],
  auto = [],
  meds = [],
  prescriptions = [],
}) => {
  const groups = [
    ...buildBedroomGroups(bedroom),
    { id: 'hygiene', label: 'Hygiene', items: buildHygieneItems(hygiene, now, date) },
    { id: 'chores', label: 'Chores', items: buildChoreItems(chores, date) },
    { id: 'auto', label: 'Auto', items: buildAutoItems(auto) },
    { id: 'medications', label: 'Medications', items: buildMedicationItems(meds) },
    { id: 'prescriptions', label: 'Prescriptions', items: buildPrescriptionItems(prescriptions, date) },
  ].filter((group) => group.items.length > 0);

  const remaining = groups.reduce((sum, group) => sum + group.items.length, 0);
  const completed = (hygiene || []).filter((task) => task.completed).length
    + (bedroom || []).reduce((sum, slot) => sum + (slot.items || []).filter((item) => item.completed).length, 0)
    + (auto || []).filter((habit) => habit.completed).length
    + (meds || []).filter((med) => med.completed).length
    + (prescriptions || []).filter((rx) => rx.completedToday).length;

  return {
    groups,
    summary: {
      remaining,
      completed,
      total: remaining + completed,
      groupCount: groups.length,
    },
  };
};