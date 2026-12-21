import { router } from 'expo-router';
import { View } from 'react-native';

import { Brasa, Button, Card, DayDot, ListRow, Row, Screen, T } from '@/components/ui';
import { DAY_LETTER, DAY_NAME, WEEK_ORDER, capitalize, dayKey, dayKinds, newActive, nextWorkout, plural, streak, weekStates, type Workout } from '@/lib/logic';
import { useStore } from '@/lib/store';

const daysLabel = (w: Workout) =>
  WEEK_ORDER.filter((d) => w.days.includes(d))
    .map((d) => capitalize(DAY_NAME[d]))
    .join(', ') || 'Sem dia fixo';
const minutes = (w: Workout) => 5 * Math.round(w.exercises.reduce((m, e) => m + e.sets * 2.5, 5) / 5);

export default function HomeScreen() {
  const { data, update } = useStore();
  const { workouts, sessions, active } = data;
  const kinds = dayKinds(workouts, data.settings.week);

  if (!workouts.length) {
    return (
      <Screen>
        <Brasa rest bob />
        <View style={{ marginTop: 'auto', gap: 10 }}>
          <T v="screen" accessibilityRole="header">
            Nenhum treino ainda
          </T>
          <T v="muted">Crie o seu primeiro treino. Ele fica salvo no celular e você escolhe os dias.</T>
          <Button title="Criar primeiro treino" onPress={() => router.push('/treino')} style={{ marginTop: 8 }} />
        </View>
      </Screen>
    );
  }

  const now = new Date();
  const count = streak(kinds, sessions);
  const doneToday = sessions.some((s) => dayKey(s.end) === dayKey(now));
  const next = nextWorkout(workouts, (now.getDay() + (doneToday ? 1 : 0)) % 7);
  const activeWorkout = active && workouts.find((w) => w.id === active.workoutId);

  const week = weekStates(kinds, sessions, now.getTime());
  const weekLabel = week.map(({ day, state }) => `${DAY_NAME[day]} ${{ done: 'feito', rest: 'descanso', free: 'livre', plan: 'planejado', idle: 'sem treino' }[state]}`).join(', ');

  const start = (w: Workout) => {
    update((d) => ({ ...d, active: newActive(w) }));
    router.push('/sessao');
  };

  const ahead = next.inDays < 0 ? -1 : next.inDays + (doneToday ? 1 : 0); // next was searched from tomorrow when today is done
  const when = ahead === 0 ? `Hoje, ${DAY_NAME[next.day]}` : ahead === 1 ? `Amanhã, ${DAY_NAME[next.day]}` : ahead > 1 ? `Próximo: ${DAY_NAME[next.day]}` : 'Sem dia fixo';

  return (
    <Screen>
      <Row>
        <Brasa rest={count === 0} bob />
        <View accessible accessibilityLabel={`Sequência: ${plural(count, 'dia seguido', 'dias seguidos')}`} style={{ alignItems: 'flex-end' }}>
          <T v="big">{count}</T>
          <T v="muted">{count === 1 ? 'dia seguido' : 'dias seguidos'}</T>
        </View>
      </Row>

      <Row accessible accessibilityRole="image" accessibilityLabel={`Semana: ${weekLabel}`}>
        {week.map(({ day, state }) => (
          <DayDot key={day} letter={DAY_LETTER[day]} state={state === 'done' ? 'done' : state === 'rest' ? 'rest' : state === 'plan' && day === now.getDay() ? 'on' : 'off'} />
        ))}
      </Row>
      <T v="muted">Dia de descanso não quebra a sequência.</T>

      {activeWorkout ? (
        <>
          <Card tone="gold">
            <T v="cap">
              Em andamento
            </T>
            <T v="h" style={{ marginTop: 4 }}>
              {activeWorkout.name}
            </T>
            <T v="muted">
              {active.exercises.filter((e) => e.sets.length).length} de {plural(active.exercises.length, 'exercício feito', 'exercícios feitos')}
            </T>
          </Card>
          <Button title="Continuar treino" onPress={() => router.push('/sessao')} />
        </>
      ) : (
        <>
          {doneToday && (
            <T v="strong" color="brand">
              Treino de hoje feito. Sequência de {plural(count, 'dia', 'dias')}.
            </T>
          )}
          <Card tone="hero">
            <T v="cap">
              {when}
            </T>
            <T v="h" style={{ marginTop: 4 }}>
              {next.w.name}
            </T>
            <T v="muted">
              {plural(next.w.exercises.length, 'exercício', 'exercícios')}, cerca de {minutes(next.w)} min
            </T>
          </Card>
          <Button title="Treinar agora" onPress={() => start(next.w)} />
        </>
      )}

      <View>
        {workouts.map((w, i) => (
          <ListRow key={w.id} last={i === workouts.length - 1} onPress={() => router.push({ pathname: '/treino', params: { id: w.id } })} label={`Editar ${w.name}`}>
            <View style={{ flex: 1 }}>
              <T v="strong">{w.name}</T>
              <T v="muted">
                {daysLabel(w)}, {plural(w.exercises.length, 'exercício', 'exercícios')}
              </T>
            </View>
            <T v="muted">›</T>
          </ListRow>
        ))}
      </View>
      <Button kind="alt" title="Criar treino" onPress={() => router.push('/treino')} style={{ marginTop: 'auto' }} />
    </Screen>
  );
}
