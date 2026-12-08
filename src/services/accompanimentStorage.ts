import { AccompanimentCue } from '../types/worship';

const DB_NAME = 'FreeWorshipAccompanimentDB';
const DB_VERSION = 1;
const STORE_NAME = 'audio_blobs';

interface StoredAccompanimentBlob {
  id: string;
  fileName: string;
  mimeType: string;
  blob: Blob;
  updatedAt: number;
}

function openAccompanimentDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAccompanimentAudio(
  id: string,
  file: Blob,
  fileName: string
): Promise<void> {
  const db = await openAccompanimentDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const record: StoredAccompanimentBlob = {
      id,
      fileName,
      mimeType: file.type || 'audio/mpeg',
      blob: file,
      updatedAt: Date.now(),
    };
    store.put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAccompanimentAudioUrl(
  id: string
): Promise<{ url: string; fileName: string } | null> {
  if (!id) return null;
  try {
    const db = await openAccompanimentDB();
    const record = await new Promise<StoredAccompanimentBlob | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredAccompanimentBlob | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!record || !record.blob) return null;
    return {
      url: URL.createObjectURL(record.blob),
      fileName: record.fileName,
    };
  } catch {
    return null;
  }
}

export async function deleteAccompanimentAudio(id: string): Promise<void> {
  if (!id) return;
  try {
    const db = await openAccompanimentDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

/**
 * Sorts rehearsal cue timestamps ascending and deduplicates rapid double-taps within 0.15s.
 */
export function normalizeAccompanimentCues(cues: AccompanimentCue[]): AccompanimentCue[] {
  if (!Array.isArray(cues) || cues.length === 0) return [];
  const sorted = cues
    .filter((c) => Number.isFinite(c.timeSec) && c.timeSec >= 0 && Number.isInteger(c.slideIndex) && c.slideIndex >= 0)
    .map((c) => ({
      timeSec: Math.round(c.timeSec * 100) / 100,
      slideIndex: c.slideIndex,
    }))
    .sort((a, b) => a.timeSec - b.timeSec);

  const deduped: AccompanimentCue[] = [];
  for (const cue of sorted) {
    const prev = deduped[deduped.length - 1];
    if (prev && Math.abs(cue.timeSec - prev.timeSec) < 0.15) {
      // Keep the later selection if tapped nearly simultaneously
      deduped[deduped.length - 1] = cue;
    } else {
      deduped.push(cue);
    }
  }
  return deduped;
}

/**
 * Returns the latest cue whose timeSec <= currentTimeSec, or null if before the first cue.
 */
export function resolveCueAtTime(
  cues: AccompanimentCue[],
  currentTimeSec: number
): { cueIndex: number; slideIndex: number; timeSec: number } | null {
  if (!Array.isArray(cues) || cues.length === 0) return null;
  let matchedIdx = -1;
  for (let i = 0; i < cues.length; i++) {
    if (cues[i].timeSec <= currentTimeSec + 0.04) {
      matchedIdx = i;
    } else {
      break;
    }
  }
  if (matchedIdx < 0) return null;
  return {
    cueIndex: matchedIdx,
    slideIndex: cues[matchedIdx].slideIndex,
    timeSec: cues[matchedIdx].timeSec,
  };
}

/**
 * Returns the upcoming cue after currentTimeSec and how many seconds remain until it fires.
 */
export function findNextCue(
  cues: AccompanimentCue[],
  currentTimeSec: number
): { cue: AccompanimentCue; secondsRemaining: number } | null {
  if (!Array.isArray(cues) || cues.length === 0) return null;
  for (const cue of cues) {
    if (cue.timeSec > currentTimeSec + 0.04) {
      return {
        cue,
        secondsRemaining: Math.max(0, cue.timeSec - currentTimeSec),
      };
    }
  }
  return null;
}

export function formatAccompanimentTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
