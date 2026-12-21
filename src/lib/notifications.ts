import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { dayKey, dayKinds, type Session, type Workout } from '@/lib/logic';
import type { Settings } from '@/lib/store';

const CHANNEL = 'treino';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/**
 * Asks for notification permission. Call it from a tap: Android only shows the prompt then.
 * 'blocked' means the system will not ask again, so the user has to allow it in Settings.
 */
export async function askPermission(): Promise<'granted' | 'denied' | 'blocked'> {
  if (Platform.OS === 'web') return 'denied';
  // Android 13+ only shows the permission prompt once a channel exists.
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Lembretes de treino',
    importance: AndroidImportance.HIGH,
  });
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  if (!current.canAskAgain) return 'blocked';
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted ? 'granted' : asked.canAskAgain ? 'denied' : 'blocked';
}

/** Rebuilds every scheduled reminder from the current plan. Never prompts; returns false without permission. */
export async function syncReminders(workouts: Workout[], sessions: Session[], s: Settings) {
  if (Platform.OS === 'web') return false;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!s.reminder && !s.streakRisk) return true;
  if (!(await Notifications.getPermissionsAsync()).granted) return false;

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
