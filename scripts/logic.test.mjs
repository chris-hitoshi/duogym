// Run: node scripts/logic.test.mjs  (Node 23+ strips the TypeScript types on import)
import assert from 'node:assert/strict';
import { bestStreak, clock, dayKinds, dayLabel, fmtDuration, listDays, monthLabel, sessionRecords, recordCount, streak, suggest, weeklyVolume, widgetProps } from '../src/lib/logic.ts';

const at = (y, m, d, h = 18) => new Date(y, m, d, h).getTime();
const session = (t) => ({ id: String(t), workoutId: 'a', workoutName: 'A', start: t, end: t, exercises: [] });
const monToFri = dayKinds([{ id: 'a', name: 'A', days: [1, 2, 3, 4, 5], exercises: [] }]);

// Mon 14 → Fri 18 Dec 2026 done, Sat 19 is rest, today Sun 20 not planned: 5 days, rest doesn't break it.
const week = [14, 15, 16, 17, 18].map((d) => session(at(2026, 11, d)));
assert.equal(streak(monToFri, week, at(2026, 11, 20, 10)), 5);
// Today (Mon 21) planned but not done yet: still 5.
assert.equal(streak(monToFri, week, at(2026, 11, 21, 10)), 5);
// Missed Mon 21, now Tue 22: broken.
assert.equal(streak(monToFri, week, at(2026, 11, 22, 10)), 0);
assert.equal(streak(monToFri, [], at(2026, 11, 22)), 0);

assert.deepEqual(suggest([{ kg: 60, reps: 10, rir: 1 }, { kg: 60, reps: 10, rir: 2 }], 10), { kg: 62.5, up: true });
assert.deepEqual(suggest([{ kg: 60, reps: 10, rir: 0 }], 10), { kg: 60, up: false });
assert.equal(suggest(undefined, 10), null);

assert.equal(listDays([0, 2, 4]), 'Terça, quinta e domingo');
assert.equal(recordCount([{ kg: 50 }, { kg: 55 }, { kg: 55 }, { kg: 60 }]), 2);

const vol = weeklyVolume([{ ...session(at(2026, 11, 18)), exercises: [{ exerciseId: 'x', name: 'x', sets: [{ kg: 10, reps: 10, rir: 0 }] }] }], at(2026, 11, 20));
assert.deepEqual(vol, [0, 0, 0, 0, 0, 100]);

// Widget: Monday 21 planned and not done → starts it; Sunday 20 (rest) → points to Monday.
const plan = [{ id: 'a', name: 'Treino A', days: [1, 2, 3, 4, 5], exercises: [{ id: 'x', name: 'x', sets: 3, repsMin: 8, repsMax: 10 }] }];
const mon = widgetProps(plan, week, [], false, at(2026, 11, 21, 10));
assert.equal(mon.startable, true);
assert.equal(mon.url, 'duogym://iniciar?id=a');
assert.equal(mon.title, 'Hoje: Treino A');
assert.equal(mon.streak, 5);
assert.deepEqual(mon.week.map((d) => d.state), ['plan', 'plan', 'plan', 'plan', 'plan', 'rest', 'rest']);
const sun = widgetProps(plan, week, [], false, at(2026, 11, 20, 10));
assert.equal(sun.startable, false);
assert.equal(sun.sub, 'Próximo: segunda, Treino A');
assert.equal(sun.week[4].state, 'done');
assert.equal(widgetProps([], [], [], false, at(2026, 11, 20)).url, 'duogym://treino');
// Week plan: Monday marked rest → no workout today, and missing it doesn't break the streak; free shows as free.
const restMon = [null, 'rest', null, null, null, null, 'free'];
assert.equal(widgetProps(plan, week, restMon, false, at(2026, 11, 21, 10)).title, 'Hoje é descanso');
assert.equal(streak(dayKinds(plan, restMon), week, at(2026, 11, 22, 10)), 5);
assert.equal(widgetProps(plan, week, restMon, false, at(2026, 11, 21, 10)).week[5].state, 'free');
assert.deepEqual(dayKinds(plan, restMon), ['rest', 'rest', 'train', 'train', 'train', 'train', 'free']);

assert.equal(clock(90_000), '01:30');
assert.equal(clock(3_600_000 + 2 * 60_000 + 9_000), '1:02:09');
assert.equal(fmtDuration(45 * 60_000), '45 min');
assert.equal(fmtDuration(60 * 60_000), '1 h');
assert.equal(fmtDuration(65 * 60_000), '1 h 5 min');
// Best streak: 5 days, broken on Mon 21, then Tue 22 alone → best stays 5.
assert.equal(bestStreak(monToFri, [...week, session(at(2026, 11, 22))], at(2026, 11, 22, 20)), 5);
assert.equal(bestStreak(monToFri, [], at(2026, 11, 22)), 0);

const now = at(2026, 11, 21, 10); // Monday
assert.equal(dayLabel(at(2026, 11, 21, 8), now), 'Hoje');
assert.equal(dayLabel(at(2026, 11, 20), now), 'Ontem');
assert.equal(dayLabel(at(2026, 11, 19), now), 'Sábado');
assert.equal(dayLabel(at(2026, 10, 27), now), '27 de nov');
assert.equal(monthLabel(at(2026, 10, 27), now), 'Novembro');
assert.equal(monthLabel(at(2025, 11, 2), now), 'Dezembro de 2025');

const lift = (t, kg) => ({ ...session(t), exercises: [{ exerciseId: 'x', name: 'Supino', sets: [{ kg, reps: 8, rir: 1 }] }] });
const hist = [lift(at(2026, 11, 14), 60), lift(at(2026, 11, 16), 62.5), lift(at(2026, 11, 18), 62.5)];
assert.deepEqual(sessionRecords(hist, hist[0]), []); // first time
assert.deepEqual(sessionRecords(hist, hist[1]), [{ name: 'Supino', kg: 62.5 }]);
assert.deepEqual(sessionRecords(hist, hist[2]), []); // tie
{
  // One per name, the session's workout first, history-only exercises last.
  const { knownExercises } = await import('../src/lib/logic.ts');
  const ex = (id, name) => ({ id, name, sets: 3, repsMin: 8, repsMax: 10 });
  const plans = [{ id: 'a', name: 'A', days: [], exercises: [ex('1', 'Supino')] }, { id: 'b', name: 'B', days: [], exercises: [ex('2', 'supino '), ex('3', 'Remada')] }];
  const old = { ...session(1), exercises: [{ exerciseId: '9', name: 'Rosca', sets: [{ kg: 10, reps: 8, rir: 1 }] }] };
  assert.deepEqual(knownExercises(plans, [old], 'b').map((e) => e.id), ['2', '3', '9']);
}
console.log('logic ok');

// Backup round trip: export → parse → merge adds only what's missing, twice changes nothing.
{
  const { makeBackup, parseBackup, mergeBackup, backupName } = await import('../src/lib/logic.ts');
  const w = { id: 'w1', name: 'A', days: [1], exercises: [{ id: 'e', name: 'Supino', sets: 3, repsMin: 8, repsMax: 10 }] };
  const s1 = { id: 's1', workoutId: 'w1', workoutName: 'A', start: 1, end: 10, exercises: [{ exerciseId: 'e', name: 'Supino', sets: [{ kg: 60, reps: 8, rir: 1 }] }] };
  const s2 = { ...s1, id: 's2', start: 2, end: 5 };
  const file = JSON.stringify(makeBackup([w], [s1, s2], at(2026, 11, 21)));
  const back = parseBackup(file);
  assert.deepEqual(back, { workouts: [w], sessions: [s1, s2] });
  const merged = mergeBackup({ workouts: [w], sessions: [s1] }, back);
  assert.deepEqual(merged.added, { workouts: 0, sessions: 1 });
  assert.deepEqual(merged.sessions.map((s) => s.id), ['s2', 's1']);
  assert.deepEqual(mergeBackup(merged, back).added, { workouts: 0, sessions: 0 });
  assert.equal(parseBackup('{oops'), 'O arquivo não é um backup do duogym.');
  assert.equal(parseBackup('{"app":"outro"}'), 'O arquivo não é um backup do duogym.');
  assert.match(parseBackup('{"app":"duogym","version":2}'), /versão mais nova/);
  assert.match(parseBackup(JSON.stringify({ ...JSON.parse(file), sessions: [{ ...s1, end: 'x' }] })), /incompleto/);
  assert.equal(backupName(at(2026, 0, 5)), 'duogym-2026-01-05.json');
}
console.log('backup ok');
