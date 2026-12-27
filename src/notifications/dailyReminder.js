import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { isDebugBuild } from './debugBuild.js';

const STORAGE_KEY = 'idelis.daily-reminder';
export const NOTIFICATION_ID = 41001;
export const TEST_NOTIFICATION_ID = 41002;
const DEFAULT_SETTINGS = { enabled: false, time: '20:00', promptShown: false, promptAnswered: false };
const TITLE = '今日の小さな一歩を踏み出そう！';
const BODY = '少しずつでも、理想の自分に近づいていこう。';
const normalizeTime = (time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : DEFAULT_SETTINGS.time;
export const shouldShowReminderPrompt = (settings) => !settings.enabled && !settings.promptAnswered;

export function createDailyReminderService({ notifications, isNative, getStorage, canUseDebug = isDebugBuild, getPlatform = () => Capacitor.getPlatform(), now = () => Date.now() }) {
  // Serialize startup reconciliation, settings changes and test taps. Otherwise
  // overlapping cancel/schedule calls can recreate a reservation after OFF.
  let pendingOperation = Promise.resolve();
  const enqueue = (operation) => {
    const result = pendingOperation.then(operation);
    pendingOperation = result.catch(() => {});
    return result;
  };
  const getDailyReminderSettings = () => {
    try {
      const saved = JSON.parse(getStorage().getItem(STORAGE_KEY));
      return { ...DEFAULT_SETTINGS, ...saved, time: normalizeTime(saved?.time) };
    } catch { return { ...DEFAULT_SETTINGS }; }
  };
  const saveSettings = (settings) => {
    const next = { ...DEFAULT_SETTINGS, ...settings, time: normalizeTime(settings.time) };
    getStorage().setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  };
  const cancel = (ids) => notifications.cancel({ notifications: ids.map((id) => ({ id })) });
  const scheduleDailyReminder = async (time) => {
    const [hour, minute] = normalizeTime(time).split(':').map(Number);
    await cancel([NOTIFICATION_ID]);
    await notifications.schedule({ notifications: [{
      id: NOTIFICATION_ID, title: TITLE, body: BODY,
      schedule: { on: { hour, minute, second: 0 }, allowWhileIdle: false },
      isExactNotification: false, data: { destination: 'home' },
    }] });
  };

  const updateDailyReminder = (settings) => enqueue(async () => {
    const next = saveSettings({ ...getDailyReminderSettings(), enabled: false, time: settings.time, promptAnswered: true });
    if (!isNative()) return { settings: next, status: 'web' };
    if (!settings.enabled) {
      await cancel([NOTIFICATION_ID, TEST_NOTIFICATION_ID]);
      return { settings: next, status: 'disabled' };
    }
    try {
      await cancel([NOTIFICATION_ID]);
      const permissions = await notifications.checkPermissions();
      const result = permissions.display === 'granted' ? permissions : await notifications.requestPermissions();
      if (result.display !== 'granted') {
        await cancel([NOTIFICATION_ID, TEST_NOTIFICATION_ID]);
        return { settings: next, status: 'permission-denied' };
      }
      await scheduleDailyReminder(next.time);
      return { settings: saveSettings({ ...next, enabled: true }), status: 'scheduled' };
    } catch (error) {
      // A failed permission request or schedule must not leave an enabled flag
      // or a partially-created reservation behind.
      try { await cancel([NOTIFICATION_ID]); } catch { /* Preserve the original error. */ }
      throw error;
    }
  });

  const restoreDailyReminder = () => enqueue(async () => {
    const settings = getDailyReminderSettings();
    if (!isNative()) return settings;
    // Remove both known IDs, including the old at/repeats alarm, even when OFF.
    await cancel([NOTIFICATION_ID, TEST_NOTIFICATION_ID]);
    if (settings.enabled && (await notifications.checkPermissions()).display === 'granted') {
      await scheduleDailyReminder(settings.time);
    }
    return settings;
  });

  let testInFlight;
  const scheduleTestReminder = () => {
    if (testInFlight) return testInFlight;
    const operation = enqueue(async () => {
      if (!await canUseDebug()) return { status: 'unavailable' };
      if (!isNative()) return { status: 'web' };
      const permissions = await notifications.checkPermissions();
      const result = permissions.display === 'granted' ? permissions : await notifications.requestPermissions();
      if (result.display !== 'granted') return { status: 'permission-denied' };
      await cancel([TEST_NOTIFICATION_ID]);
      await notifications.schedule({ notifications: [{
        id: TEST_NOTIFICATION_ID, title: TITLE, body: BODY,
        schedule: { at: new Date(now() + 5000), repeats: false },
        isExactNotification: false, data: { destination: 'home' },
      }] });
      return { status: 'scheduled' };
    });
    testInFlight = operation.finally(() => { testInFlight = undefined; });
    return testInFlight;
  };

  const getPendingReminders = () => enqueue(async () => {
    if (!await canUseDebug()) return { status: 'unavailable', notifications: [] };
    if (!isNative()) return { status: 'web', notifications: [] };
    const pending = await notifications.getPending();
    // Android 8.3.2 getPending also includes retained delivered/cancelled
    // records. Intersect with the plugin's scheduled-state query.
    if (getPlatform() === 'android') {
      const scheduled = await notifications.getAll({ state: 'SCHEDULED' });
      const ids = new Set(scheduled.notifications.map(({ id }) => id));
      return { status: 'ok', notifications: pending.notifications.filter(({ id }) => ids.has(id)) };
    }
    return { status: 'ok', notifications: pending.notifications };
  });

  const resetReminderPromptFlags = () => enqueue(async () => {
    if (!await canUseDebug()) return { status: 'unavailable' };
    const storage = getStorage();
    const raw = storage.getItem(STORAGE_KEY);
    const saved = raw === null ? {} : JSON.parse(raw);
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Invalid reminder settings');
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, promptShown: false, promptAnswered: false }));
    return { status: 'reset' };
  });

  return { getDailyReminderSettings, updateDailyReminder, restoreDailyReminder, scheduleTestReminder, getPendingReminders, resetReminderPromptFlags,
    markReminderPromptShown: () => saveSettings({ ...getDailyReminderSettings(), promptShown: true }),
    markReminderPromptAnswered: () => saveSettings({ ...getDailyReminderSettings(), promptAnswered: true }) };
}

const service = createDailyReminderService({ notifications: LocalNotifications, isNative: () => Capacitor.isNativePlatform(), getStorage: () => localStorage });
export const { getDailyReminderSettings, updateDailyReminder, restoreDailyReminder, scheduleTestReminder, getPendingReminders, resetReminderPromptFlags, markReminderPromptShown, markReminderPromptAnswered } = service;

export const addReminderTapListener = async (onTap) => {
  if (!Capacitor.isNativePlatform()) return () => {};
  const handle = await LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
    if (action.notification.id === NOTIFICATION_ID || action.notification.data?.destination === 'home') onTap();
  });
  return () => { void handle.remove(); };
};
