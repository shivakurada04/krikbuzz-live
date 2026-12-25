import { BallEvent } from '@/types/cricket';

const DB_NAME = 'krikbuzz-offline-db';
const STORE_NAME = 'match_cache';
const DB_VERSION = 1;

export interface OfflineMatchCache {
  matchId: string;
  lastSeq: number;
  balls: BallEvent[];
  scorecard?: unknown;
  updatedAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'matchId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineCache(entry: OfflineMatchCache): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback to localStorage if IndexedDB is blocked
    try {
      localStorage.setItem(`krikbuzz_offline_${entry.matchId}`, JSON.stringify(entry));
    } catch {
      // ignore
    }
  }
}

export async function loadOfflineCache(matchId: string): Promise<OfflineMatchCache | null> {
  try {
    const db = await openDb();
    const res = await new Promise<OfflineMatchCache | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(matchId);
      req.onsuccess = () => resolve(req.result as OfflineMatchCache | undefined);
      req.onerror = () => reject(req.error);
    });
    if (res) return res;
  } catch {
    // ignore
  }

  try {
    const raw = localStorage.getItem(`krikbuzz_offline_${matchId}`);
    return raw ? (JSON.parse(raw) as OfflineMatchCache) : null;
  } catch {
    return null;
  }
}
