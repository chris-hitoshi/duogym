import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { TextInput, View } from "react-native";

import {
  Badge,
  Button,
  Card,
  Chip,
  ErrorBox,
  ListRow,
  Row,
  Screen,
  T,
  TextField,
} from "@/components/ui";
import { Fonts, LINE } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import {
  dayKinds,
  dayLabel,
  fmtDuration,
  fmtKg,
  knownExercises,
  plural,
  sameName,
  sessionRecords,
  sessionVolume,
  streak,
  uid,
  type Session,
} from "@/lib/logic";
import { useStore } from "@/lib/store";

// `added` sets are new in this edit: left blank, they are simply not saved.
type DraftSet = { kg: string; reps: string; rir: number; added?: boolean };
type Draft = { exerciseId: string; name: string; sets: DraftSet[] }[];
const newSet = (): DraftSet => ({ kg: "", reps: "", rir: 1, added: true }); // rir 1: the workout screen's default
const isBlank = (s: DraftSet) => !!s.added && !s.kg && !s.reps;
const back = () =>
  router.canGoBack() ? router.back() : router.replace("/historico");
const kgOk = (s: string) =>
  /^\d+([.,]\d+)?$/.test(s) && Number(s.replace(",", ".")) <= 1000;
const repsOk = (s: string) =>
  /^\d+$/.test(s) && Number(s) >= 1 && Number(s) <= 100;

export default function SessionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, update } = useStore();
  const stored = data.sessions.find((s) => s.id === id);

  const [draft, setDraft] = useState<Draft | null>(null);
  const [adding, setAdding] = useState<string | null>(null); // name typed in the open "add exercise" card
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
  const countNow = streak(
    dayKinds(data.workouts, data.settings.week),
    data.sessions,
  );
  const countAfter = streak(
    dayKinds(data.workouts, data.settings.week),
    others,
  );

  const startEdit = () =>
    setDraft(
      session.exercises.map((e) => ({
        ...e,
        sets: e.sets.map((s) => ({
          kg: fmtKg(s.kg),
          reps: String(s.reps),
          rir: s.rir,
        })),
      })),
    );
  const valid =
    !!draft &&
    draft.every((e) =>
      e.sets.every((s) => isBlank(s) || (kgOk(s.kg) && repsOk(s.reps))),
    );
  const saveEdit = () => {
    if (!draft || !valid) return;
    const edited: Session = {
      ...session,
      exercises: draft
        .map((e) => ({
          ...e,
          sets: e.sets
            .filter((s) => !isBlank(s))
            .map((s) => ({
              kg: Number(s.kg.replace(",", ".")),
              reps: Number(s.reps),
              rir: s.rir,
            })),
        }))
        .filter((e) => e.sets.length),
    };
    const ok = update((d) => ({
      ...d,
      sessions: d.sessions.map((s) => (s.id === session.id ? edited : s)),
    }));
    setSaveFailed(!ok);
    if (ok) {
      setDraft(null);
      setAdding(null);
    }
  };
  const edit = (i: number, j: number, key: "kg" | "reps", v: string) =>
    setDraft(
      (d) =>
        d &&
        d.map((e, a) =>
          a !== i
            ? e
            : {
                ...e,
                sets: e.sets.map((s, b) => (b === j ? { ...s, [key]: v } : s)),
              },
        ),
    );
  const addSet = (i: number) =>
    setDraft(
      (d) =>
        d &&
        d.map((e, a) => (a !== i ? e : { ...e, sets: [...e.sets, newSet()] })),
    );

  const known = draft
    ? knownExercises(data.workouts, data.sessions, session.workoutId)
    : [];
  const inDraft = (name: string) =>
    !!draft?.some((e) => sameName(e.name) === sameName(name));
  const addExercise = (name: string) => {
    const e = known.find((k) => sameName(k.name) === sameName(name)) ?? {
      id: uid(),
      name: name.trim(),
      sets: 1,
    };
    setDraft(
      (d) =>
        d && [
          ...d,
          {
            exerciseId: e.id,
            name: e.name,
            sets: Array.from({ length: e.sets }, newSet),
          },
        ],
    );
    setAdding(null);
  };

  const remove = () => {
    if (
      update((d) => ({
        ...d,
        sessions: d.sessions.filter((s) => s.id !== session.id),
      }))
    ) {
      setConfirming(false);
      setDeleted(session);
    } else setSaveFailed(true);
  };
  const undo = () => {
    if (
      update((d) => ({
        ...d,
        sessions: [...d.sessions, session].sort((a, b) => a.end - b.end),
      }))
    )
      setDeleted(null);
    else setSaveFailed(true);
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Row>
          <T v="muted">
            {dayLabel(session.end)} · {fmtDuration(session.end - session.start)}
          </T>
          {!deleted &&
            (draft ? (
              <Chip label="Pronto" selected onPress={saveEdit} />
            ) : (
              <Chip label="Editar" selected={false} onPress={startEdit} />
            ))}
        </Row>
        <T v="h" accessibilityRole="header">
          {session.workoutName}
        </T>

        {saveFailed && (
          <ErrorBox
            title="Não foi possível salvar."
            body="Nada foi perdido. Tente de novo."
          />
        )}

        {!deleted && (
          <>
            <Card style={{ paddingVertical: 4 }}>
              {(draft ?? session.exercises).map((e, i, all) => (
                <View key={e.exerciseId}>
                  <ListRow>
                    <T v="strong" style={{ flexShrink: 1 }}>
                      {e.name}
                    </T>
                    {draft ? (
                      <Chip
                        label="+ Série"
                        accessibilityLabel={`Adicionar série em ${e.name}`}
                        selected={false}
                        onPress={() => addSet(i)}
                      />
                    ) : (
                      <T v="muted">
                        {plural(e.sets.length, "série", "séries")}
                      </T>
                    )}
                  </ListRow>
                  {e.sets.map((s, j) => (
                    <ListRow
                      key={j}
                      last={i === all.length - 1 && j === e.sets.length - 1}
                    >
                      {draft ? (
                        <Row style={{ gap: 6 }}>
                          <SmallInput
                            label={`Peso da série ${j + 1} de ${e.name}, em kg`}
                            value={draft[i].sets[j].kg}
                            ok={
                              isBlank(draft[i].sets[j]) ||
                              kgOk(draft[i].sets[j].kg)
                            }
                            onChange={(v) => edit(i, j, "kg", v)}
                            decimal
                          />
                          <T v="muted">kg ×</T>
                          <SmallInput
                            label={`Repetições da série ${j + 1} de ${e.name}`}
                            value={draft[i].sets[j].reps}
                            ok={
                              isBlank(draft[i].sets[j]) ||
                              repsOk(draft[i].sets[j].reps)
                            }
                            onChange={(v) => edit(i, j, "reps", v)}
                          />
                        </Row>
                      ) : (
                        <T>
                          {fmtKg(Number(s.kg))} kg × {s.reps} ·{" "}
                          {s.rir >= 3 ? "3+" : s.rir} sobrando
                        </T>
                      )}
                      <T v="muted">Série {j + 1}</T>
                    </ListRow>
                  ))}
                </View>
              ))}
            </Card>

            {draft &&
              (adding === null ? (
                <Button
                  kind="alt"
                  title="Adicionar exercício"
                  onPress={() => setAdding("")}
                />
              ) : (
                <Card style={{ gap: 12 }}>
                  <Row
                    style={{
                      flexWrap: "wrap",
                      justifyContent: "flex-start",
                      gap: 8,
                    }}
                  >
                    {known
                      .filter((k) => !inDraft(k.name))
                      .map((k) => (
                        <Chip
                          key={k.id}
                          label={k.name}
                          accessibilityLabel={`Adicionar ${k.name}`}
                          selected={false}
                          onPress={() => addExercise(k.name)}
                        />
                      ))}
                  </Row>
                  <TextField
                    label="Outro exercício"
                    value={adding}
                    onChangeText={setAdding}
                    placeholder="Ex.: Remada curvada"
                  />
                  {inDraft(adding) && (
                    <T v="muted">Este exercício já está no treino.</T>
                  )}
                  <Row>
                    <Button
                      kind="alt"
                      size="sm"
                      title="Cancelar"
                      onPress={() => setAdding(null)}
                      style={{ flex: 1 }}
                    />
                    <Button
                      size="sm"
                      title="Adicionar"
                      disabled={!adding.trim() || inDraft(adding)}
                      onPress={() => addExercise(adding)}
                      style={{ flex: 1 }}
                    />
                  </Row>
                </Card>
              ))}

            <Card
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingVertical: 10,
              }}
            >
              <T v="strong">Volume total</T>
              <T v="strong" color="brand">
                {Math.round(sessionVolume(session)).toLocaleString("pt-BR")} kg
              </T>
            </Card>
            {records.length > 0 && (
              <Card
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingVertical: 10,
                }}
              >
                <T v="strong">
                  {records.length > 1 ? "Recordes batidos" : "Recorde batido"}
                </T>
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  {records.map((r) => (
                    <Badge key={r.name}>
                      {r.name} {fmtKg(r.kg)} kg
                    </Badge>
                  ))}
                </View>
              </Card>
            )}

            {draft ? (
              <T v="muted">
                {valid
                  ? "Séries novas em branco não são salvas. Ao salvar, sequência, volume e recordes são recalculados."
                  : "Confira os campos marcados: peso até 1000 kg e de 1 a 100 repetições."}
              </T>
            ) : confirming ? (
              <Card style={{ marginTop: "auto", gap: 4 }}>
                <T v="strong" accessibilityRole="header">
                  Excluir este treino?
                </T>
                <T v="muted">
                  {countAfter < countNow
                    ? `A sequência vai diminuir de ${countNow} para ${plural(countAfter, "dia", "dias")}.`
                    : "A sequência não muda."}
                </T>
                <Row style={{ marginTop: 10 }}>
                  <Button
                    kind="alt"
                    size="sm"
                    title="Cancelar"
                    onPress={() => setConfirming(false)}
                    style={{ flex: 1 }}
                  />
                  <Button
                    kind="danger"
                    size="sm"
                    title="Excluir"
                    onPress={remove}
                    style={{ flex: 1 }}
                  />
                </Row>
              </Card>
            ) : (
              <Button
                kind="danger"
                title="Excluir treino"
                onPress={() => setConfirming(true)}
                style={{ marginTop: "auto" }}
              />
            )}
          </>
        )}
      </Screen>

      {deleted && (
        <Card
          tone="navy"
          accessibilityLiveRegion="polite"
          style={{
            position: "absolute",
            top: 56,
            left: 18,
            right: 18,
            borderRadius: 18,
            padding: 12,
          }}
        >
          <Row>
            <T style={{ fontFamily: Fonts.display, fontSize: 16 }}>
              Treino excluído
            </T>
            <Chip label="Desfazer" selected={false} onPress={undo} />
          </Row>
        </Card>
      )}
    </View>
  );
}

function SmallInput({
  label,
  value,
  ok,
  onChange,
  decimal,
}: {
  label: string;
  value: string;
  ok: boolean;
  onChange: (v: string) => void;
  decimal?: boolean;
}) {
  const C = useTheme();
  return (
    <TextInput
      accessibilityLabel={label}
      accessibilityHint={ok ? undefined : "Valor inválido"}
      value={value}
      onChangeText={onChange}
      keyboardType={decimal ? "decimal-pad" : "number-pad"}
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
        textAlign: "center",
        padding: 0,
      }}
    />
  );
}
