import { openDB, DBSchema } from 'idb';

const DB_NAME = 'AlSaeedPlatformDB';
const DB_VERSION = 1;

export interface OfflineQueueItem {
  id?: number;
  actionType: string;
  payload: any;
  timestamp: string;
  retries?: number;
}

interface AlSaeedDB extends DBSchema {
  students: {
    key: string;
    value: { id: string; [key: string]: any };
  };
  attendance: {
    key: string;
    value: { id: string; [key: string]: any };
  };
  offlineQueue: {
    key: number;
    value: OfflineQueueItem;
  };
}

let dbPromise: ReturnType<typeof openDB<AlSaeedDB>> | null = null;

export function initLocalDb() {
  if (!dbPromise) {
    dbPromise = openDB<AlSaeedDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('students')) {
          db.createObjectStore('students', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('attendance')) {
          db.createObjectStore('attendance', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('offlineQueue')) {
          db.createObjectStore('offlineQueue', { keyPath: 'id', autoIncrement: true });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveStudentsLocally(students: any[]): Promise<void> {
  if (!Array.isArray(students) || students.length === 0) return;

  const validStudents = students.filter((s) => s && typeof s.id === 'string' && s.id.trim() !== '');
  if (validStudents.length === 0) return;

  const db = await initLocalDb();
  const tx = db.transaction('students', 'readwrite');
  for (const student of validStudents) {
    tx.store.put(student);
  }
  await tx.done;
}

export async function getLocalStudents() {
  const db = await initLocalDb();
  return db.getAll('students');
}

export async function queueOfflineAction(actionType: string, payload: any): Promise<void> {
  const db = await initLocalDb();
  await db.add('offlineQueue', {
    actionType,
    payload,
    timestamp: new Date().toISOString(),
    retries: 0,
  });
}

export async function getOfflineQueue(): Promise<OfflineQueueItem[]> {
  const db = await initLocalDb();
  return db.getAll('offlineQueue');
}

export async function removeOfflineQueueItem(id: number): Promise<void> {
  const db = await initLocalDb();
  await db.delete('offlineQueue', id);
}
