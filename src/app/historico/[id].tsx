import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Badge, Button, Card, Chip, ErrorBox, ListRow, Row, Screen, T } from '@/components/ui';
import { Fonts, LINE } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { dayKinds, dayLabel, fmtDuration, fmtKg, plural, sessionRecords, sessionVolume, streak, type Session } from '@/lib/logic';
import { useStore } from '@/lib/store';

type Draft = { kg: string; reps: string }[][];
const back = () => (router.canGoBack() ? router.back() : router.replace('/historico'));
const kgOk = (s: string) => /^\d+([.,]\d+)?$/.test(s) && Number(s.replace(',', '.')) <= 1000;
const repsOk = (s: string) => /^\d+$/.test(s) && Number(s) >= 1 && Number(s) <= 100;

export default function SessionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, update } = useStore();
  const stored = data.sessions.find((s) => s.id === id);

  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState<Session | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  // After a delete, leave on our own unless the user taps Desfazer first.
  useEffect(() => {
    if (!deleted) return;
    const t = setTimeout(back, 5000);
    return () => clearTimeout(t);
  }, [deleted]);

  const session = stored ?? deleted;
  if (!session) return <Redirect href="/historico" />;

  const others = data.sessions.filter((s) => s.id !== session.id);
  const records = sessionRecords(data.sessions, session);
  const countNow = streak(dayKinds(data.workouts, data.settings.week), data.sessions);
  const countAfter = streak(dayKinds(data.workouts, data.settings.week), others);

  const startEdit = () => setDraft(session.exercises.map((e) => e.sets.map((s) => ({ kg: fmtKg(s.kg), reps: String(s.reps) }))));
  const valid = !!draft && draft.every((sets) => sets.every((s) => kgOk(s.kg) && repsOk(s.reps)));
  const saveEdit = () => {
    if (!draft || !valid) return;
    const edited: Session = {
      ...session,
      exercises: session.exercises.map((e, i) => ({
        ...e,
        sets: e.sets.map((s, j) => ({ ...s, kg: Number(draft[i][j].kg.replace(',', '.')), reps: Number(draft[i][j].reps) })),
      })),
    };
    const ok = update((d) => ({ ...d, sessions: d.sessions.map((s) => (s.id === session.id ? edited : s)) }));
    setSaveFailed(!ok);
    if (ok) setDraft(null);
  };
  const edit = (i: number, j: number, key: 'kg' | 'reps', v: string) =>
    setDraft((d) => d && d.map((sets, a) => (a !== i ? sets : sets.map((s, b) => (b === j ? { ...s, [key]: v } : s)))));

  const remove = () => {
    if (update((d) => ({ ...d, sessions: d.sessions.filter((s) => s.id !== session.id) }))) {
      setConfirming(false);
      setDeleted(session);
    } else setSaveFailed(true);
  };
  const undo = () => {
    if (update((d) => ({ ...d, sessions: [...d.sessions, session].sort((a, b) => a.end - b.end) }))) setDeleted(null);
    else setSaveFailed(true);
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Row>
          <T v="muted">
            {dayLabel(session.end)} · {fmtDuration(session.end - session.start)}
          </T>
          {!deleted && (draft ? <Chip label="Pronto" selected onPress={saveEdit} /> : <Chip label="Editar" selected={false} onPress={startEdit} />)}
        </Row>
        <T v="h" accessibilityRole="header">
          {session.workoutName}
        </T>

        {saveFailed && <ErrorBox title="Não foi possível salvar." body="Nada foi perdido. Tente de novo." />}

        {!deleted && (
          <>
            <Card style={{ paddingVertical: 4 }}>
              {session.exercises.map((e, i) => (
                <View key={e.exerciseId}>
                  <ListRow>
                    <T v="strong">{e.name}</T>
                    <T v="muted">{plural(e.sets.length, 'série', 'séries')}</T>
                  </ListRow>
                  {e.sets.map((s, j) => (
                    <ListRow key={j} last={i === session.exercises.length - 1 && j === e.sets.length - 1}>
                      {draft ? (
                        <Row style={{ gap: 6 }}>
                          <SmallInput label={`Peso da série ${j + 1} de ${e.name}, em kg`} value={draft[i][j].kg} ok={kgOk(draft[i][j].kg)} onChange={(v) => edit(i, j, 'kg', v)} decimal />
                          <T v="muted">kg ×</T>
                          <SmallInput label={`Repetições da série ${j + 1} de ${e.name}`} value={draft[i][j].reps} ok={repsOk(draft[i][j].reps)} onChange={(v) => edit(i, j, 'reps', v)} />
                        </Row>
                      ) : (
                        <T>
                          {fmtKg(s.kg)} kg × {s.reps} · {s.rir >= 3 ? '3+' : s.rir} sobrando
                        </T>
                      )}
                      <T v="muted">Série {j + 1}</T>
                    </ListRow>
                  ))}
                </View>
              ))}
            </Card>

            <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 }}>
              <T v="strong">Volume total</T>
              <T v="strong" color="brand">
                {Math.round(sessionVolume(session)).toLocaleString('pt-BR')} kg
              </T>
            </Card>
            {records.length > 0 && (
              <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 }}>
                <T v="strong">{records.length > 1 ? 'Recordes batidos' : 'Recorde batido'}</T>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  {records.map((r) => (
                    <Badge key={r.name}>
                      {r.name} {fmtKg(r.kg)} kg
                    </Badge>
                  ))}
                </View>
              </Card>
            )}

            {draft ? (
              <T v="muted">{valid ? 'Ao salvar, sequência, volume e recordes são recalculados.' : 'Confira os campos marcados: peso até 1000 kg e de 1 a 100 repetições.'}</T>
            ) : confirming ? (
              <Card style={{ marginTop: 'auto', gap: 4 }}>
                <T v="strong" accessibilityRole="header">
                  Excluir este treino?
                </T>
                <T v="muted">
                  {countAfter < countNow ? `A sequência vai diminuir de ${countNow} para ${plural(countAfter, 'dia', 'dias')}.` : 'A sequência não muda.'}
                </T>
                <Row style={{ marginTop: 10 }}>
                  <Button kind="alt" size="sm" title="Cancelar" onPress={() => setConfirming(false)} style={{ flex: 1 }} />
                  <Button kind="danger" size="sm" title="Excluir" onPress={remove} style={{ flex: 1 }} />
                </Row>
              </Card>
            ) : (
              <Button kind="danger" title="Excluir treino" onPress={() => setConfirming(true)} style={{ marginTop: 'auto' }} />
            )}
          </>
        )}
      </Screen>

      {deleted && (
        <Card tone="navy" accessibilityLiveRegion="polite" style={{ position: 'absolute', top: 56, left: 18, right: 18, borderRadius: 18, padding: 12 }}>
          <Row>
            <T style={{ fontFamily: Fonts.display, fontSize: 16 }}>Treino excluído</T>
            <Chip label="Desfazer" selected={false} onPress={undo} />
          </Row>
        </Card>
      )}
    </View>
  );
}

function SmallInput({ label, value, ok, onChange, decimal }: { label: string; value: string; ok: boolean; onChange: (v: string) => void; decimal?: boolean }) {
  const C = useTheme();
  return (
    <TextInput
      accessibilityLabel={label}
      accessibilityHint={ok ? undefined : 'Valor inválido'}
      value={value}
      onChangeText={onChange}
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      selectionColor={C.navy}
      style={{
        width: 64,
        height: 40,
        borderRadius: 12,
        borderWidth: LINE,
        borderColor: ok ? C.edge : C.dangerInk,
        backgroundColor: ok ? C.paper : C.dangerSoft,
        color: C.navy,
        fontFamily: Fonts.display,
        fontSize: 16,
        textAlign: 'center',
        padding: 0,
      }}
    />
  );
}
