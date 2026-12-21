import { useState } from 'react';
import { Platform, View } from 'react-native';

import { Button, Confirm, ErrorBox, Row, T } from '@/components/ui';
import { exportBackup, pickBackup, saveBackupToFolder } from '@/lib/backup';
import { mergeBackup, plural, type Session, type Workout } from '@/lib/logic';
import { useStore } from '@/lib/store';

type Incoming = { workouts: Workout[]; sessions: Session[]; added: { workouts: number; sessions: number } };

/** Export to a JSON file through the share sheet; import one back, adding only what this phone lacks. */
export function BackupSection() {
  const { data, update } = useStore();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<Incoming | null>(null);
  const [open, setOpen] = useState(false); // kept apart from `incoming` so the dialog text stays put while it fades out

  const share = async () => {
    setError(null);
    setDone(null);
    try {
      await exportBackup(data.workouts, data.sessions);
    } catch (e) {
      console.warn('Falha ao exportar', e);
      setError('Não deu para criar o arquivo de backup. Tente de novo.');
    }
  };

  const download = async () => {
    setError(null);
    setDone(null);
    try {
      if (await saveBackupToFolder(data.workouts, data.sessions)) setDone('Backup salvo na pasta escolhida.');
    } catch (e) {
      console.warn('Falha ao salvar', e);
      setError('Não deu para salvar nessa pasta. Escolha outra, como Downloads, ou use Compartilhar.');
    }
  };

  const load = async () => {
    setError(null);
    setDone(null);
    try {
      const read = await pickBackup();
      if (read === null) return;
      if (typeof read === 'string') return setError(read);
      const merged = mergeBackup(data, read);
      if (!merged.added.workouts && !merged.added.sessions) return setDone('Esse backup não tem nada novo: tudo já está neste celular.');
      setIncoming(merged);
      setOpen(true);
    } catch (e) {
      console.warn('Falha ao importar', e);
      setError('Não deu para ler o arquivo. Tente de novo.');
    }
  };

  const confirm = () => {
    if (!incoming) return;
    const saved = update((d) => ({ ...d, workouts: incoming.workouts, sessions: incoming.sessions }));
    setOpen(false);
    if (!saved) return setError('O backup foi lido, mas não deu para salvar no celular. Libere espaço e tente de novo.');
    setDone(`Importado: ${describe(incoming.added)}.`);
  };

  return (
    <View style={{ gap: 8 }}>
      <T v="cap">Backup</T>
      <T v="muted">
        Um arquivo com seus treinos e o histórico, de onde sai a evolução. Baixe no celular ou compartilhe para guardar no Drive ou mandar para você mesmo. No celular
        novo, importe o arquivo.
      </T>
      <Row>
        {/* Saving into a folder uses Android's folder picker; on iOS the share sheet already has "Salvar em Arquivos". */}
        {Platform.OS === 'android' && <Button kind="alt" size="sm" title="Baixar arquivo" onPress={download} style={{ flex: 1 }} />}
        <Button kind="alt" size="sm" title="Compartilhar" onPress={share} style={{ flex: 1 }} />
      </Row>
      <Button kind="alt" size="sm" title="Importar backup" onPress={load} />
      {error && <ErrorBox title="Backup não concluído" body={error} />}
      {done && (
        <T v="strong" color="brand" accessibilityLiveRegion="polite">
          {done}
        </T>
      )}
      <Confirm
        visible={open}
        kind="primary"
        title="Importar backup?"
        body={incoming ? `Vai adicionar a este celular: ${describe(incoming.added)}. Nada do que já existe é apagado.` : ''}
        confirm="Importar"
        cancel="Cancelar"
        onCancel={() => setOpen(false)}
        onConfirm={confirm}
      />
    </View>
  );
}

const describe = (n: { workouts: number; sessions: number }) =>
  [n.workouts && plural(n.workouts, 'treino', 'treinos'), n.sessions && plural(n.sessions, 'sessão do histórico', 'sessões do histórico')].filter(Boolean).join(' e ');
