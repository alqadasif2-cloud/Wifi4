import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Unsubscribe,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  BackupRecord,
  InstalledAppItem,
  NetworkKind,
  PresenceInfo,
  SectionKey,
  buildTxtContent,
  formatAppLine,
  parseAppLine,
  recordToLine,
} from './types/backup';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const FIREBASE_PROJECT_INFO = {
  projectId: firebaseConfig.projectId,
  databaseId: firebaseConfig.firestoreDatabaseId,
  authDomain: firebaseConfig.authDomain,
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export const DEFAULT_USERNAME = 'eslam';
const USERNAME_STORAGE_KEY = 'backup_single_username';

export function getSavedUsername(): string {
  try {
    const saved = window.localStorage.getItem(USERNAME_STORAGE_KEY)?.trim();
    if (saved) return saved;
    window.localStorage.setItem(USERNAME_STORAGE_KEY, DEFAULT_USERNAME);
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_USERNAME;
}

export function saveUsername(username: string): string {
  const clean = username.trim() || DEFAULT_USERNAME;
  try {
    window.localStorage.setItem(USERNAME_STORAGE_KEY, clean);
  } catch {
    // Ignore storage errors
  }
  return clean;
}

export function displayUsernameOf(user: User | null): string {
  if (!user) return getSavedUsername();
  return getSavedUsername() || user.displayName || user.email?.split('@')[0] || user.uid;
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
}

export function usernameToEmail(username: string): string {
  const clean = normalizeUsername(username);
  if (!clean) {
    throw new Error('اسم المستخدم يجب أن يحتوي على أحرف أو أرقام إنجليزية');
  }
  return `${clean}@backup.app`;
}

const PHONE_STORAGE_KEY = 'backup_single_phone';

export function getSavedPhone(): string {
  try {
    return window.localStorage.getItem(PHONE_STORAGE_KEY)?.trim() || '';
  } catch {
    return '';
  }
}

export function saveLocalPhone(phoneNumber: string): string {
  const clean = phoneNumber.trim().slice(0, 32);
  try {
    if (clean) {
      window.localStorage.setItem(PHONE_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(PHONE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  return clean;
}

export async function fetchMyProfilePhone(uid: string): Promise<string> {
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    if (!snap.exists()) return '';
    const raw = snap.data().phoneNumber;
    return typeof raw === 'string' ? raw.trim().slice(0, 32) : '';
  } catch {
    return '';
  }
}

export async function syncUserProfile(
  uid: string,
  username: string,
  phoneNumber = '',
  _isCreate = false
): Promise<{ ok: boolean; error: string | null; phoneNumber: string }> {
  const safeName = (username.trim() || 'user').slice(0, 64);
  const incomingPhone = phoneNumber.trim().slice(0, 32);
  const ref = doc(db, 'profiles', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const createdPhone = incomingPhone || getSavedPhone().slice(0, 32);
      await setDoc(ref, {
        uid,
        username: safeName,
        phoneNumber: createdPhone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (createdPhone) saveLocalPhone(createdPhone);
      return { ok: true, error: null, phoneNumber: createdPhone };
    }

    const data = snap.data();
    const existingPhone =
      typeof data.phoneNumber === 'string' ? data.phoneNumber.trim().slice(0, 32) : '';
    const existingName =
      typeof data.username === 'string' ? data.username.trim().slice(0, 64) : safeName;
    const nextPhone = existingPhone || incomingPhone;
    const nextName = safeName !== 'user' ? safeName : existingName || safeName;

    if (nextPhone !== existingPhone || nextName !== existingName) {
      await updateDoc(ref, {
        username: nextName,
        phoneNumber: nextPhone,
        updatedAt: serverTimestamp(),
      });
    }
    if (nextPhone) saveLocalPhone(nextPhone);
    return { ok: true, error: null, phoneNumber: nextPhone };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      phoneNumber: incomingPhone,
    };
  }
}

export function deriveUsernameAccessKey(username: string): string {
  const clean = normalizeUsername(username);
  if (!clean) {
    throw new Error('اسم المستخدم يجب أن يحتوي على أحرف أو أرقام إنجليزية');
  }
  const input = `backup-user-only:${clean}`;
  let h1 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193) >>> 0;
  }
  let h2 = 0x9e3779b9;
  for (let i = input.length - 1; i >= 0; i--) {
    h2 ^= input.charCodeAt(i);
    h2 = Math.imul(h2, 0x01000193) >>> 0;
  }
  const p1 = h1.toString(16).padStart(8, '0');
  const p2 = h2.toString(16).padStart(8, '0');
  return `u_${p1}${p2}`;
}

export async function loginWithUsernameOnly(
  username: string
): Promise<{ user: User; phoneNumber: string }> {
  const email = usernameToEmail(username);
  const accessKey = deriveUsernameAccessKey(username);
  const cleanName = username.trim();

  // Clear stale cached phone from a previous account before signing in
  saveLocalPhone('');
  const res = await signInWithEmailAndPassword(auth, email, accessKey);
  saveUsername(cleanName);
  const syncRes = await syncUserProfile(res.user.uid, cleanName, '', false);
  return { user: res.user, phoneNumber: syncRes.phoneNumber };
}

export async function registerWithUsernameAndPhone(
  username: string,
  phoneNumber: string
): Promise<{ user: User; profileSynced: boolean; syncError: string | null; phoneNumber: string }> {
  const email = usernameToEmail(username);
  const accessKey = deriveUsernameAccessKey(username);
  const cleanName = username.trim();
  const cleanPhone = phoneNumber.trim().slice(0, 32);
  if (!cleanPhone || !/[0-9٠-٩]/.test(cleanPhone)) {
    throw new Error('يرجى إدخال رقم الهاتف أولاً لإنشاء الحساب');
  }

  // Store phone locally BEFORE creating Auth user so onAuthStateChanged never writes an empty phone
  saveLocalPhone(cleanPhone);
  saveUsername(cleanName);
  let res;
  try {
    res = await createUserWithEmailAndPassword(auth, email, accessKey);
  } catch (err) {
    saveLocalPhone('');
    throw err;
  }
  const syncRes = await syncUserProfile(res.user.uid, cleanName, cleanPhone, true);
  return {
    user: res.user,
    profileSynced: syncRes.ok,
    syncError: syncRes.error,
    phoneNumber: syncRes.phoneNumber || cleanPhone,
  };
}

export async function signInWithUsernameOnly(
  username: string
): Promise<{ user: User; created: boolean }> {
  const { user } = await loginWithUsernameOnly(username);
  return { user, created: false };
}

export async function signInWithUsernamePassword(
  username: string,
  password: string,
  createAccount = false,
  phoneNumber = ''
): Promise<User> {
  const email = usernameToEmail(username);
  const res = createAccount
    ? await createUserWithEmailAndPassword(auth, email, password)
    : await signInWithEmailAndPassword(auth, email, password);
  const cleanName = username.trim();
  saveUsername(cleanName);
  if (createAccount) {
    await submitRegistrationRequest(res.user.uid, cleanName, phoneNumber);
  }
  return res.user;
}

export async function signInWithGoogle(): Promise<User> {
  // Clear stale cached phone from a previous local user before signing in with Google
  saveLocalPhone('');
  const result = await signInWithPopup(auth, googleProvider);
  const u = result.user;
  const fallbackName = u.displayName || u.email?.split('@')[0] || u.uid.slice(0, 12);
  await syncUserProfile(u.uid, fallbackName, '', false);
  return u;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export interface MetaStateDoc {
  uid: string;
  epoch: number;
  parts: {
    calls: number;
    sms: number;
    contacts: number;
  };
}

export function parseLineToRecord(section: SectionKey, line: string, id: string): BackupRecord | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;
  if (section === 'sms') {
    const p = trimmed.split(' | ');
    if (p.length < 4) return null;
    if (p.length >= 5) {
      return {
        id,
        section: 'sms',
        date: p[0],
        kind: p[1],
        a: p[2],
        c: p[3],
        b: p.slice(4).join(' | '),
      };
    }
    return {
      id,
      section: 'sms',
      date: p[0],
      kind: p[1],
      a: p[2],
      b: p[3],
      c: '',
    };
  }
  if (section === 'calls') {
    const p = trimmed.split(' | ');
    if (p.length < 5) return null;
    return {
      id,
      section: 'calls',
      date: p[0],
      kind: p[1],
      a: p[2],
      b: p[3],
      c: p[4],
      d: p.length >= 6 ? p.slice(5).join(' | ') : '',
    };
  }
  const p = trimmed.split(' | ');
  if (p.length < 2) return null;
  return {
    id,
    section: 'contacts',
    date: '',
    kind: '',
    a: p[0],
    b: p.slice(1).join(' | '),
    c: '',
  };
}

export async function uploadInitialEpoch(
  uid: string,
  epoch: number,
  records: BackupRecord[]
): Promise<MetaStateDoc> {
  const sections: SectionKey[] = ['calls', 'sms', 'contacts'];
  const parts = { calls: 0, sms: 0, contacts: 0 };
  const batch = writeBatch(db);

  for (const s of sections) {
    const text = buildTxtContent(records, s);
    const boundedText = text.slice(0, 899000);
    if (boundedText.length > 0) {
      parts[s] = 1;
      const chunkId = `${epoch}_${s}_0`;
      const chunkRef = doc(db, 'users', uid, 'files', chunkId);
      batch.set(chunkRef, {
        uid,
        epoch,
        section: s,
        partIndex: 0,
        text: boundedText,
        createdAt: serverTimestamp(),
      });
    } else {
      parts[s] = 0;
    }
  }

  const metaRef = doc(db, 'users', uid, 'meta', 'state');
  batch.set(metaRef, {
    uid,
    epoch,
    parts,
    updatedAt: serverTimestamp(),
  });

  const path = `users/${uid}/meta/state`;
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return { uid, epoch, parts };
}

export async function pushIncrementalUpdate(
  uid: string,
  epoch: number,
  record: BackupRecord
): Promise<string> {
  const safeId = `upd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `users/${uid}/updates/${safeId}`;
  const line = recordToLine(record).slice(0, 4096);
  try {
    await setDoc(doc(db, 'users', uid, 'updates', safeId), {
      uid,
      epoch,
      section: record.section,
      line,
      ts: Date.now(),
      createdAt: serverTimestamp(),
    });
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadInitialFilesForEpoch(
  uid: string,
  epoch: number,
  parts: { calls: number; sms: number; contacts: number }
): Promise<BackupRecord[]> {
  const sections: SectionKey[] = ['calls', 'sms', 'contacts'];
  const out: BackupRecord[] = [];

  for (const s of sections) {
    const count = Math.min(parts[s] || 0, 50);
    let combined = '';
    for (let i = 0; i < count; i++) {
      const chunkId = `${epoch}_${s}_${i}`;
      const path = `users/${uid}/files/${chunkId}`;
      try {
        const snap = await getDoc(doc(db, 'users', uid, 'files', chunkId));
        if (snap.exists()) {
          const t = snap.data().text;
          if (typeof t === 'string') {
            combined += t;
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }

    const lines = combined.split('\n');
    lines.forEach((line, idx) => {
      const rec = parseLineToRecord(s, line, `file-${epoch}-${s}-${idx}`);
      if (rec) out.push(rec);
    });
  }

  return out;
}

export function subscribeBackupMeta(
  uid: string,
  onState: (meta: MetaStateDoc | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/meta/state`;
  const ref = doc(db, 'users', uid, 'meta', 'state');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onState(null);
        return;
      }
      const d = snap.data();
      const rawParts = (d.parts || {}) as Record<string, unknown>;
      onState({
        uid: String(d.uid || uid),
        epoch: Number(d.epoch || 1),
        parts: {
          calls: Number(rawParts.calls || 0),
          sms: Number(rawParts.sms || 0),
          contacts: Number(rawParts.contacts || 0),
        },
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeBackupUpdates(
  uid: string,
  epoch: number,
  onUpdates: (records: BackupRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/updates`;
  const q = query(
    collection(db, 'users', uid, 'updates'),
    where('uid', '==', uid),
    limit(1000)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: Array<{ ts: number; rec: BackupRecord }> = [];
      snap.docs.forEach((d) => {
        const data = d.data();
        if (Number(data.epoch) !== epoch) return;
        const section = data.section as SectionKey;
        const line = data.line;
        if (
          (section === 'calls' || section === 'sms' || section === 'contacts') &&
          typeof line === 'string'
        ) {
          const rec = parseLineToRecord(section, line, d.id);
          if (rec) {
            items.push({ ts: Number(data.ts || 0), rec });
          }
        }
      });
      items.sort((x, y) => x.ts - y.ts);
      onUpdates(items.map((x) => x.rec));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function syncPresence(
  uid: string,
  online: boolean,
  networkType: NetworkKind,
  appsCount: number
): Promise<void> {
  const safeCount = Math.max(0, Math.min(2000, Math.floor(appsCount)));
  const safeNet: NetworkKind =
    networkType === 'wifi' || networkType === 'cellular' || networkType === 'offline'
      ? networkType
      : 'unknown';
  await setDoc(doc(db, 'users', uid, 'meta', 'presence'), {
    uid,
    online,
    lastSeen: serverTimestamp(),
    networkType: safeNet,
    appsCount: safeCount,
  });
}

export async function syncInstalledApps(
  uid: string,
  apps: InstalledAppItem[]
): Promise<number> {
  const unique = new Map<string, string>();
  for (const app of apps) {
    const line = formatAppLine(app).slice(0, 240);
    if (!line) continue;
    const key = (app.packageName || app.name).toLowerCase();
    if (!unique.has(key)) unique.set(key, line);
    if (unique.size >= 1000) break;
  }
  const items = Array.from(unique.values()).sort((a, b) => a.localeCompare(b, 'ar'));
  await setDoc(doc(db, 'users', uid, 'meta', 'apps'), {
    uid,
    count: items.length,
    items,
    updatedAt: serverTimestamp(),
  });
  return items.length;
}

export function subscribeUserPresence(
  uid: string,
  onData: (presence: PresenceInfo | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid, 'meta', 'presence'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      const rawNet = d.networkType;
      const networkType: NetworkKind =
        rawNet === 'wifi' || rawNet === 'cellular' || rawNet === 'offline' ? rawNet : 'unknown';
      const ts = d.lastSeen?.toMillis?.() ?? 0;
      onData({
        online: Boolean(d.online),
        lastSeenMs: typeof ts === 'number' ? ts : 0,
        networkType,
        appsCount: Math.max(0, Number(d.appsCount || 0)),
      });
    },
    (error) => {
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export function subscribeUserApps(
  uid: string,
  onData: (apps: InstalledAppItem[], updatedAtMs: number) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid, 'meta', 'apps'),
    (snap) => {
      if (!snap.exists()) {
        onData([], 0);
        return;
      }
      const d = snap.data();
      const rawItems = Array.isArray(d.items) ? d.items : [];
      const parsed: InstalledAppItem[] = [];
      for (const item of rawItems) {
        if (typeof item === 'string') {
          const app = parseAppLine(item);
          if (app) parsed.push(app);
        }
      }
      parsed.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
      const ts = d.updatedAt?.toMillis?.() ?? 0;
      onData(parsed, typeof ts === 'number' ? ts : 0);
    },
    (error) => {
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export async function clearUserBackup(uid: string): Promise<void> {
  const filesPath = `users/${uid}/files`;
  const updatesPath = `users/${uid}/updates`;
  const metaPath = `users/${uid}/meta/state`;

  try {
    const filesSnap = await getDocs(
      query(collection(db, 'users', uid, 'files'), where('uid', '==', uid), limit(100))
    );
    const updatesSnap = await getDocs(
      query(collection(db, 'users', uid, 'updates'), where('uid', '==', uid), limit(100))
    );

    const batch = writeBatch(db);
    filesSnap.docs.forEach((d) => batch.delete(d.ref));
    updatesSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${filesPath} / ${updatesPath}`);
  }

  try {
    await deleteDoc(doc(db, 'users', uid, 'meta', 'state'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, metaPath);
  }
}

export const OWNER_UID = 'uRVaOWcCLOcm8eWQNolPjryhvco2';
const BOOTSTRAP_ADMIN_EMAIL = 'lat53312@gmail.com';

export interface UserProfile {
  uid: string;
  username: string;
  phoneNumber: string;
  createdAtMs: number;
}

export async function checkIsAdmin(user: User | null): Promise<{ isAdmin: boolean; error: string | null }> {
  if (!user) return { isAdmin: false, error: null };
  if (user.uid === OWNER_UID) return { isAdmin: true, error: null };
  if (user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified) {
    return { isAdmin: true, error: null };
  }
  try {
    const snap = await getDocFromServer(doc(db, 'admins', user.uid));
    return { isAdmin: snap.exists(), error: null };
  } catch (err) {
    return {
      isAdmin: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function subscribeUserProfiles(
  onUsers: (users: UserProfile[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(collection(db, 'profiles'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: UserProfile[] = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt?.toMillis?.() ?? 0;
        return {
          uid: String(data.uid || d.id),
          username: String(data.username || '—').trim() || '—',
          phoneNumber: String(data.phoneNumber || '').trim(),
          createdAtMs: typeof ts === 'number' ? ts : 0,
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUsers(list);
    },
    (error) => {
      onError(error instanceof Error ? error.message : String(error));
    }
  );
}

export async function findUserProfileByUsernameOrUid(
  raw: string,
  cached: UserProfile[]
): Promise<UserProfile | null> {
  const clean = raw.trim();
  if (!clean) return null;
  const local = cached.find(
    (u) => u.username.toLowerCase() === clean.toLowerCase() || u.uid === clean
  );
  if (local) return local;

  const snap = await getDocs(
    query(collection(db, 'profiles'), where('username', '==', clean), limit(1))
  );
  if (!snap.empty) {
    const d = snap.docs[0];
    const data = d.data();
    return {
      uid: String(data.uid || d.id),
      username: String(data.username || clean).trim() || clean,
      phoneNumber: String(data.phoneNumber || '').trim(),
      createdAtMs: data.createdAt?.toMillis?.() ?? 0,
    };
  }

  if (/^[a-zA-Z0-9_-]{1,128}$/.test(clean)) {
    const byId = await getDoc(doc(db, 'profiles', clean));
    if (byId.exists()) {
      const data = byId.data();
      return {
        uid: String(data.uid || byId.id),
        username: String(data.username || clean).trim() || clean,
        phoneNumber: String(data.phoneNumber || '').trim(),
        createdAtMs: data.createdAt?.toMillis?.() ?? 0,
      };
    }
    const metaSnap = await getDoc(doc(db, 'users', clean, 'meta', 'state'));
    if (metaSnap.exists()) {
      return {
        uid: clean,
        username: clean,
        phoneNumber: '',
        createdAtMs: 0,
      };
    }
  }
  return null;
}

export async function deleteUserProfileAndData(uid: string): Promise<void> {
  const deleteSub = async (sub: 'files' | 'updates') => {
    while (true) {
      const snap = await getDocs(query(collection(db, 'users', uid, sub), limit(300)));
      if (snap.empty) break;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      if (snap.size < 300) break;
    }
  };
  await deleteSub('files');
  await deleteSub('updates');
  await deleteDoc(doc(db, 'users', uid, 'meta', 'state')).catch(() => undefined);
  await deleteDoc(doc(db, 'users', uid, 'meta', 'presence')).catch(() => undefined);
  await deleteDoc(doc(db, 'users', uid, 'meta', 'apps')).catch(() => undefined);
  await deleteDoc(doc(db, 'profiles', uid));
}

export interface ServerUsersResult {
  users: UserProfile[];
  error: string | null;
  code: string | null;
}

export async function fetchAllAuthUsersViaServer(user: User): Promise<ServerUsersResult> {
  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/admin/users', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const payload = (await res.json().catch(() => ({}))) as {
      users?: UserProfile[];
      error?: string;
      code?: string;
    };
    if (!res.ok) {
      return {
        users: [],
        error: payload.error || `HTTP ${res.status}`,
        code: payload.code || null,
      };
    }
    return {
      users: Array.isArray(payload.users) ? payload.users : [],
      error: null,
      code: null,
    };
  } catch (err) {
    return {
      users: [],
      error: err instanceof Error ? err.message : String(err),
      code: 'NETWORK_ERROR',
    };
  }
}

export async function impersonateUserViaServer(
  adminUser: User,
  targetUid: string
): Promise<{ ok: boolean; username: string | null; error: string | null; code: string | null }> {
  try {
    const token = await adminUser.getIdToken();
    const res = await fetch('/api/admin/impersonate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ uid: targetUid }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      customToken?: string;
      username?: string;
      error?: string;
      code?: string;
    };
    if (!res.ok || !payload.customToken) {
      return {
        ok: false,
        username: null,
        error: payload.error || `HTTP ${res.status}`,
        code: payload.code || null,
      };
    }
    saveLocalPhone('');
    await signInWithCustomToken(auth, payload.customToken);
    if (payload.username) saveUsername(payload.username);
    return { ok: true, username: payload.username || null, error: null, code: null };
  } catch (err) {
    return {
      ok: false,
      username: null,
      error: err instanceof Error ? err.message : String(err),
      code: 'NETWORK_ERROR',
    };
  }
}

export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'none';

export interface RegistrationRequest {
  uid: string;
  username: string;
  phoneNumber: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAtMs: number;
}

export async function submitRegistrationRequest(
  uid: string,
  username: string,
  phoneNumber: string
): Promise<{ ok: boolean; error: string | null }> {
  const safeName = (username.trim() || 'user').slice(0, 64);
  const safePhone = phoneNumber.trim().slice(0, 32);
  try {
    await setDoc(doc(db, 'registrationRequests', uid), {
      uid,
      username: safeName,
      phoneNumber: safePhone,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, error: null };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function subscribeMyRegistrationRequest(
  uid: string,
  onStatus: (status: RegistrationStatus) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'registrationRequests', uid),
    (snap) => {
      if (!snap.exists()) {
        onStatus('none');
        return;
      }
      const s = snap.data().status;
      if (s === 'pending' || s === 'approved' || s === 'rejected') {
        onStatus(s);
      } else {
        onStatus('none');
      }
    },
    (error) => {
      onError?.(error instanceof Error ? error.message : String(error));
      onStatus('none');
    }
  );
}

export function subscribeRegistrationRequests(
  onList: (requests: RegistrationRequest[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(collection(db, 'registrationRequests'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: RegistrationRequest[] = snap.docs.map((d) => {
        const data = d.data();
        const rawStatus = data.status;
        const status: 'pending' | 'approved' | 'rejected' =
          rawStatus === 'approved' || rawStatus === 'rejected' ? rawStatus : 'pending';
        const ts = data.createdAt?.toMillis?.() ?? 0;
        return {
          uid: String(data.uid || d.id),
          username: String(data.username || '—').trim() || '—',
          phoneNumber: String(data.phoneNumber || '').trim(),
          status,
          createdAtMs: typeof ts === 'number' ? ts : 0,
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onList(list);
    },
    (error) => {
      onError(error instanceof Error ? error.message : String(error));
    }
  );
}

export async function decideRegistrationRequest(
  req: RegistrationRequest,
  decision: 'approved' | 'rejected'
): Promise<void> {
  const reqRef = doc(db, 'registrationRequests', req.uid);
  if (decision === 'rejected') {
    await updateDoc(reqRef, {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
    return;
  }
  const profileRef = doc(db, 'profiles', req.uid);
  const existingProfile = await getDoc(profileRef);
  const batch = writeBatch(db);
  batch.update(reqRef, {
    status: 'approved',
    updatedAt: serverTimestamp(),
  });
  if (existingProfile.exists()) {
    batch.update(profileRef, {
      username: req.username.slice(0, 64),
      phoneNumber: req.phoneNumber.slice(0, 32),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(profileRef, {
      uid: req.uid,
      username: req.username.slice(0, 64),
      phoneNumber: req.phoneNumber.slice(0, 32),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}
