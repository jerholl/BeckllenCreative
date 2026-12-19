/**
 * MediaStorageAdapter keeps large binary assets (Fade In PDFs, storyboard reference PNGs)
 * out of localStorage so the structured sync layer stays fast and portable.
 * Replace IndexedDbMediaStorage with an S3 / R2 / Supabase Storage adapter later.
 */
export interface MediaBlobRecord {
  key: string;
  mimeType: string;
  fileName: string;
  blob: Blob;
  updatedAt: string;
}

export interface MediaStorageAdapter {
  put(record: MediaBlobRecord): Promise<void>;
  get(key: string): Promise<MediaBlobRecord | null>;
  delete(key: string): Promise<void>;
}

const DB_NAME = 'beckllen-crew-media-v1';
const STORE_NAME = 'media-blobs';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export class IndexedDbMediaStorage implements MediaStorageAdapter {
  private memoryFallback = new Map<string, MediaBlobRecord>();

  async put(record: MediaBlobRecord): Promise<void> {
    this.memoryFallback.set(record.key, record);
    if (typeof indexedDB === 'undefined') return;
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async get(key: string): Promise<MediaBlobRecord | null> {
    if (typeof indexedDB === 'undefined') {
      return this.memoryFallback.get(key) ?? null;
    }
    const db = await openMediaDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as MediaBlobRecord | undefined) ?? this.memoryFallback.get(key) ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  async delete(key: string): Promise<void> {
    this.memoryFallback.delete(key);
    if (typeof indexedDB === 'undefined') return;
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

export const mediaStorage: MediaStorageAdapter = new IndexedDbMediaStorage();
