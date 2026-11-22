import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../auth/firebase';

// The only file that talks to Firestore, like internal/cloudsync/remote.go.

// One document of users/<uid>/files. A deleted note stays as a tombstone.
export type RemoteDoc = {
  // Hex SHA-256 of `path`.
  id: string;
  path: string;
  content: string;
  // Goes up by one on every write, from any device.
  rev: number;
  deleted: boolean;
  deviceId: string;
  updatedAtMs: number;
};

// `rev` must be the stored revision plus one, or the security rules reject the write.
export type DocWrite = { path: string; rev: number } & (
  | { content: string }
  | { deleted: true }
);

// Same cap as MAX_CONTENT_BYTES on the desktop.
const MAX_CONTENT_BYTES = 900 * 1024;
// A rename is two writes, so an even size keeps each pair in one batch.
const BATCH_SIZE = 400;
const DEVICE_ID_KEY = 'bytebook.deviceId';

const files = (uid: string) => collection(db, 'users', uid, 'files');

const sha256 = (value: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);

// This install's random id, created on first use.
export async function loadDeviceId() {
  const stored = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (stored) return stored;
  const created = Crypto.randomUUID();
  await AsyncStorage.setItem(DEVICE_ID_KEY, created);
  return created;
}

// Calls onDocs with every document now and after each change, local writes included.
// Returns the function that stops listening.
export function subscribeToFiles({
  uid,
  onDocs,
  onError,
}: {
  uid: string;
  onDocs: (docs: RemoteDoc[]) => void;
  onError: (error: Error) => void;
}) {
  return onSnapshot(
    files(uid),
    (snapshot) => {
      onDocs(
        snapshot.docs.map((entry) => {
          // A write not yet acknowledged has no server time; estimate it.
          const data = entry.data({ serverTimestamps: 'estimate' });
          return {
            id: entry.id,
            path: data.path,
            content: data.content ?? '',
            rev: data.rev,
            deleted: data.deleted === true,
            deviceId: data.deviceId,
            updatedAtMs: data.updatedAt?.toMillis() ?? Date.now(),
          };
        })
      );
    },
    onError
  );
}

// True when the rules rejected a write, which is how a stale `rev` surfaces.
export function isStale(error: unknown) {
  return (error as { code?: string }).code === 'permission-denied';
}

// Writes in order, a batch at a time. Resolves once the server has accepted
// them, and rejects for a stale `rev` or a note over the size cap.
export async function writeDocs({
  uid,
  writes,
}: {
  uid: string;
  writes: DocWrite[];
}) {
  const deviceId = await loadDeviceId();
  const prepared = await Promise.all(
    writes.map(async (write) => {
      const base = {
        path: write.path,
        kind: 'note',
        rev: write.rev,
        deviceId,
        updatedAt: serverTimestamp(),
      };
      const ref = doc(files(uid), await sha256(write.path));
      if ('deleted' in write) {
        return { ref, data: { ...base, contentHash: '', deleted: true } };
      }
      if (new TextEncoder().encode(write.content).length > MAX_CONTENT_BYTES) {
        throw new Error(`${write.path} is too large to sync`);
      }
      return {
        ref,
        data: {
          ...base,
          // The desktop omits an empty content field.
          ...(write.content ? { content: write.content } : {}),
          contentHash: await sha256(write.content),
          deleted: false,
        },
      };
    })
  );
  for (let start = 0; start < prepared.length; start += BATCH_SIZE) {
    const batch = writeBatch(db);
    for (const { ref, data } of prepared.slice(start, start + BATCH_SIZE)) {
      batch.set(ref, data);
    }
    await batch.commit();
  }
}
