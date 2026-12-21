import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';

import { Badge, Brasa, Button, Card, ListRow, Row, Screen, T } from '@/components/ui';
import { Fonts, LINE, type Tone } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { bestEver, bestKg, bestStreak, dayKinds, fmtDuration, fmtKg, plural, sessionRecords, sessionVolume, streak } from '@/lib/logic';
import { useStore } from '@/lib/store';

export default function SummaryScreen() {
  const C = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useStore();
  const session = data.sessions.find((s) => s.id === id);
  if (!session) return <Redirect href="/" />;

  const vol = sessionVolume(session);
  const count = streak(dayKinds(data.workouts, data.settings.week), data.sessions);
  const history = data.sessions.filter((s) => s.workoutId === session.workoutId && s.end <= session.end).slice(-4);
  const prev = history.at(-2);
  const delta = prev && sessionVolume(prev) > 0 ? Math.round((100 * (vol - sessionVolume(prev))) / sessionVolume(prev)) : null;
  const maxVol = Math.max(...history.map(sessionVolume), 1);

  const best = bestStreak(dayKinds(data.workouts, data.settings.week), data.sessions);
  const rows = session.exercises.map((e) => ({ name: e.name, now: bestKg(e.sets), before: bestEver(data.sessions, e.exerciseId, session.end) }));
  const records = sessionRecords(data.sessions, session);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Row style={{ justifyContent: 'flex-start', gap: 12 }}>
          <Brasa />
          <View style={{ flex: 1 }}>
            <T v="screen" accessibilityRole="header">
              Treino feito!
            </T>
            <T v="muted">
              {plural(session.exercises.length, 'exercício', 'exercícios')} em {fmtDuration(session.end - session.start)}
            </T>
          </View>
        </Row>

        <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View accessible accessibilityLabel={`Sequência: ${plural(count, 'dia seguido', 'dias seguidos')}`}>
            <T v="cap">Sequência</T>
            <T v="big">{count}</T>
          </View>
          <T v="muted" style={{ textAlign: 'right' }}>
            {count === 1 ? 'dia seguido' : 'dias seguidos'}
            {'\n'}Recorde: {plural(best, 'dia', 'dias')}
          </T>
        </Card>

        <Card>
          <Row>
            <T v="strong">Volume de hoje</T>
            {delta !== null ? (
              <T v="strong" color={delta >= 0 ? 'brand' : 'navy2'}>
                {delta >= 0 ? '+' : ''}
                {delta}%
              </T>
            ) : (
              <T v="strong">{fmtKg(vol / 1000)} t</T>
            )}
          </Row>
          {history.length > 1 && (
            <Svg
              width="100%"
              height={124}
              viewBox="0 0 220 124"
              accessibilityLabel={`Volume dos últimos ${history.length} treinos: ${history.map((s) => `${fmtKg(sessionVolume(s) / 1000)} toneladas`).join(', ')}`}>
              <Line x1={0} y1={100} x2={220} y2={100} stroke={C.navy} strokeWidth={LINE} />
              {history.map((s, i) => {
                const h = Math.max(6, (86 * sessionVolume(s)) / maxVol);
                const x = 14 + i * 52;
                const last = i === history.length - 1;
                return [
                  <Rect key={`b${s.id}`} x={x} y={100 - h} width={36} height={h} rx={10} fill={last ? C.brand : C.brandSoft} stroke={C.navy} strokeWidth={LINE} />,
                  <SvgText key={`t${s.id}`} x={x} y={120} fontSize={12} fill={last ? C.navy : C.navy2} fontFamily={last ? Fonts.display : Fonts.displaySemi}>
                    {fmtKg(sessionVolume(s) / 1000)} t
                  </SvgText>,
                ];
              })}
            </Svg>
          )}
        </Card>

        {records.map((r) => (
          <Row key={r.name}>
            <T v="strong">{r.name}</T>
            <Badge>Recorde {fmtKg(r.kg)} kg</Badge>
          </Row>
        ))}

        <Card style={{ paddingVertical: 4 }}>
          {rows.map((r, i) => (
            <ListRow key={r.name} last={i === rows.length - 1}>
              <T style={{ flex: 1 }}>{r.name}</T>
              <T v="strong" color={r.now > r.before && r.before > 0 ? 'brand' : 'navy2'}>
                {r.before === 0 ? `${fmtKg(r.now)} kg, primeira vez` : r.now === r.before ? 'igual' : `${fmtKg(r.before)} → ${fmtKg(r.now)} kg`}
              </T>
            </ListRow>
          ))}
        </Card>

        <Button title="Continuar" onPress={back} style={{ marginTop: 'auto' }} />
      </Screen>
      <Confetti />
    </View>
  );
}

const CONFETTI_COLORS: Tone[] = ['brand', 'gold', 'flame', 'paper'];
const rand = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1; // stable scatter, same every burst
const pieces = Array.from({ length: 34 }, (_, i) => {
  const a = rand(i) * Math.PI * 2;
  const r = 90 + rand(i + 100) * 120;
  return { dx: Math.cos(a) * r, dy: Math.sin(a) * r * 0.9 - 40, rot: rand(i + 200) * 540, color: CONFETTI_COLORS[i % 4] };
});

/** One burst on arrival, never repeated. Skipped with reduced motion. */
function Confetti() {
  const C = useTheme();
  const reduce = useReducedMotion();
  const [p] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!reduce) Animated.timing(p, { toValue: 1, duration: 1400, delay: 250, easing: Easing.bezier(0.2, 0.7, 0.3, 1), useNativeDriver: true }).start();
  }, [p, reduce]);
  if (reduce) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: '50%', top: '35%' }}>
      {pieces.map((q, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: 10,
            height: 10,
            borderRadius: 3,
            borderWidth: LINE,
            borderColor: C.edge,
            backgroundColor: C[q.color],
            opacity: p.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 0] }),
            transform: [
              { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, q.dx] }) },
              { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, q.dy] }) },
              { rotate: p.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${q.rot}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

