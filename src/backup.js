import { validateLedger } from './domain.js';

export const MAX_BACKUP_BYTES = 1024 * 1024;

function checkSize(text) {
  if (typeof text !== 'string') throw new Error('Backup must be JSON text.');
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) throw new Error('Backup exceeds the 1 MiB limit.');
}

export function createBackup(records) {
  const text = JSON.stringify({ version: 1, records: validateLedger(records) }, null, 2);
  checkSize(text);
  return text;
}

export function parseBackup(text, currentRecords) {
  checkSize(text);
  let data;
  try { data = JSON.parse(text); }
  catch { throw new Error('Backup is not valid JSON.'); }
  if (!data || Array.isArray(data) || typeof data !== 'object' || data.version !== 1) {
    throw new Error('Unsupported backup format or version.');
  }
  const incoming = validateLedger(data.records);
  const existing = validateLedger(currentRecords);
  const byId = new Map(existing.map(record => [record.id, record]));
  const merged = [...existing];
  let added = 0, skipped = 0, conflicts = 0;
  for (const record of incoming) {
    const previous = byId.get(record.id);
    if (previous) {
      skipped++;
      if (JSON.stringify(previous) !== JSON.stringify(record)) conflicts++;
    } else {
      merged.push(record);
      byId.set(record.id, record);
      added++;
    }
  }
  return { records: validateLedger(merged), added, skipped, conflicts };
}
