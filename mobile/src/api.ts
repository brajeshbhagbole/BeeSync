import type { RemoteChanges } from './database';

export type SyncBatchItem = {
  client_tx_id: string;
  record_type: string;
  record_id: string;
  operation: string;
  payload: Record<string, unknown>;
};

export type BatchResult = {
  client_tx_id: string;
  status: 'SYNCED' | 'CONFLICT' | 'VALIDATION_ERROR';
  error?: string;
  server_version?: number;
};

const urlFor = (baseUrl: string, path: string) => `${baseUrl.replace(/\/$/, '')}${path}`;

export async function uploadInspectionPhoto(baseUrl: string, mediaId: string, localPath: string): Promise<string> {
  const form = new FormData();
  form.append('media_id', mediaId);
  form.append('photo', {
    uri: localPath,
    name: `${mediaId}.jpg`,
    type: 'image/jpeg',
  } as unknown as Blob);

  const response = await fetch(urlFor(baseUrl, '/api/media'), { method: 'POST', body: form });
  if (!response.ok) throw new Error(`Photo upload returned HTTP ${response.status}`);

  const body = await response.json() as { path?: string };
  if (!body.path) throw new Error('Photo upload response did not include a file path');
  return body.path;
}

export async function pushSyncBatch(baseUrl: string, items: SyncBatchItem[]): Promise<BatchResult[]> {
  const response = await fetch(urlFor(baseUrl, '/api/sync/batch'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ technician_id: 'field-tech-01', items }),
  });
  if (!response.ok) throw new Error(`Sync server returned HTTP ${response.status}`);

  const body = await response.json() as { results?: BatchResult[] };
  if (!Array.isArray(body.results)) throw new Error('Sync response did not include per-item results');
  return body.results;
}

export async function pullServerChanges(baseUrl: string): Promise<RemoteChanges> {
  const response = await fetch(urlFor(baseUrl, '/api/sync/pull'));
  if (!response.ok) throw new Error(`Could not download server data (HTTP ${response.status})`);
  return await response.json() as RemoteChanges;
}
