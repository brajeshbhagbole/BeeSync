import { applyRemoteChanges, mediaForInspection, queueItems, setMediaFailed, setMediaUploaded, setQueueResult } from './database';
import { pullServerChanges, pushSyncBatch, uploadInspectionPhoto } from './api';
import type { SyncBatchItem } from './api';

async function uploadInspectionMedia(apiBaseUrl: string, inspectionId: string): Promise<string[]> {
  const media = mediaForInspection(inspectionId);
  const remotePaths: string[] = [];
  for (const item of media) {
    if (item.upload_state === 'UPLOADED' && item.remote_path) {
      remotePaths.push(item.remote_path);
      continue;
    }
    try {
      const path = await uploadInspectionPhoto(apiBaseUrl, item.media_id, item.local_path);
      setMediaUploaded(item.media_id, path);
      remotePaths.push(path);
    } catch (error) {
      setMediaFailed(item.media_id);
      throw error;
    }
  }
  return remotePaths;
}

export async function syncPending(apiBaseUrl: string): Promise<{ synced: number; conflicts: number; failed: number; pulled: number }> {
  const items = queueItems();
  const failedIds = new Set<string>();
  const payloadItems: SyncBatchItem[] = [];
  for (const item of items) {
    const payload = JSON.parse(item.payload) as Record<string, unknown>;
    if (item.record_type === 'inspection') {
      try {
        payload.media = await uploadInspectionMedia(apiBaseUrl, item.record_id);
      } catch {
        setQueueResult(item.client_tx_id, 'FAILED', 'One or more photos could not be uploaded; they will retry individually.');
        failedIds.add(item.client_tx_id);
        continue;
      }
    }
    payloadItems.push({
      client_tx_id: item.client_tx_id,
      record_type: item.record_type,
      record_id: item.record_id,
      operation: item.operation,
      payload,
    });
  }

  const summary = { synced: 0, conflicts: 0, failed: failedIds.size };
  if (payloadItems.length) {
    const results = await pushSyncBatch(apiBaseUrl, payloadItems);

    const returned = new Set<string>();
    for (const result of results) {
      returned.add(result.client_tx_id);
      if (result.status === 'SYNCED') {
        setQueueResult(result.client_tx_id, 'SYNCED');
        summary.synced += 1;
      } else if (result.status === 'CONFLICT') {
        setQueueResult(result.client_tx_id, 'CONFLICT', result.error);
        summary.conflicts += 1;
      } else {
        setQueueResult(result.client_tx_id, 'FAILED', result.error ?? 'Validation failed');
        summary.failed += 1;
      }
    }
    for (const item of items) {
      if (!failedIds.has(item.client_tx_id) && !returned.has(item.client_tx_id)) {
        setQueueResult(item.client_tx_id, 'FAILED', 'Server omitted this transaction result');
        summary.failed += 1;
      }
    }
  }

  const remote = await pullServerChanges(apiBaseUrl);
  const pulled = applyRemoteChanges(remote);
  return { ...summary, pulled };
}
