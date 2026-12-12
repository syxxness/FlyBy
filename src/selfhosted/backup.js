// =============================================================================
// backup: private roster transfer
// =============================================================================
// O QUE FAZ
//   Transfers sheets and play documents together without copying shared content.
//
// FUNÇÕES
//   downloadRoster(): write a native roster file from this account or browser.
//   restoreRoster(file): import new IDs only, leaving existing records untouched.
// -----------------------------------------------------------------------------

import db from '../data/db';
import { migrate } from '../schema/character';
import { hosted, request } from './client';

/** Read directly so a backup cannot advance a tab's editing revisions. */
export async function downloadRoster() {
  const records = hosted ? await request('backup') : [];
  if (!hosted) {
    await db.transaction('r', db.characters, db.play, async () => {
      for (const data of await db.characters.toArray()) records.push({ data, play: await db.play.get(data.id) });
    });
  }
  const link = document.createElement('a');
  link.download = 'flyby-roster-' + new Date().toISOString().slice(0, 10) + '.json';
  link.href = URL.createObjectURL(new Blob([JSON.stringify({ format: 'flyby-roster-v1', records })], { type: 'application/json' }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Existing characters are never replaced, including on a repeated upload. */
export async function restoreRoster(file) {
  const backup = JSON.parse(await file.text());
  if (backup?.format !== 'flyby-roster-v1' || !Array.isArray(backup.records)) throw new Error('Choose a FlyBy roster backup.');
  const existing = new Set((await request('characters')).map(r => r.data.id));
  let count = 0;
  for (const { data, play } of backup.records) {
    if (!/^[\w-]{1,128}$/.test(data?.id ?? '') || !data?.meta || !Array.isArray(data.classes)) throw new Error('Invalid character in backup.');
    if (existing.has(data.id)) continue;
    await request('characters/' + data.id, 'PUT', { revision: null, data: migrate(data), play });
    existing.add(data.id);
    count++;
  }
  return `Imported ${count} of ${backup.records.length} characters. Existing characters were left unchanged.`;
}
