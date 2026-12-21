import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { backupName, makeBackup, parseBackup, type Session, type Workout } from '@/lib/logic';

/** Writes the backup file and opens the share sheet, where the user saves it (Drive, Files) or sends it. */
export async function exportBackup(workouts: Workout[], sessions: Session[]) {
  const file = new File(Paths.cache, backupName());
  file.create({ overwrite: true });
  await file.write(JSON.stringify(makeBackup(workouts, sessions)));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Salvar backup do duogym', UTI: 'public.json' });
}

/**
 * Android only: saves the backup straight into a folder the user picks (opens on Downloads), no share sheet.
 * Returns false when the user backs out of the folder picker.
 */
export async function saveBackupToFolder(workouts: Workout[], sessions: Session[]) {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync(DOWNLOADS);
  } catch (e) {
    if (String(e).toLowerCase().includes('cancel')) return false; // the native picker rejects on cancel
    throw e;
  }
  const file = folder.createFile(backupName(), 'application/json'); // Android renames it "(1)" if the name is taken
  await file.write(JSON.stringify(makeBackup(workouts, sessions)));
  return true;
}

const DOWNLOADS = 'content://com.android.externalstorage.documents/document/primary%3ADownload';

/** Lets the user pick a backup file. null when canceled; a string is a message about a bad file. */
export async function pickBackup() {
  // Files saved through Drive or e-mail often lose the JSON type, so any file is accepted and validated instead.
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  if (picked.canceled) return null;
  return parseBackup(await picked.result.text());
}
