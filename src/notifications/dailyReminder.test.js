import test from 'node:test';
import assert from 'node:assert/strict';
import { createDailyReminderService, NOTIFICATION_ID, TEST_NOTIFICATION_ID, shouldShowReminderPrompt } from './dailyReminder.js';

function fixture(initialSettings = null, platform = 'android', debug = true) {
  const entries = new Map();
  if (initialSettings) entries.set('idelis.daily-reminder', JSON.stringify(initialSettings));
  const scheduled = new Map();
  const calls = [];
  const storage = { getItem: (key) => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
  const notifications = {
    cancel: async ({ notifications: items }) => { calls.push(['cancel', items.map(({ id }) => id)]); items.forEach(({ id }) => scheduled.delete(id)); },
    schedule: async ({ notifications: items }) => { calls.push(['schedule', items]); items.forEach((item) => scheduled.set(item.id, item)); },
    checkPermissions: async () => ({ display: 'granted' }),
    requestPermissions: async () => { throw new Error('unexpected permission request'); },
    getPending: async () => ({ notifications: [...scheduled.values(), { id: 99, schedule: { at: 'delivered' } }] }),
    getAll: async () => ({ notifications: [...scheduled.values()] }),
  };
  const service = createDailyReminderService({ notifications, isNative: () => true, canUseDebug: async () => debug, getPlatform: () => platform, getStorage: () => storage, now: () => 100000 });
  return { service, scheduled, calls, storage, notifications };
}

test('startup replaces the old repeating alarm with one calendar-based daily reservation', async () => {
  const f = fixture({ enabled: true, time: '20:00', promptAnswered: true });
  f.scheduled.set(NOTIFICATION_ID, { id: NOTIFICATION_ID, schedule: { at: new Date(), repeats: true } });
  f.scheduled.set(TEST_NOTIFICATION_ID, { id: TEST_NOTIFICATION_ID });
  await f.service.restoreDailyReminder();
  assert.deepEqual([...f.scheduled.keys()], [NOTIFICATION_ID]);
  const daily = f.scheduled.get(NOTIFICATION_ID);
  assert.deepEqual(daily.schedule, { on: { hour: 20, minute: 0, second: 0 }, allowWhileIdle: false });
  assert.equal(daily.isExactNotification, false);
  assert.equal(f.service.getDailyReminderSettings().time, '20:00');
});

test('time change replaces the previous reservation, and OFF cancels both IDs', async () => {
  const f = fixture();
  await f.service.updateDailyReminder({ enabled: true, time: '07:35' });
  await f.service.scheduleTestReminder();
  await f.service.updateDailyReminder({ enabled: true, time: '18:45' });
  assert.deepEqual(f.scheduled.get(NOTIFICATION_ID).schedule.on, { hour: 18, minute: 45, second: 0 });
  await f.service.updateDailyReminder({ enabled: false, time: '18:45' });
  assert.equal(f.scheduled.size, 0);
  assert.equal(f.service.getDailyReminderSettings().time, '18:45');
});

test('rapid test taps schedule a single one-shot and OFF wins over in-flight startup', async () => {
  const f = fixture({ enabled: true, time: '20:00', promptAnswered: true });
  await Promise.all([f.service.scheduleTestReminder(), f.service.scheduleTestReminder(), f.service.scheduleTestReminder()]);
  assert.equal(f.calls.filter(([name]) => name === 'schedule').length, 1);
  const item = f.scheduled.get(TEST_NOTIFICATION_ID);
  assert.deepEqual(item.schedule, { at: new Date(105000), repeats: false });
  assert.equal(item.isExactNotification, false);
  await Promise.all([f.service.restoreDailyReminder(), f.service.updateDailyReminder({ enabled: false, time: '20:00' })]);
  assert.equal(f.scheduled.size, 0);
});

test('startup clears stale reservations even when notifications are OFF', async () => {
  const f = fixture({ enabled: false, time: '09:15', promptAnswered: true });
  f.scheduled.set(NOTIFICATION_ID, { id: NOTIFICATION_ID });
  f.scheduled.set(TEST_NOTIFICATION_ID, { id: TEST_NOTIFICATION_ID });
  await f.service.restoreDailyReminder();
  assert.equal(f.scheduled.size, 0);
  assert.equal(f.service.getDailyReminderSettings().time, '09:15');
});

test('pending inspection excludes retained delivered records on Android', async () => {
  const f = fixture();
  await f.service.updateDailyReminder({ enabled: true, time: '20:00' });
  const result = await f.service.getPendingReminders();
  assert.deepEqual(result.notifications.map(({ id }) => id), [NOTIFICATION_ID]);
});

test('denied permission does not leave stale reservations or discard the selected time', async () => {
  const f = fixture({ enabled: true, time: '20:00', promptAnswered: true });
  f.scheduled.set(NOTIFICATION_ID, { id: NOTIFICATION_ID });
  f.scheduled.set(TEST_NOTIFICATION_ID, { id: TEST_NOTIFICATION_ID });
  f.notifications.checkPermissions = async () => ({ display: 'denied' });
  f.notifications.requestPermissions = async () => ({ display: 'denied' });
  const result = await f.service.updateDailyReminder({ enabled: true, time: '19:30' });
  assert.equal(result.status, 'permission-denied');
  assert.equal(result.settings.enabled, false);
  assert.equal(result.settings.time, '19:30');
  assert.equal(f.scheduled.size, 0);
});

test('release blocks test scheduling and inspection while allowing the daily reminder', async () => {
  const f = fixture(null, 'android', false);
  f.notifications.getPending = async () => { throw new Error('debug inspection must not execute'); };
  assert.equal((await f.service.scheduleTestReminder()).status, 'unavailable');
  assert.equal((await f.service.getPendingReminders()).status, 'unavailable');
  assert.equal(f.calls.length, 0);
  const result = await f.service.updateDailyReminder({ enabled: true, time: '20:00' });
  assert.equal(result.status, 'scheduled');
  assert.deepEqual([...f.scheduled.keys()], [NOTIFICATION_ID]);
});

test('release startup preserves player data and never asks for permission on its own', async () => {
  const f = fixture({ enabled: true, time: '06:30', promptAnswered: true }, 'android', false);
  const playerData = '{"profile":{"gender":"male"},"game":{"money":1234},"challenges":[{"id":"saved"}]}';
  f.storage.setItem('coach_goal_data_v1', playerData);
  f.scheduled.set(NOTIFICATION_ID, { id: NOTIFICATION_ID, schedule: { repeats: true } });
  f.notifications.checkPermissions = async () => ({ display: 'denied' });
  await f.service.restoreDailyReminder();
  assert.equal(f.storage.getItem('coach_goal_data_v1'), playerData);
  assert.deepEqual(f.service.getDailyReminderSettings(), { enabled: true, time: '06:30', promptShown: false, promptAnswered: true });
  assert.equal(f.scheduled.size, 0);
  assert.equal((await f.service.getPendingReminders()).status, 'unavailable');
});

test('an existing user without notification settings remains opted out after startup', async () => {
  const f = fixture(null, 'android', false);
  const playerData = '{"profile":{"gender":"male"},"game":{"money":1234}}';
  f.storage.setItem('coach_goal_data_v1', playerData);
  f.notifications.checkPermissions = async () => { throw new Error('permission must not be checked for an opted-out user'); };
  await f.service.restoreDailyReminder();
  assert.equal(f.storage.getItem('coach_goal_data_v1'), playerData);
  assert.equal(f.service.getDailyReminderSettings().enabled, false);
  assert.equal(f.scheduled.size, 0);
});

test('prompt state persists across service instances and respects earlier answers and enabled reminders', () => {
  const f = fixture();
  assert.equal(shouldShowReminderPrompt(f.service.getDailyReminderSettings()), true);
  f.service.markReminderPromptShown();
  assert.equal(f.service.getDailyReminderSettings().promptShown, true);
  // Closing the app before answering does not count as a response.
  const restarted = createDailyReminderService({ notifications: f.notifications, isNative: () => true, getStorage: () => f.storage });
  assert.equal(shouldShowReminderPrompt(restarted.getDailyReminderSettings()), true);
  restarted.markReminderPromptAnswered();
  assert.equal(shouldShowReminderPrompt(f.service.getDailyReminderSettings()), false);
  assert.equal(shouldShowReminderPrompt({ enabled: true, promptAnswered: false }), false);
  assert.equal(shouldShowReminderPrompt({ enabled: false, promptAnswered: true }), false);
  assert.equal(f.service.getDailyReminderSettings().time, '20:00');
});

test('a failed schedule keeps the reminder off, saves the selected time and records the answer', async () => {
  const f = fixture();
  f.notifications.schedule = async () => { throw new Error('schedule failed'); };
  await assert.rejects(f.service.updateDailyReminder({ enabled: true, time: '21:15' }), /schedule failed/);
  const settings = f.service.getDailyReminderSettings();
  assert.equal(settings.enabled, false);
  assert.equal(settings.time, '21:15');
  assert.equal(settings.promptAnswered, true);
  assert.equal(f.scheduled.size, 0);
});

test('an accepted prompt enables only after successfully scheduling the chosen time', async () => {
  const f = fixture();
  f.service.markReminderPromptShown();
  const originalSchedule = f.notifications.schedule;
  f.notifications.schedule = async (request) => {
    assert.equal(f.service.getDailyReminderSettings().enabled, false);
    await originalSchedule(request);
  };
  const result = await f.service.updateDailyReminder({ enabled: true, time: '07:45' });
  assert.equal(result.settings.enabled, true);
  assert.equal(result.settings.promptShown, true);
  assert.equal(result.settings.promptAnswered, true);
  assert.deepEqual(f.scheduled.get(NOTIFICATION_ID).schedule.on, { hour: 7, minute: 45, second: 0 });
  assert.equal(shouldShowReminderPrompt(result.settings), false);
});

test('web cannot enable a reminder without an actual reservation', async () => {
  const f = fixture();
  const service = createDailyReminderService({ notifications: f.notifications, isNative: () => false, getStorage: () => f.storage });
  const result = await service.updateDailyReminder({ enabled: true, time: '08:15' });
  assert.equal(result.status, 'web');
  assert.equal(result.settings.enabled, false);
  assert.equal(result.settings.time, '08:15');
  assert.equal(result.settings.promptAnswered, true);
  assert.equal(f.calls.length, 0);
});

test('debug reset changes only prompt flags and leaves player data and reservations intact', async () => {
  const f = fixture({ enabled: true, time: '07:45', promptShown: true, promptAnswered: true, extra: 'preserved' });
  const playerData = '{"game":{"money":1234,"furniture":["chair"]},"challenges":[{"id":"quest"}]}';
  f.storage.setItem('coach_goal_data_v1', playerData);
  const reservation = { id: NOTIFICATION_ID, schedule: { on: { hour: 7, minute: 45 } } };
  f.scheduled.set(NOTIFICATION_ID, reservation);
  assert.equal((await f.service.resetReminderPromptFlags()).status, 'reset');
  assert.deepEqual(JSON.parse(f.storage.getItem('idelis.daily-reminder')), { enabled: true, time: '07:45', promptShown: false, promptAnswered: false, extra: 'preserved' });
  assert.equal(f.storage.getItem('coach_goal_data_v1'), playerData);
  assert.deepEqual(f.scheduled.get(NOTIFICATION_ID), reservation);
  assert.equal(f.calls.length, 0);
  assert.equal(shouldShowReminderPrompt(f.service.getDailyReminderSettings()), false);
});

test('release cannot reset prompt flags even if the debug method is called directly', async () => {
  const f = fixture({ enabled: false, time: '20:00', promptShown: true, promptAnswered: true }, 'android', false);
  const before = f.storage.getItem('idelis.daily-reminder');
  assert.equal((await f.service.resetReminderPromptFlags()).status, 'unavailable');
  assert.equal(f.storage.getItem('idelis.daily-reminder'), before);
  assert.equal(f.calls.length, 0);
});
