export const DEFAULT_TIMEZONE = 'America/New_York';

export const getTimeZone = () => {
  try {
    return localStorage.getItem('vitatrack-timezone') || DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
};

export const getTodayStr = (timezone) => {
  const tz = timezone || getTimeZone();
  const format = (timeZone) => new Intl.DateTimeFormat('en-CA', {
    timeZone: timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  try {
    return format(tz);
  } catch {
    return format(DEFAULT_TIMEZONE);
  }
};

export const startOfDayMs = (dateStr) => {
  const [year, month, day] = String(dateStr).split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 0, 0, 0, 0).getTime();
};

export const parseDateStr = (dateStr) => new Date(`${dateStr}T12:00:00`);

export const formatDuration = (ms) => {
  if (!Number.isFinite(ms)) return '';
  const totalMinutes = Math.floor(Math.abs(ms) / 60000);
  if (totalMinutes < 1) return 'less than a minute';

  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};

export const formatDueText = (item) => {
  if (!item.recurring) return 'Due today';
  if (item.remainingMs == null || !Number.isFinite(item.remainingMs)) return '';
  if (item.remainingMs > 0) return `${formatDuration(item.remainingMs)} remaining`;
  return `Overdue by ${formatDuration(-item.remainingMs)}`;
};

export const formatTime = (date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });