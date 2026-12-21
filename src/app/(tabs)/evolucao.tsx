import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';

import { Brasa, Card, Chip, Row, Screen, T } from '@/components/ui';
import { Fonts, LINE } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fmtKg, loadSeries, recordCount, weeklyVolume } from '@/lib/logic';
import { useStore } from '@/lib/store';

const W = 280;
const H = 150;

export default function ProgressScreen() {
  const C = useTheme();
  const { sessions } = useStore().data;

  // Every exercise ever logged, most recent name wins.
  const exercises = new Map<string, string>();
  for (const s of sessions) for (const e of s.exercises) if (e.sets.length) exercises.set(e.exerciseId, e.name);
  const ids = [...exercises.keys()];
  const [picked, setPicked] = useState<string>();
  const id = picked && exercises.has(picked) ? picked : ids[0];

  if (!id) {
    return (
      <Screen>
        <T v="screen" accessibilityRole="header">
          Evolução
        </T>
        <View style={{ marginTop: 'auto', gap: 10 }}>
          <Brasa rest />
          <T v="h">Sem dados ainda</T>
          <T v="muted">Conclua um treino para ver a carga de cada exercício subir aqui.</T>
        </View>
      </Screen>
    );
  }

  const series = loadSeries(sessions, id);
  const vals = series.map((p) => p.kg);
  const min = Math.min(...vals) - 5;
  const max = Math.max(...vals) + 2.5;
  const pts = series.map((p, i) => [10 + (series.length > 1 ? (i * (W - 20)) / (series.length - 1) : W - 20), 20 + (1 - (p.kg - min) / (max - min)) * 110]);
  const str = pts.map((p) => p.join(',')).join(' ');
  const end = pts.at(-1);
  const gain = vals.length ? vals.at(-1)! - vals[0] : 0;
  const weekly = weeklyVolume(sessions);
  const weeklyMax = Math.max(...weekly, 1);

  return (
    <Screen>
      <T v="screen" accessibilityRole="header">
        Evolução
      </T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerStyle={{ gap: 6 }} style={{ flexGrow: 0 }}>
        {ids.map((x) => (
          <Chip key={x} role="tab" label={exercises.get(x)!} selected={x === id} onPress={() => setPicked(x)} />
        ))}
      </ScrollView>

      <Card>
        <Row>
          <T v="cap">Carga máxima, 12 semanas</T>
          <T v="muted">kg</T>
        </Row>
        {series.length ? (
          <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} accessibilityLabel={`Carga máxima de ${exercises.get(id)}: de ${fmtKg(vals[0])} a ${fmtKg(vals.at(-1)!)} kg`}>
            <Line x1={10} y1={130} x2={270} y2={130} stroke={C.navy} strokeWidth={LINE} />
            {pts.length > 1 && <Polygon points={`${str} ${end![0]},130 ${pts[0][0]},130`} fill={C.brand} opacity={0.35} />}
            {pts.length > 1 && <Polyline points={str} fill="none" stroke={C.navy} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />}
            <Circle cx={end![0]} cy={end![1]} r={8} fill={C.gold} stroke={C.navy} strokeWidth={3} />
            <SvgText x={end![0]} y={end![1] - 14} fontSize={13} textAnchor="end" fill={C.navy} fontFamily={Fonts.display}>
              {fmtKg(vals.at(-1)!)}
            </SvgText>
            <SvgText x={10} y={146} fontSize={10} fill={C.navy2} fontFamily={Fonts.sans}>
              há 12 sem
            </SvgText>
            <SvgText x={270} y={146} fontSize={10} textAnchor="end" fill={C.navy2} fontFamily={Fonts.sans}>
              hoje
            </SvgText>
          </Svg>
        ) : (
          <T v="muted" style={{ paddingVertical: 24 }}>
            Nenhum registro deste exercício nas últimas 12 semanas.
          </T>
        )}
      </Card>

      <Row>
        <Card style={{ flex: 1, alignItems: 'center' }}>
          <T v="stat" color={gain > 0 ? 'brand' : 'navy'}>
            {gain > 0 ? '+' : ''}
            {fmtKg(gain)}
          </T>
          <T v="muted">kg em 12 semanas</T>
        </Card>
        <Card style={{ flex: 1, alignItems: 'center' }}>
          <T v="stat">{recordCount(series)}</T>
          <T v="muted">recordes</T>
        </Card>
      </Row>

      <Card>
        <T v="cap">Volume por semana</T>
        <Row
          style={{ alignItems: 'flex-end', gap: 8, height: 74, marginTop: 10 }}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Volume semanal: ${weekly.map((v) => `${Math.round(v)} kg`).join(', ')}`}>
          {weekly.map((v, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                height: `${Math.max(8, (100 * v) / weeklyMax)}%`,
                borderRadius: 8,
                borderWidth: LINE,
                borderColor: C.navy,
                backgroundColor: i === weekly.length - 1 ? C.brand : C.brandSoft,
              }}
            />
          ))}
        </Row>
      </Card>
    </Screen>
  );
}
