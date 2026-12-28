import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, BellOff } from 'lucide-react';
import { getTodayStr } from '../alert/time';
import { getTodayAlertData } from '../db';
import { buildTodayGroups } from '../alert/today';
import {
  clearAlerts,
  isNativeAndroid,
  requestNotificationPermission,
  syncAlerts,
} from '../alert/notifications';
import TodayAlertPanel from './TodayAlertPanel';

export default function TodayAlert() {
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState(null);
  const [enabled, setEnabled] = useState(() => localStorage.getItem('vitatrack-alerts-enabled') === 'true');
  const [groups, setGroups] = useState([]);
  const [summary, setSummary] = useState({ remaining: 0, completed: 0, total: 0, groupCount: 0 });
  const [date, setDate] = useState(getTodayStr());
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const refresh = useCallback(async (syncNotifications = true, enabledOverride = null) => {
    const currentDate = getTodayStr();
    setDate(currentDate);
    const isEnabled = enabledOverride ?? enabledRef.current;

    try {
      const data = await getTodayAlertData(currentDate);
      const built = buildTodayGroups({ date: currentDate, now: new Date(), ...data });
      setGroups(built.groups);
      setSummary(built.summary);
      setLastUpdated(new Date());

      if (!isEnabled) return { ok: true, skipped: true };

      if (!syncNotifications) {
        setStatus('ready');
        setError(null);
        return { ok: true, synced: false };
      }

      const result = await syncAlerts(built.groups);
      if (result.ok) {
        setStatus('ready');
        setError(null);
      } else if (result.reason === 'permission') {
        setStatus('permission');
        setError('Notification permission is not granted.');
      } else if (result.reason === 'unsupported') {
        setStatus('unsupported');
      } else {
        setStatus('error');
        setError(result.error || 'Could not update the notification alert.');
      }
      return result;
    } catch (e) {
      console.error('Failed to refresh today alerts:', e);
      if (!syncNotifications) {
        setStatus('error');
        setError(e?.message || 'Failed to load today’s tasks.');
      }
      return { ok: false, reason: 'error' };
    }
  }, []);

  useEffect(() => {
    setSlot(document.getElementById('today-alert-slot'));
  }, []);

  useEffect(() => {
    let alive = true;

    const run = () => {
      if (alive) refresh();
    };

    run();

    const tick = () => {
      if (alive) refresh(false);
    };
    const interval = setInterval(tick, 60000);
    // Reschedule the shade cards a few times an hour so their countdowns stay
    // fresh without posting a new card every minute.
    const syncInterval = setInterval(() => {
      if (alive) refresh(true);
    }, 5 * 60 * 1000);
    const onDataChange = () => run();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') run();
    };
    const openEvent = () => setOpen(true);

    window.addEventListener('vitatrack:data-changed', onDataChange);
    window.addEventListener('vitatrack:open-today-alert', openEvent);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      alive = false;
      clearInterval(interval);
      clearInterval(syncInterval);
      window.removeEventListener('vitatrack:data-changed', onDataChange);
      window.removeEventListener('vitatrack:open-today-alert', openEvent);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refresh]);

  const openPanel = async () => {
    setOpen(true);

    if (enabledRef.current) {
      await refresh(true);
      return;
    }

    // On Android the first tap should ask for notification permission; in a
    // browser there is no native notification shelf, so just show the panel.
    if (!isNativeAndroid()) {
      await refresh(true);
      return;
    }

    const permission = await requestNotificationPermission();
    if (permission.granted) {
      setEnabled(true);
      enabledRef.current = true;
      localStorage.setItem('vitatrack-alerts-enabled', 'true');
      await refresh(true, true);
    } else {
      setStatus('permission');
      setError(
        permission.status === 'denied'
          ? 'Notifications are blocked. Allow them in Android settings, then reopen VitaTrack.'
          : 'Notification permission is required to show the alert in the shade.'
      );
    }
  };

  const toggleEnabled = async () => {
    if (enabledRef.current) {
      setEnabled(false);
      enabledRef.current = false;
      localStorage.setItem('vitatrack-alerts-enabled', 'false');
      await clearAlerts();
      setStatus('idle');
      setError(null);
      return;
    }

    const permission = await requestNotificationPermission();
    if (permission.granted) {
      setEnabled(true);
      enabledRef.current = true;
      localStorage.setItem('vitatrack-alerts-enabled', 'true');
      await refresh(true, true);
    } else {
      setEnabled(false);
      setStatus('permission');
      setError(
        permission.status === 'denied'
          ? 'Notifications are blocked. Allow them in Android settings, then reopen VitaTrack.'
          : 'Notification permission is required to show the alert in the shade.'
      );
    }
  };

  const trigger = slot ? createPortal(
    <button
      type="button"
      onClick={openPanel}
      className="relative rounded-xl border border-gray-200 bg-white p-2.5 text-gray-600 shadow-sm transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
      title={enabled ? 'Today’s remaining tasks' : 'Enable today’s alert'}
      aria-label={enabled ? 'Today’s remaining tasks' : 'Enable today’s alert'}
    >
      {enabled ? <Bell size={18} /> : <BellOff size={18} />}
      {summary.remaining > 0 && (
        <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-blue-600 px-1.5 text-center text-[10px] font-bold leading-5 text-white">
          {summary.remaining > 9 ? '9+' : summary.remaining}
        </span>
      )}
      {status === 'permission' && (
        <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-red-500" />
      )}
    </button>,
    slot
  ) : null;

  return (
    <>
      {trigger}
      {open && createPortal(
        <TodayAlertPanel
          groups={groups}
          summary={summary}
          date={date}
          lastUpdated={lastUpdated}
          enabled={enabled}
          native={isNativeAndroid()}
          status={status}
          error={error}
          onClose={() => setOpen(false)}
          onRefresh={() => refresh()}
          onToggleEnabled={toggleEnabled}
        />,
        document.body
      )}
    </>
  );
}