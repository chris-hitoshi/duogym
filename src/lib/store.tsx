import { Storage } from '@/lib/kv';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { widgetProps, type ExerciseLog, type Session, type WeekPlan, type Workout } from '@/lib/logic';
import { scheduleRestAlert, syncReminders } from '@/lib/notifications';
import { syncWidgets } from '@/lib/widgets';

export type Settings = { reminder: boolean; hour: number; minute: number; restAlert: boolean; streakRisk: boolean; dark: boolean; week: WeekPlan };
export type Active = { workoutId: string; start: number; index: number; restEnd: number | null; exercises: ExerciseLog[] };
export type Data = { workouts: Workout[]; sessions: Session[]; settings: Settings; active: Active | null };

const KEY = 'duogym:v1';
const EMPTY: Data = {
  workouts: [],
  sessions: [],
  active: null,
  settings: { reminder: false, hour: 18, minute: 30, restAlert: true, streakRisk: false, dark: false, week: [null, null, null, null, null, null, null] },
};

function load(): Data {
  const raw = Storage.getItemSync(KEY);
  if (!raw) return EMPTY;
  try {
    const parsed = JSON.parse(raw);
    return { ...EMPTY, ...parsed, settings: { ...EMPTY.settings, ...parsed.settings } };
  } catch {
    Storage.setItemSync(`${KEY}:corrupt:${Date.now()}`, raw); // keep the bytes instead of overwriting them
    return EMPTY;
  }
}

function persist(data: Data) {
  try {
    Storage.setItemSync(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

type Store = {
  data: Data;
  /** Applies the change in memory and saves it. Returns false when saving failed (the change stays on screen). */
  update: (fn: (d: Data) => Data) => boolean;
  retrySave: () => boolean;
  remindersOk: boolean | null;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(load);
  const ref = useRef(data);
  const [remindersOk, setRemindersOk] = useState<boolean | null>(null);

  const update = useCallback((fn: (d: Data) => Data) => {
    ref.current = fn(ref.current);
    setData(ref.current);
    return persist(ref.current);
  }, []);
  const retrySave = useCallback(() => persist(ref.current), []);

  const { workouts, settings, sessions } = data;
  useEffect(() => {
    syncReminders(workouts, sessions, settings).then(setRemindersOk, (e) => {
      console.warn('Falha ao agendar lembretes', e);
      setRemindersOk(false);
    });
  }, [workouts, settings, sessions]);
  // A new rest schedules its alert; the next set, finishing or cancelling the workout (restEnd gone) cancels it.
  const restAt = settings.restAlert ? (data.active?.restEnd ?? null) : null;
  useEffect(() => {
    scheduleRestAlert(restAt).catch((e) => console.warn('Falha ao agendar o aviso de descanso', e));
  }, [restAt]);
  // shortcut: widgets refresh only when the app changes data; a day change shows yesterday's state until the app opens.
  useEffect(() => syncWidgets(widgetProps(workouts, sessions, settings.week, settings.dark)), [workouts, sessions, settings.week, settings.dark]);

  return <Ctx.Provider value={{ data, update, retrySave, remindersOk }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const store = useContext(Ctx);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
