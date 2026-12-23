import { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';

import { BackupSection } from '@/components/backup-section';
import { Brasa, Button, Card, DayDot, ErrorBox, ListRow, Row, Screen, Step, T, Toggle } from '@/components/ui';
import { Fonts } from '@/constants/theme';
import { DAY_LETTER, DAY_NAME, WEEK_ORDER, capitalize, dayKinds, widgetProps, type DayKind } from '@/lib/logic';
import { askExactAlarms, askPermission, exactAlarmsAllowed } from '@/lib/notifications';
import { useStore, type Settings } from '@/lib/store';

const NEXT: Record<DayKind, DayKind> = { train: 'rest', rest: 'free', free: 'train' };
const KIND_NAME: Record<DayKind, string> = { train: 'treino', rest: 'descanso', free: 'livre' };

const hhmm = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

export default function RemindersScreen() {
  const { data, update, remindersOk } = useStore();
  const s = data.settings;
  const set = (patch: Partial<Settings>) => {
    update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  };
  const [permission, setPermission] = useState<'granted' | 'denied' | 'blocked' | null>(null);
  // Notification toggles ask for permission first, in response to the tap, and stay off if refused.
  const toggleNotification = async (key: 'reminder' | 'streakRisk', on: boolean) => {
    if (on) {
      const result = await askPermission().catch(() => 'denied' as const);
      setPermission(result);
      if (result !== 'granted') return;
    }
    set({ [key]: on });
    if (on) setExact(await askExactAlarms().catch(() => false));
  };
  // null until checked; Android only (elsewhere reminders are always on time).
  const [exact, setExact] = useState<boolean | null>(null);
  useEffect(() => {
    if (Platform.OS === 'android') exactAlarmsAllowed().then(setExact, () => setExact(false));
  }, []);
  const shift = (by: number) => {
    const total = (s.hour * 60 + s.minute + by + 1440) % 1440;
    set({ hour: Math.floor(total / 60), minute: total % 60 });
  };

  const kinds = dayKinds(data.workouts, s.week);
  const days = WEEK_ORDER.filter((d) => kinds[d] === 'train').map((d) => DAY_NAME[d].slice(0, 3));
  const cycleDay = (d: number) => set({ week: s.week.map((k, i) => (i === d ? NEXT[kinds[d]] : k)) });
  const widget = widgetProps(data.workouts, data.sessions, s.week, s.dark);

  return (
    <Screen>
      <T v="screen" accessibilityRole="header">
        Configurações
      </T>
      {Platform.OS === 'web' && <T v="muted">Os lembretes funcionam no app do celular.</T>}
      {Platform.OS !== 'web' && (permission === 'denied' || permission === 'blocked' || (remindersOk === false && (s.reminder || s.streakRisk))) && (
        <>
          <ErrorBox
            title="As notificações estão desativadas."
            body={
              permission === 'denied'
                ? 'Sem permissão, os lembretes não aparecem.'
                : 'Permita as notificações do app nas configurações do celular para receber os lembretes.'
            }
          />
          {permission === 'denied' ? (
            <Button kind="alt" title="Permitir notificações" onPress={() => askPermission().then(setPermission, () => setPermission('denied'))} />
          ) : (
            <Button kind="alt" title="Abrir configurações" onPress={() => Linking.openSettings()} />
          )}
        </>
      )}

      {exact === false && (s.reminder || s.streakRisk) && (
        <>
          <ErrorBox
            title="Os lembretes podem atrasar."
            body="Sem a permissão de alarmes e lembretes, o Android pode mostrar o aviso bem depois do horário."
          />
          <Button kind="alt" title="Permitir alarmes" onPress={() => askExactAlarms().then(setExact, () => setExact(false))} />
        </>
      )}

      <Card style={{ paddingVertical: 4 }}>
        <ListRow>
          <View style={{ flex: 1 }}>
            <T v="strong">Lembrete de treino</T>
            <T v="muted">
              {hhmm(s.hour, s.minute)}
              {days.length ? `, ${days.join(', ')}` : ', sem dias de treino'}
            </T>
          </View>
          <Toggle label="Lembrete de treino" value={s.reminder} onChange={(v) => toggleNotification('reminder', v)} />
        </ListRow>
        {s.reminder && (
          <ListRow>
            <T v="muted">Horário</T>
            <Row style={{ gap: 6 }}>
              <Step label="15 minutos mais cedo" glyph="−" onPress={() => shift(-15)} />
              <T style={{ fontFamily: Fonts.display, fontSize: 22, minWidth: 70, textAlign: 'center' }}>{hhmm(s.hour, s.minute)}</T>
              <Step label="15 minutos mais tarde" glyph="+" onPress={() => shift(15)} />
            </Row>
          </ListRow>
        )}
        <ListRow>
          <View style={{ flex: 1 }}>
            <T v="strong">Aviso de descanso</T>
            <T v="muted">Avisa quando o tempo acaba, mesmo com o celular bloqueado</T>
          </View>
          <Toggle label="Aviso de descanso" value={s.restAlert} onChange={(v) => set({ restAlert: v })} />
        </ListRow>
        <ListRow>
          <View style={{ flex: 1 }}>
            <T v="strong">Aviso de sequência</T>
            <T v="muted">Às 21h, se o treino do dia faltar</T>
          </View>
          <Toggle label="Aviso de sequência" value={s.streakRisk} onChange={(v) => toggleNotification('streakRisk', v)} />
        </ListRow>
        <ListRow last>
          <View style={{ flex: 1 }}>
            <T v="strong">Modo noturno</T>
            <T v="muted">Tema escuro em todas as telas</T>
          </View>
          <Toggle label="Modo noturno" value={s.dark} onChange={(v) => set({ dark: v })} />
        </ListRow>
      </Card>

      <View style={{ gap: 8 }}>
        <T v="cap">Dias da semana</T>
        <Row>
          {WEEK_ORDER.map((d) => (
            <DayDot
              key={d}
              letter={DAY_LETTER[d]}
              state={kinds[d] === 'train' ? 'on' : kinds[d] === 'rest' ? 'rest' : 'off'}
              label={`${capitalize(DAY_NAME[d])}: ${KIND_NAME[kinds[d]]}, toque para mudar`}
              onPress={() => cycleDay(d)}
            />
          ))}
        </Row>
        <T v="muted">Toque para alternar: treino, descanso ou livre. O descanso mostra a Brasa dormindo. Só faltar num dia de treino quebra a sequência.</T>
      </View>

      {Platform.OS !== 'web' && <BackupSection />}

      {Platform.OS !== 'web' && (
        <>
          <T v="cap" style={{ marginTop: 4 }}>
            Widget na tela inicial
          </T>
          <Card
            accessible
            accessibilityLabel={`Prévia do widget: ${widget.streak} dias, ${widget.title}`}
            style={{ width: 150, height: 150, borderRadius: 26, justifyContent: 'space-between' }}>
            <Row style={{ justifyContent: 'flex-start', gap: 6 }}>
              <Brasa size={34} rest={widget.streak === 0} />
              <T v="stat" style={{ fontSize: 40, lineHeight: 42 }}>
                {widget.streak}
              </T>
            </Row>
            <View>
              <T v="strong" numberOfLines={1} style={{ fontSize: 14, lineHeight: 18 }}>
                {widget.title}
              </T>
              <T v="muted" numberOfLines={1} style={{ fontSize: 12 }}>
                {widget.sub}
              </T>
            </View>
          </Card>
          <T v="muted">Toque e segure na tela inicial do celular, abra Widgets e procure por duogym. Há também o 4 × 2, com a semana.</T>
        </>
      )}
    </Screen>
  );
}
