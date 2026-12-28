import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { formatDueText } from './time';

// Stable numeric ids keep each subgroup's notification updatable instead of
// stacking a new notification every refresh.
const NOTIF_BASE_ID = 41000;
const NOTIF_CEILING = 2000000000;
const CHANNEL_ID = 'vitatrack-today';

const ensureChannel = async () => {
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: "Today's tasks",
      description: 'Remaining daily tasks and cooldowns',
      importance: 4,
      sound: 'default',
      vibration: true,
    });
  } catch {
    // The plugin has a default channel; keep going if creation is unsupported.
  }
};

export const isNativeAndroid = () => {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
};

export const canUseLocalNotifications = () => {
  try {
    return typeof LocalNotifications?.schedule === 'function';
  } catch {
    return false;
  }
};

export const requestNotificationPermission = async () => {
  if (!isNativeAndroid() || !canUseLocalNotifications()) {
    return { granted: false, status: 'unsupported' };
  }

  try {
    const result = await LocalNotifications.requestPermissions();
    return { granted: result?.display === 'granted', status: result?.display || 'unknown' };
  } catch (error) {
    return { granted: false, status: 'error', error: error?.message || String(error) };
  }
};

const hashToId = (value) => {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash % (NOTIF_CEILING - NOTIF_BASE_ID)) + NOTIF_BASE_ID;
};

export const groupsToNotifications = (groups) => groups.map((group) => {
  const lines = group.items.slice(0, 4).map((item) => `• ${item.title}${item.recurring ? ` — ${formatDueText(item)}` : ''}`);
  if (group.items.length > 4) lines.push(`• +${group.items.length - 4} more`);

  return {
    id: hashToId(group.id),
    title: `${group.label} · VitaTrack`,
    body: group.items.length === 1
      ? group.items[0].title
      : `${group.items.length} task${group.items.length === 1 ? '' : 's'} left`,
    inboxList: lines.slice(0, 5),
    ongoing: true,
    autoCancel: false,
    foreground: false,
    channelId: CHANNEL_ID,
    schedule: { at: new Date(Date.now() + 1000) },
  };
});

export const syncAlerts = async (groups) => {
  if (!isNativeAndroid() || !canUseLocalNotifications()) {
    return { ok: false, reason: 'unsupported' };
  }

  try {
    const permission = await LocalNotifications.checkPermissions();
    if (permission?.display !== 'granted') {
      return { ok: false, reason: 'permission', permission: permission?.display || 'unknown' };
    }

    const notifications = groupsToNotifications(groups);
    const existing = await LocalNotifications.getAll();
    const ours = (existing?.notifications || [])
      .filter((notification) => notification.id >= NOTIF_BASE_ID)
      .map((notification) => ({ id: notification.id }));

    // Re-post under the stable ids so updates replace the old shade cards.
    if (ours.length > 0) await LocalNotifications.cancel({ notifications: ours });
    if (notifications.length === 0) return { ok: true, count: 0 };

    await ensureChannel();
    const result = await LocalNotifications.schedule({ notifications });
    return { ok: true, count: notifications.length, warning: result?.warning };
  } catch (error) {
    return { ok: false, reason: 'error', error: error?.message || String(error) };
  }
};

export const clearAlerts = async () => {
  if (!isNativeAndroid() || !canUseLocalNotifications()) {
    return { ok: false, reason: 'unsupported' };
  }

  try {
    const existing = await LocalNotifications.getAll();
    const ours = (existing?.notifications || [])
      .filter((notification) => notification.id >= NOTIF_BASE_ID)
      .map((notification) => ({ id: notification.id }));

    if (ours.length > 0) await LocalNotifications.cancel({ notifications: ours });
    return { ok: true, count: ours.length };
  } catch (error) {
    return { ok: false, reason: 'error', error: error?.message || String(error) };
  }
};