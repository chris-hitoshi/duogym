import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Confirm, DayDot, ErrorBox, Field, ListRow, Press, Row, Screen, T, TextField } from '@/components/ui';
import { DAY_LETTER, DAY_NAME, WEEK_ORDER, capitalize, listDays, uid, type Exercise } from '@/lib/logic';
import { useStore } from '@/lib/store';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
const int = (s: string) => (/^\d+$/.test(s) ? Number(s) : NaN);
const reps = (e: Exercise) => `${e.sets} × ${e.repsMin === e.repsMax ? e.repsMin : `${e.repsMin} a ${e.repsMax}`}`;

export default function WorkoutForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, update } = useStore();
  const existing = data.workouts.find((w) => w.id === id);

  const [name, setName] = useState(existing?.name ?? '');
  const [days, setDays] = useState<number[]>(existing?.days ?? []);
  const [exercises, setExercises] = useState<Exercise[]>(existing?.exercises ?? []);
  const [draft, setDraft] = useState<{ name: string; sets: string; min: string; max: string } | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggleDay = (d: number) => setDays((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d]));
  const move = (i: number, by: number) =>
    setExercises((xs) => {
      const next = [...xs];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });

  const d = draft && { name: draft.name.trim(), sets: int(draft.sets), min: int(draft.min), max: int(draft.max || draft.min) };
  const draftOk = !!d && !!d.name && d.sets >= 1 && d.sets <= 20 && d.min >= 1 && d.max >= d.min && d.max <= 100;
  const addDraft = () => {
    if (!d || !draftOk) return;
    setExercises((xs) => [...xs, { id: uid(), name: d.name, sets: d.sets, repsMin: d.min, repsMax: d.max }]);
    setDraft(null);
  };

  // An exercise typed in the open draft counts: saving keeps it instead of silently dropping it.
  const all = d && draftOk ? [...exercises, { id: uid(), name: d.name, sets: d.sets, repsMin: d.min, repsMax: d.max }] : exercises;
  const missing = !name.trim() ? 'Dê um nome ao treino.' : !all.length ? (draft ? 'Complete o exercício: nome, séries e repetições.' : 'Adicione pelo menos um exercício.') : null;
  const save = () => {
    const workout = { id: existing?.id ?? uid(), name: name.trim(), days, exercises: all };
    const ok = update((s) => ({
      ...s,
      workouts: existing ? s.workouts.map((w) => (w.id === existing.id ? workout : w)) : [...s.workouts, workout],
    }));
    if (ok) close();
    else setSaveFailed(true);
  };

  const remove = () => {
    update((s) => ({ ...s, workouts: s.workouts.filter((w) => w.id !== existing?.id) }));
    close();
  };

  return (
    <Screen>
      <Row>
        <T v="screen" accessibilityRole="header">
          {existing ? 'Editar treino' : 'Novo treino'}
        </T>
        <Press accessibilityRole="button" onPress={() => close()} face={{ minHeight: 44, justifyContent: 'center' }}>
          <T v="strong" color="navy2">
            Cancelar
          </T>
        </Press>
      </Row>

      <TextField label="Nome" value={name} onChangeText={setName} placeholder="Ex.: Treino A: peito e tríceps" />

      <View style={{ gap: 8 }}>
        <T v="cap">Dias de treino</T>
        <Row>
          {WEEK_ORDER.map((day) => (
            <DayDot key={day} letter={DAY_LETTER[day]} label={capitalize(DAY_NAME[day])} state={days.includes(day) ? 'on' : 'off'} onPress={() => toggleDay(day)} />
          ))}
        </Row>
        <T v="muted">{days.length ? `${listDays(days)}.` : 'Nenhum dia escolhido. Os outros dias contam como descanso.'}</T>
      </View>

      {exercises.length > 0 && (
        <Card style={{ paddingVertical: 4 }}>
          {exercises.map((e, i) => (
            <ListRow key={e.id} last={i === exercises.length - 1}>
              <View style={{ flex: 1 }}>
                <T v="strong">{e.name}</T>
                <T v="muted">{reps(e)}</T>
              </View>
              <IconButton label={`Subir ${e.name}`} glyph="↑" disabled={i === 0} onPress={() => move(i, -1)} />
              <IconButton label={`Descer ${e.name}`} glyph="↓" disabled={i === exercises.length - 1} onPress={() => move(i, 1)} />
              <IconButton label={`Remover ${e.name}`} glyph="✕" onPress={() => setExercises((xs) => xs.filter((x) => x.id !== e.id))} />
            </ListRow>
          ))}
        </Card>
      )}

      {draft ? (
        <Card style={{ gap: 12 }}>
          <TextField label="Exercício" autoFocus value={draft.name} onChangeText={(v) => setDraft({ ...draft, name: v })} placeholder="Ex.: Remada curvada" />
          <Row style={{ alignItems: 'flex-start' }}>
            <Field label="Séries" keyboardType="number-pad" value={draft.sets} onChangeText={(v) => setDraft({ ...draft, sets: v })} style={{ fontSize: 22 }} />
            <Field label="Reps mín." keyboardType="number-pad" value={draft.min} onChangeText={(v) => setDraft({ ...draft, min: v })} style={{ fontSize: 22 }} />
            <Field label="Reps máx." keyboardType="number-pad" value={draft.max} placeholder={draft.min} onChangeText={(v) => setDraft({ ...draft, max: v })} style={{ fontSize: 22 }} />
          </Row>
          <Row>
            <Button kind="alt" size="sm" title="Cancelar" onPress={() => setDraft(null)} style={{ flex: 1 }} />
            <Button size="sm" title="Adicionar" disabled={!draftOk} onPress={addDraft} style={{ flex: 1 }} />
          </Row>
        </Card>
      ) : (
        <Button kind="alt" title="Adicionar exercício" onPress={() => setDraft({ name: '', sets: '3', min: '8', max: '12' })} />
      )}

      {saveFailed && <ErrorBox title="Não foi possível salvar o treino." body="Seus dados continuam na tela. Tente de novo." />}
      <View style={{ marginTop: 'auto', gap: 10 }}>
        {missing && <T v="muted">{missing}</T>}
        <Button title={saveFailed ? 'Tentar de novo' : 'Salvar treino'} disabled={!!missing} onPress={save} />
        {existing && <Button kind="text" title="Excluir treino" onPress={() => setConfirmDelete(true)} style={{ alignSelf: 'center' }} />}
      </View>

      <Confirm
        visible={confirmDelete}
        title="Excluir treino?"
        body={`"${existing?.name}" sai da sua rotina. O histórico dos treinos feitos continua.`}
        confirm="Excluir"
        cancel="Cancelar"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </Screen>
  );
}

function IconButton({ label, glyph, onPress, disabled }: { label: string; glyph: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ opacity: disabled ? 0.3 : 1 }}
      face={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <T v="strong" color="navy2" style={{ fontSize: 18 }}>
        {glyph}
      </T>
    </Press>
  );
}
