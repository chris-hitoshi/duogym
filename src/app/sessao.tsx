import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Chip, Confirm, ErrorBox, Field, Row, Screen, T } from '@/components/ui';
import { Fonts, LINE } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { bestEver, clock, fmtKg, lastSets, plural, suggest, uid, type ExerciseLog, type Session, type Workout } from '@/lib/logic';
import { useStore } from '@/lib/store';

const REST_MS = 90_000;
const RIR = [
  { v: 0, label: '0', a11y: '0 reps sobrando' },
  { v: 1, label: '1', a11y: '1 rep sobrando' },
  { v: 2, label: '2', a11y: '2 reps sobrando' },
  { v: 3, label: '3+', a11y: '3 ou mais reps sobrando' },
];
const num = (s: string) => Number(s.replace(',', '.'));
// Steppers start from the typed value, or 0 when the box is empty or not a number.
const stepped = (s: string, by: number, min: number) => String(Math.max(min, Math.round(((Number.isFinite(num(s)) ? num(s) : 0) + by) * 10) / 10)).replace('.', ',');
const toSession = (w: Workout, start: number, exercises: ExerciseLog[]): Session => ({
  id: uid(),
  workoutId: w.id,
  workoutName: w.name,
  start,
  end: Date.now(),
  exercises,
});

export default function SessionScreen() {
  const C = useTheme();
  const { data, update, retrySave } = useStore();
  const { active, sessions, settings } = data;
  const workout = data.workouts.find((w) => w.id === active?.workoutId);
  const log = active?.exercises[active.index];
  const plan = workout?.exercises.find((e) => e.id === log?.exerciseId);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const last = plan && lastSets(sessions, plan.id);
  const hint = plan && suggest(last, plan.repsMax);
  const [kg, setKg] = useState('');
  const [reps, setReps] = useState('');
  const [rir, setRir] = useState(1);
  const [toast, setToast] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  // kind stays while the dialog fades out, so its text doesn't change mid-animation.
  const [asking, setAsking] = useState<{ kind: 'cancel' | 'discard' | 'finish'; open: boolean }>({ kind: 'cancel', open: false });

  // Prefill when the exercise changes: this session's last set, else the suggestion; reps at the bottom of the range.
  const [filledFor, setFilledFor] = useState<string>();
  if (plan && filledFor !== plan.id) {
    const prev = log?.sets.at(-1);
    setFilledFor(plan.id);
    setKg(prev ? fmtKg(prev.kg) : hint ? fmtKg(hint.kg) : '');
    setReps(String(prev?.reps ?? plan.repsMin));
  }

  // Rest finished: one buzz, once.
  const buzzed = useRef<number | null>(null);
  const restLeft = active?.restEnd ? active.restEnd - now : null;
  useEffect(() => {
    if (restLeft !== null && restLeft <= 0 && buzzed.current !== active?.restEnd && settings.restAlert) {
      buzzed.current = active?.restEnd ?? null;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [restLeft, active?.restEnd, settings.restAlert]);

  if (!active || !workout || !plan || !log) return <Redirect href="/" />;

  const isLast = active.index === active.exercises.length - 1;
  const doneSets = log.sets.length;
  const exerciseDone = doneSets >= plan.sets;
  const kgN = num(kg);
  const repsN = Number(reps);
  const valid = kg !== '' && Number.isFinite(kgN) && kgN >= 0 && kgN <= 1000 && Number.isInteger(repsN) && repsN >= 1 && repsN <= 100;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const saveSet = () => {
    const best = Math.max(bestEver(sessions, plan.id), ...log.sets.map((s) => s.kg));
    const finishing = isLast && doneSets + 1 >= plan.sets;
    const ok = update((d) => ({
      ...d,
      active: d.active && {
        ...d.active,
        restEnd: finishing ? null : Date.now() + REST_MS,
        exercises: d.active.exercises.map((e, i) => (i === d.active!.index ? { ...e, sets: [...e.sets, { kg: kgN, reps: repsN, rir }] } : e)),
      },
    }));
    setSaveFailed(!ok);
    if (best > 0 && kgN > best) {
      showToast(`Novo recorde: ${fmtKg(kgN)} kg`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const goTo = (index: number) => update((d) => ({ ...d, active: d.active && { ...d.active, index } }));

  const hasSets = active.exercises.some((e) => e.sets.length);
  const askFinish = () => setAsking({ kind: hasSets ? 'finish' : 'discard', open: true });
  const finish = () => {
    setAsking({ ...asking, open: false });
    const exercises = active.exercises.filter((e) => e.sets.length);
    const session = toSession(workout, active.start, exercises);
    const ok = update((d) => ({ ...d, sessions: [...d.sessions, session], active: null }));
    if (ok) router.replace({ pathname: '/resumo', params: { id: session.id } });
    else setSaveFailed(true);
  };

  const setsLeft = workout.exercises.reduce((n, e) => n + Math.max(0, e.sets - (active.exercises.find((x) => x.exerciseId === e.id)?.sets.length ?? 0)), 0);
  const ask = {
    cancel: { title: 'Cancelar treino?', confirm: 'Cancelar treino', body: hasSets ? 'As séries deste treino não serão salvas.' : 'Nenhuma série foi salva.' },
    discard: { title: 'Descartar treino?', confirm: 'Descartar', body: 'Nenhuma série foi salva.' },
    finish: {
      title: 'Finalizar treino?',
      confirm: 'Finalizar',
      body: setsLeft ? `Ainda ${setsLeft === 1 ? 'falta' : 'faltam'} ${plural(setsLeft, 'série', 'séries')} do plano.` : 'Você fez todas as séries do plano.',
    },
  }[asking.kind];
  const ready = restLeft !== null && restLeft <= 0;
  const target = plan.repsMin === plan.repsMax ? `${plan.repsMin}` : `${plan.repsMin} a ${plan.repsMax}`;
  const lastBest = last?.reduce((a, b) => (b.kg > a.kg ? b : a));

  return (
    <View style={{ flex: 1 }}>
      <Screen style={{ gap: 12 }}>
        <Row>
          <Button kind="text" title="Cancelar treino" onPress={() => setAsking({ kind: 'cancel', open: true })} />
          <T v="muted" accessibilityLabel={`Tempo de treino ${clock(now - active.start)}`}>
            {clock(now - active.start)}
          </T>
        </Row>
        <T v="muted">
          {workout.name}, exercício {active.index + 1} de {active.exercises.length}
        </T>

        {restLeft !== null && (
          <View accessibilityLiveRegion="polite">
            <Row>
              <T v="cap">{ready ? 'Pronto' : 'Descanso'}</T>
              <T v="h">{clock(restLeft)}</T>
            </Row>
            <View style={{ height: 16, marginTop: 8, borderRadius: 999, backgroundColor: C.paper, borderWidth: LINE, borderColor: C.edge, overflow: 'hidden' }}>
              <View
                style={{
                  height: '100%',
                  width: `${ready ? 100 : (100 * restLeft) / REST_MS}%`,
                  backgroundColor: ready ? C.gold : C.brand,
                  borderRightWidth: ready ? 0 : LINE,
                  borderColor: C.edge,
                }}
              />
            </View>
          </View>
        )}

        <View>
          <T v="screen" accessibilityRole="header">
            {plan.name}
          </T>
          <T v="muted">{exerciseDone ? 'Exercício concluído' : `Série ${doneSets + 1} de ${plan.sets}, meta de ${target} repetições`}</T>
        </View>

        {saveFailed && <ErrorBox title="Não foi possível salvar a série." body="Seus dados continuam na tela. Tente de novo." />}

        {saveFailed ? (
          <>
            <Button title="Tentar de novo" onPress={() => setSaveFailed(!retrySave())} />
            <Button kind="alt" title="Salvar depois" onPress={() => setSaveFailed(false)} />
          </>
        ) : exerciseDone ? (
          isLast ? (
            <Button title="Finalizar treino" onPress={askFinish} />
          ) : (
            <Button title="Próximo exercício" onPress={() => goTo(active.index + 1)} />
          )
        ) : (
          <>
            <Row style={{ alignItems: 'flex-start' }}>
              <Field label="Peso (kg)" keyboardType="decimal-pad" value={kg} onChangeText={setKg} onStep={(dir) => setKg(stepped(kg, dir * 2.5, 0))} />
              <Field label="Repetições" keyboardType="number-pad" value={reps} onChangeText={setReps} onStep={(dir) => setReps(stepped(reps, dir, 1))} />
            </Row>
            <Row style={{ justifyContent: 'flex-start', gap: 6 }}>
              <T v="cap" style={{ marginRight: 4 }}>
                Reps sobrando
              </T>
              {RIR.map((r) => (
                <Chip key={r.v} label={r.label} accessibilityLabel={r.a11y} selected={rir === r.v} onPress={() => setRir(r.v)} />
              ))}
            </Row>
            {hint ? (
              <Card style={{ paddingVertical: 10, paddingHorizontal: 12 }}>
                <Row>
                  <T v="strong">Próxima série: {fmtKg(hint.kg)} kg</T>
                  <T v="cap">sugestão</T>
                </Row>
                <T v="muted">
                  {hint.up
                    ? `Você fechou ${plan.repsMax} reps em todas as séries com reps sobrando. Vai subir 2,5 kg.`
                    : `Mantenha a carga até fechar ${plan.repsMax} reps em todas as séries com pelo menos 1 sobrando.`}
                </T>
              </Card>
            ) : (
              lastBest && <T v="muted">Última vez: {fmtKg(lastBest.kg)} kg × {lastBest.reps}</T>
            )}
            <Button title="Salvar série" disabled={!valid} onPress={saveSet} />
          </>
        )}

        <View style={{ gap: 8 }}>
          {Array.from({ length: Math.max(plan.sets, doneSets) }, (_, i) => {
            const s = log.sets[i];
            const cur = !s && i === doneSets;
            return (
              <Row
                key={i}
                style={{
                  justifyContent: 'flex-start',
                  gap: 12,
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  borderRadius: 16,
                  backgroundColor: C.paper,
                  borderWidth: LINE,
                  borderColor: C.edge,
                  opacity: s || cur ? 1 : 0.6,
                }}>
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: LINE,
                    borderColor: C.edge,
                    backgroundColor: s ? C.brand : cur ? C.gold : C.brandSoft,
                  }}>
                  <T color={s ? 'onBrand' : cur ? 'onGold' : 'navy'} style={{ fontFamily: Fonts.display, fontSize: 14, lineHeight: 18 }}>
                    {s ? '✓' : i + 1}
                  </T>
                </View>
                <T v="item" style={{ flex: 1 }}>
                  {s ? `${fmtKg(s.kg)} kg × ${s.reps}` : cur ? 'Agora' : 'Depois'}
                </T>
              </Row>
            );
          })}
        </View>

        <Row style={{ marginTop: 'auto' }}>
          {active.index > 0 && <Button kind="alt" size="sm" title="Anterior" onPress={() => goTo(active.index - 1)} style={{ flex: 1 }} />}
          {!exerciseDone && !isLast && <Button kind="alt" size="sm" title="Pular" onPress={() => goTo(active.index + 1)} style={{ flex: 1 }} />}
          {!(exerciseDone && isLast) && <Button kind="alt" size="sm" title="Finalizar" onPress={askFinish} style={{ flex: 1 }} />}
        </Row>
      </Screen>

      <Confirm
        visible={asking.open}
        {...ask}
        kind={asking.kind === 'finish' ? 'primary' : 'danger'}
        cancel="Continuar"
        onCancel={() => setAsking({ ...asking, open: false })}
        onConfirm={asking.kind === 'finish' ? finish : () => update((d) => ({ ...d, active: null }))}
      />

      {toast && (
        <Card tone="navy" accessibilityLiveRegion="assertive" style={{ position: 'absolute', top: 56, left: 18, right: 18, borderRadius: 18, padding: 12 }}>
          <T style={{ fontFamily: Fonts.display, fontSize: 16, textAlign: 'center' }}>{toast}</T>
        </Card>
      )}
    </View>
  );
}
