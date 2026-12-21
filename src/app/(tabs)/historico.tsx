import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Badge, Brasa, Card, ListRow, Row, Screen, T } from '@/components/ui';
import { Fonts } from '@/constants/theme';
import { dayLabel, fmtDuration, monthLabel, plural, sessionRecords, type Session } from '@/lib/logic';
import { useStore } from '@/lib/store';

const WEEK = 7 * 86_400_000;

export default function HistoryScreen() {
  const { sessions } = useStore().data;
  const [now] = useState(() => Date.now());

  if (!sessions.length) {
    return (
      <Screen>
        <T v="screen" accessibilityRole="header">
          Histórico
        </T>
        <View style={{ marginTop: 'auto', gap: 10 }}>
          <Brasa rest />
          <T v="h">Nenhum treino feito ainda</T>
          <T v="muted">Cada treino que você terminar aparece aqui, agrupado por mês.</T>
        </View>
      </Screen>
    );
  }

  // Newest first, grouped by month.
  const months = new Map<string, Session[]>();
  for (const s of [...sessions].sort((a, b) => b.end - a.end)) {
    const key = monthLabel(s.end, now);
    months.set(key, [...(months.get(key) ?? []), s]);
  }
  return (
    <Screen>
      <Row>
        <T v="screen" accessibilityRole="header">
          Histórico
        </T>
        <T v="muted">{plural(sessions.length, 'treino', 'treinos')}</T>
      </Row>
      {[...months].map(([month, list]) => (
        <View key={month} style={{ gap: 8 }}>
          <T v="cap" accessibilityRole="header" style={{ fontFamily: Fonts.display, fontSize: 13 }}>
            {month}
          </T>
          <Card style={{ paddingVertical: 4 }}>
            {list.map((s, i) => {
              const recent = now - s.end < WEEK;
              const pr = sessionRecords(sessions, s).length > 0;
              const meta = [dayLabel(s.end, now), fmtDuration(s.end - s.start), ...(recent ? [plural(s.exercises.length, 'exercício', 'exercícios')] : [])].join(' · ');
              return (
                <ListRow
                  key={s.id}
                  last={i === list.length - 1}
                  onPress={() => router.push({ pathname: '/historico/[id]', params: { id: s.id } })}
                  label={`${s.workoutName}, ${meta}${pr ? ', com recorde' : ''}`}>
                  <View style={{ flex: 1 }}>
                    <T v="strong">{s.workoutName}</T>
                    <T v="muted">{meta}</T>
                  </View>
                  {pr ? <Badge small>PR</Badge> : <T v="muted">›</T>}
                </ListRow>
              );
            })}
          </Card>
        </View>
      ))}
      <T v="muted">Dia de descanso não aparece aqui.</T>
    </Screen>
  );
}
