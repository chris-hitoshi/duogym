// Pure domain logic (no React Native imports) so scripts/logic.test.mjs can run it under plain Node.

export type Exercise = { id: string; name: string; sets: number; repsMin: number; repsMax: number };
export type Workout = { id: string; name: string; days: number[]; exercises: Exercise[] }; // days: 0 = domingo … 6 = sábado
export type SetLog = { kg: number; reps: number; rir: number }; // rir = reps sobrando
export type ExerciseLog = { exerciseId: string; name: string; sets: SetLog[] };
export type Session = {
  id: string;
  workoutId: string;
  workoutName: string;
  start: number;
  end: number;
  exercises: ExerciseLog[];
};

const DAY = 86_400_000;
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // a semana começa na segunda
export const DAY_LETTER = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export const DAY_NAME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export const dayKey = (t: number | Date) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const fmtKg = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const pad = (n: number) => String(n).padStart(2, '0');
/** Stopwatch text: 05:09, or 1:02:09 from one hour on. */
export const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ''}${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};
/** Workout length in words: 45 min, 1 h, 1 h 5 min. */
export const fmtDuration = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60_000));
  const h = Math.floor(m / 60);
  return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
};

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Terça, quinta e domingo" */
export function listDays(days: number[]) {
  const names = WEEK_ORDER.filter((d) => days.includes(d)).map((d) => DAY_NAME[d]);
  if (!names.length) return '';
  const text = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
  return capitalize(text);
}

/** Today's workout if planned, else the next planned one, else the first. inDays = -1 when nothing is planned. */
export function nextWorkout(workouts: Workout[], today: number) {
  for (let i = 0; i < 7; i++) {
    const day = (today + i) % 7;
    const w = workouts.find((x) => x.days.includes(day));
    if (w) return { w, inDays: i, day };
  }
  return { w: workouts[0], inDays: -1, day: today };
}

export type DayKind = 'train' | 'rest' | 'free';
/** The user's choice per weekday (0 = domingo); null follows the workouts. */
export type WeekPlan = (DayKind | null)[];

/** What each weekday is: the user's choice, else train when a workout is planned on it, else rest. */
export function dayKinds(workouts: Workout[], week: WeekPlan = []) {
  const planned = new Set(workouts.flatMap((w) => w.days));
  return Array.from({ length: 7 }, (_, d): DayKind => week[d] ?? (planned.has(d) ? 'train' : 'rest'));
}

export type DayState = 'done' | 'rest' | 'free' | 'plan' | 'idle';

/** Monday-to-Sunday of the current week: done, rest, free, plan (training day still ahead) or idle (training day missed). */
export function weekStates(kinds: DayKind[], sessions: Session[], now = Date.now()) {
  const done = new Set(sessions.map((s) => dayKey(s.end)));
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  return WEEK_ORDER.map((day, i): { day: number; state: DayState } => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const state = done.has(dayKey(d)) ? 'done' : kinds[day] !== 'train' ? kinds[day] : d >= today ? 'plan' : 'idle';
    return { day, state };
  });
}

export const newActive = (w: Workout, now = Date.now()) => ({
  workoutId: w.id,
  start: now,
  index: 0,
  restEnd: null as number | null,
  exercises: w.exercises.map((e): ExerciseLog => ({ exerciseId: e.id, name: e.name, sets: [] })),
});

/**
 * Days in a row with a workout. Only a missed training day breaks it: rest and free days never do,
 * and neither does today while it is still open.
 * shortcut: uses the current plan for past days; store plan history if plans start changing often.
 */
export function streak(kinds: DayKind[], sessions: Session[], now = Date.now()) {
  if (!sessions.length) return 0;
  const done = new Set(sessions.map((s) => dayKey(s.end)));
  const first = new Date(Math.min(...sessions.map((s) => s.end)));
  first.setHours(0, 0, 0, 0);
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  let count = 0;
  for (let i = 0; d.getTime() >= first.getTime(); i++, d.setDate(d.getDate() - 1)) {
    if (done.has(dayKey(d))) count++;
    else if (i > 0 && kinds[d.getDay()] === 'train') break;
  }
  return count;
}

/** Longest run ever, with the same rules as `streak`. */
export function bestStreak(kinds: DayKind[], sessions: Session[], now = Date.now()) {
  if (!sessions.length) return 0;
  const done = new Set(sessions.map((s) => dayKey(s.end)));
  const d = new Date(Math.min(...sessions.map((s) => s.end)));
  d.setHours(12, 0, 0, 0);
  const today = dayKey(now);
  let run = 0;
  let best = 0;
  for (; d.getTime() <= now || dayKey(d) === today; d.setDate(d.getDate() + 1)) {
    if (done.has(dayKey(d))) best = Math.max(best, ++run);
    else if (kinds[d.getDay()] === 'train' && dayKey(d) !== today) run = 0;
  }
  return best;
}

export const MONTH_NAME = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "Hoje", "Ontem", a weekday within the last week, else "27 de nov". */
export function dayLabel(t: number, now = Date.now()) {
  const a = new Date(t);
  const b = new Date(now);
  a.setHours(12, 0, 0, 0);
  b.setHours(12, 0, 0, 0);
  const ago = Math.round((b.getTime() - a.getTime()) / DAY);
  if (ago === 0) return 'Hoje';
  if (ago === 1) return 'Ontem';
  if (ago > 1 && ago < 7) return capitalize(DAY_NAME[a.getDay()]);
  return `${a.getDate()} de ${MONTH_NAME[a.getMonth()].slice(0, 3)}`;
}

/** "Dezembro", with the year when it isn't the current one. */
export function monthLabel(t: number, now = Date.now()) {
  const d = new Date(t);
  const name = capitalize(MONTH_NAME[d.getMonth()]);
  return d.getFullYear() === new Date(now).getFullYear() ? name : `${name} de ${d.getFullYear()}`;
}

export const volume = (sets: SetLog[]) => sets.reduce((sum, s) => sum + s.kg * s.reps, 0);
export const sessionVolume = (s: Session) => s.exercises.reduce((sum, e) => sum + volume(e.sets), 0);
export const bestKg = (sets: SetLog[]) => (sets.length ? Math.max(...sets.map((s) => s.kg)) : 0);

/** Most recent logged sets of an exercise, from sessions older than `before`. */
export function lastSets(sessions: Session[], exerciseId: string, before = Infinity) {
  for (let i = sessions.length - 1; i >= 0; i--) {
    if (sessions[i].end >= before) continue;
    const log = sessions[i].exercises.find((e) => e.exerciseId === exerciseId);
    if (log?.sets.length) return log.sets;
  }
  return undefined;
}

export function bestEver(sessions: Session[], exerciseId: string, before = Infinity) {
  let best = 0;
  for (const s of sessions) {
    if (s.end >= before) continue;
    for (const e of s.exercises) if (e.exerciseId === exerciseId) best = Math.max(best, bestKg(e.sets));
  }
  return best;
}

/** Exercises of `s` that beat every earlier session (a first time never counts as a record). */
export function sessionRecords(sessions: Session[], s: Session) {
  return s.exercises.flatMap((e) => {
    const before = bestEver(sessions, e.exerciseId, s.end);
    const now = bestKg(e.sets);
    return before > 0 && now > before ? [{ name: e.name, kg: now }] : [];
  });
}

/** Every exercise ever planned or logged, one per name, those of `workoutId` first. Reusing the id keeps its progress together. */
export function knownExercises(workouts: Workout[], sessions: Session[], workoutId: string) {
  const all = [
    ...[...workouts].sort((a, b) => Number(b.id === workoutId) - Number(a.id === workoutId)).flatMap((w) => w.exercises),
    ...sessions.flatMap((s) => s.exercises.map((e) => ({ id: e.exerciseId, name: e.name, sets: e.sets.length }))),
  ];
  const byName = new Map<string, { id: string; name: string; sets: number }>();
  for (const { id, name, sets } of all) if (!byName.has(sameName(name))) byName.set(sameName(name), { id, name, sets });
  return [...byName.values()];
}
export const sameName = (s: string) => s.trim().toLowerCase();

/** Double progression: every set reached the top of the rep range with at least 1 rep to spare → +2,5 kg. */
export function suggest(last: SetLog[] | undefined, repsMax: number) {
  if (!last?.length) return null;
  const kg = bestKg(last);
  const up = last.every((s) => s.reps >= repsMax && s.rir >= 1);
  return { kg: up ? kg + 2.5 : kg, up };
}

/** Max load per session over the last `weeks` weeks, oldest first. */
export function loadSeries(sessions: Session[], exerciseId: string, now = Date.now(), weeks = 12) {
  const from = now - weeks * 7 * DAY;
  return sessions
    .filter((s) => s.end >= from)
    .flatMap((s) => {
      const log = s.exercises.find((e) => e.exerciseId === exerciseId);
      return log?.sets.length ? [{ t: s.end, kg: bestKg(log.sets) }] : [];
    });
}

/** Times the series beat its own previous best. */
export const recordCount = (series: { kg: number }[]) =>
  series.reduce((acc, p, i) => (i > 0 && p.kg > Math.max(...series.slice(0, i).map((q) => q.kg)) ? acc + 1 : acc), 0);

/** Total volume per week, oldest first; the last bucket is the current 7 days. */
export function weeklyVolume(sessions: Session[], now = Date.now(), weeks = 6) {
  const out = Array<number>(weeks).fill(0);
  for (const s of sessions) {
    const ago = Math.floor((now - s.end) / (7 * DAY));
    if (ago >= 0 && ago < weeks) out[weeks - 1 - ago] += sessionVolume(s);
  }
  return out;
}

export type WidgetProps = {
  streak: number;
  title: string;
  sub: string;
  /** true when today's planned workout is still to do: the button starts it. */
  startable: boolean;
  url: string;
  week: { letter: string; state: DayState }[];
  dark: boolean;
};

/** What the home screen widgets show. Links use the app scheme from app.json. */
export function widgetProps(workouts: Workout[], sessions: Session[], week: WeekPlan = [], dark = false, now = Date.now()): WidgetProps {
  const kinds = dayKinds(workouts, week);
  const base = {
    streak: streak(kinds, sessions, now),
    week: weekStates(kinds, sessions, now).map(({ day, state }) => ({ letter: DAY_LETTER[day], state })),
    dark,
  };
  if (!workouts.length) return { ...base, title: 'Nenhum treino ainda', sub: 'Crie o primeiro no app', startable: false, url: 'duogym://treino' };

  const today = new Date(now).getDay();
  const doneToday = sessions.some((s) => dayKey(s.end) === dayKey(now));
  const todays = workouts.find((w) => w.days.includes(today));
  if (todays && !doneToday && kinds[today] !== 'rest') {
    return { ...base, title: `Hoje: ${todays.name}`, sub: plural(todays.exercises.length, 'exercício', 'exercícios'), startable: true, url: `duogym://iniciar?id=${todays.id}` };
  }
  const next = nextWorkout(workouts, (today + 1) % 7);
  return {
    ...base,
    title: doneToday ? 'Treino de hoje feito' : kinds[today] === 'free' ? 'Hoje é livre' : 'Hoje é descanso',
    sub: next.inDays < 0 ? 'Sem dia de treino' : `Próximo: ${DAY_NAME[next.day]}, ${next.w.name}`,
    startable: false,
    url: 'duogym://',
  };
}

// --- Backup: a plain JSON file the user keeps (Drive, Files, e-mail) and imports later or on another phone.

export type Backup = { app: 'duogym'; version: 1; exportedAt: string; workouts: Workout[]; sessions: Session[] };

export const makeBackup = (workouts: Workout[], sessions: Session[], now = Date.now()): Backup => ({
  app: 'duogym',
  version: 1,
  exportedAt: new Date(now).toISOString(),
  workouts,
  sessions,
});

/** "duogym-2026-12-21.json" */
export const backupName = (now = Date.now()) => {
  const d = new Date(now);
  return `duogym-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
};

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isArr = <T>(v: unknown, ok: (x: any) => x is T): v is T[] => Array.isArray(v) && v.every(ok);
const isExercise = (e: any): e is Exercise => !!e && isStr(e.id) && isStr(e.name) && isNum(e.sets) && isNum(e.repsMin) && isNum(e.repsMax);
const isWorkout = (w: any): w is Workout =>
  !!w && isStr(w.id) && isStr(w.name) && isArr(w.days, (d: any): d is number => Number.isInteger(d) && d >= 0 && d <= 6) && isArr(w.exercises, isExercise);
const isSet = (s: any): s is SetLog => !!s && isNum(s.kg) && isNum(s.reps) && isNum(s.rir);
const isLog = (e: any): e is ExerciseLog => !!e && isStr(e.exerciseId) && isStr(e.name) && isArr(e.sets, isSet);
const isSession = (s: any): s is Session =>
  !!s && isStr(s.id) && isStr(s.workoutId) && isStr(s.workoutName) && isNum(s.start) && isNum(s.end) && isArr(s.exercises, isLog);

/** Reads a backup file. Returns the data, or a message for the user when the file isn't a valid duogym backup. */
export function parseBackup(text: string): { workouts: Workout[]; sessions: Session[] } | string {
  let raw: any;
  try {
    raw = JSON.parse(text);
  } catch {
    return 'O arquivo não é um backup do duogym.';
  }
  if (raw?.app !== 'duogym') return 'O arquivo não é um backup do duogym.';
  if (raw.version !== 1) return 'Este backup é de uma versão mais nova do app. Atualize o app e tente de novo.';
  if (!isArr(raw.workouts, isWorkout) || !isArr(raw.sessions, isSession)) return 'O backup está incompleto ou foi alterado.';
  return { workouts: raw.workouts, sessions: raw.sessions };
}

/** Adds what the backup has and this phone doesn't (matched by id). Nothing here is overwritten, and importing twice changes nothing. */
export function mergeBackup(cur: { workouts: Workout[]; sessions: Session[] }, add: { workouts: Workout[]; sessions: Session[] }) {
  const wIds = new Set(cur.workouts.map((w) => w.id));
  const sIds = new Set(cur.sessions.map((s) => s.id));
  const workouts = add.workouts.filter((w) => !wIds.has(w.id));
  const sessions = add.sessions.filter((s) => !sIds.has(s.id));
  return {
    workouts: [...cur.workouts, ...workouts],
    sessions: [...cur.sessions, ...sessions].sort((a, b) => a.end - b.end), // history reads rely on oldest-first
    added: { workouts: workouts.length, sessions: sessions.length },
  };
}
