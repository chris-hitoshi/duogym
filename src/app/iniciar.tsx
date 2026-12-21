import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { newActive } from '@/lib/logic';
import { useStore } from '@/lib/store';

/** Deep link from the widget: duogym://iniciar?id=<workout>. Keeps a session already in progress. */
export default function StartFromWidget() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, update } = useStore();
  const workout = data.workouts.find((w) => w.id === id);
  const ready = !!data.active || !workout;

  useEffect(() => {
    if (!ready && workout) update((d) => ({ ...d, active: newActive(workout) }));
  }, [ready, workout, update]);

  if (!ready) return null;
  return <Redirect href={data.active ? '/sessao' : '/'} />;
}
