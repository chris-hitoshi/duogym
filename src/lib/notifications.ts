import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { dayKey, dayKinds, type Session, type Workout } from '@/lib/logic';
import type { Settings } from '@/lib/store';

const CHANNEL = 'treino';
const REST_ID = 'descanso'; // the one rest-over alert; syncReminders leaves it alone

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    // With the app open, the rest-over alert is already a vibration on the workout screen.
    handleNotification: async (n) => {
      const show = n.request.identifier !== REST_ID;
      return { shouldPlaySound: show, shouldSetBadge: false, shouldShowBanner: show, shouldShowList: show };
    },
  });
}

// Android drops notifications sent to a channel that doesn't exist; creating it again is a no-op.
const ensureChannel = () =>
  Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Lembretes de treino',
    importance: AndroidImportance.HIGH,
  });

/**
 * Asks for notification permission. Call it from a tap: Android only shows the prompt then.
 * 'blocked' means the system will not ask again, so the user has to allow it in Settings.
 */
export async function askPermission(): Promise<'granted' | 'denied' | 'blocked'> {
  if (Platform.OS === 'web') return 'denied';
  await ensureChannel(); // Android 13+ only shows the permission prompt once a channel exists.
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  if (!current.canAskAgain) return 'blocked';
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted ? 'granted' : asked.canAskAgain ? 'denied' : 'blocked';
}

/**
 * Without the exact-alarm permission (denied by default on Android 14+) Android may fire a reminder
 * hours after its time. Opens the system screen to allow it; true when allowed.
 */
export async function askExactAlarms() {
  if (Platform.OS !== 'android') return true;
  const now = await Notifications.getExactAlarmPermissionsAsync();
  if (now.granted || !now.canAskAgain) return now.granted;
  return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
}

export const exactAlarmsAllowed = async () => Platform.OS !== 'android' || (await Notifications.getExactAlarmPermissionsAsync()).granted;

// Runs one sync at a time: two overlapping ones could cancel each other's reminders or schedule them twice.
let queue: Promise<unknown> = Promise.resolve();

/** Rebuilds every scheduled reminder from the current plan. Never prompts; resolves false without permission. */
export function syncReminders(workouts: Workout[], sessions: Session[], s: Settings): Promise<boolean> {
  const run = queue.then(() => rebuild(workouts, sessions, s));
  queue = run.catch(() => {});
  return run;
}

async function rebuild(workouts: Workout[], sessions: Session[], s: Settings) {
  if (Platform.OS === 'web') return false;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter((n) => n.identifier !== REST_ID).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (!s.reminder && !s.streakRisk) return true;
  if (!(await Notifications.getPermissionsAsync()).granted) return false;
  await ensureChannel();

  const kinds = dayKinds(workouts, s.week);
  const jobs: Promise<string>[] = [];
  if (s.reminder) {
    for (let day = 0; day < 7; day++) {
      if (kinds[day] !== 'train') continue;
      const w = workouts.find((x) => x.days.includes(day));
      jobs.push(
        Notifications.scheduleNotificationAsync({
          content: {
            title: 'Treino',
            body: w ? `Hoje é dia de ${w.name}.` : 'Hoje é dia de treino.',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: day + 1, // expo: 1 = domingo
            hour: s.hour,
            minute: s.minute,
            channelId: CHANNEL,
          },
        }),
      );
    }
  }

  if (s.streakRisk) {
    // shortcut: one-off alerts for the next 7 days, rebuilt on every app open; a user away a full week stops getting them.
    const doneToday = sessions.some((x) => dayKey(x.end) === dayKey(Date.now()));
    for (let i = 0; i < 7; i++) {
      const at = new Date();
      at.setDate(at.getDate() + i);
      at.setHours(21, 0, 0, 0);
      if (at.getTime() <= Date.now() || kinds[at.getDay()] !== 'train' || (i === 0 && doneToday)) continue;
      jobs.push(
        Notifications.scheduleNotificationAsync({
          content: {
            title: 'Sua Brasa está em risco',
            body: 'O treino de hoje ainda não foi feito. Dá tempo.',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: at,
            channelId: CHANNEL,
          },
        }),
      );
    }
  }
  await Promise.all(jobs);
  return true;
}

/**
 * Notifies when the rest ends, also with the phone locked or the app in the background. null cancels it.
 * Asks for permission only the first time (from the tap that started the rest); otherwise never prompts.
 */
export async function scheduleRestAlert(at: number | null) {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(REST_ID);
  if (!at || at <= Date.now()) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted && (perm.status !== 'undetermined' || (await askPermission()) !== 'granted')) return;
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    identifier: REST_ID,
    content: { title: 'Descanso acabou', body: 'Hora da próxima série.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
  });
}
