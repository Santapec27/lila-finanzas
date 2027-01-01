import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import type { LedgerState } from '../types/finance';
import { LEDGER_SCHEMA_VERSION, createInitialState } from '../engine/accounting';

const DB_NAME = 'lila_finanzas_mobile_db';
const DB_VERSION = 1;
const STORE_NAME = 'ledger_kv';
const STATE_KEY = 'ledger_state_v1';
const MIRROR_KEY = 'lila_finanzas_ledger_v1';
const SAVE_DEBOUNCE_MS = 180;

interface PersistedEnvelope {
  schema_version: number;
  updated_at: string;
  state: LedgerState;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let pendingEnvelope: PersistedEnvelope | null = null;

function openIndexedDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function readFromIndexedDB(): Promise<PersistedEnvelope | null> {
  const db = await openIndexedDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as PersistedEnvelope) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIndexedDB(envelope: PersistedEnvelope): Promise<boolean> {
  const db = await openIndexedDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(envelope, STATE_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function readFromMirror(): Promise<PersistedEnvelope | null> {
  try {
    let raw: string | null = null;
    if (Capacitor.isNativePlatform()) {
      const res = await Preferences.get({ key: MIRROR_KEY });
      raw = res.value;
    } else if (typeof localStorage !== 'undefined') {
      raw = localStorage.getItem(MIRROR_KEY);
    }
    if (!raw) return null;
    return JSON.parse(raw) as PersistedEnvelope;
  } catch {
    return null;
  }
}

async function writeToMirror(envelope: PersistedEnvelope): Promise<boolean> {
  try {
    const serialized = JSON.stringify(envelope);
    if (Capacitor.isNativePlatform()) {
      await Preferences.set({ key: MIRROR_KEY, value: serialized });
      return true;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MIRROR_KEY, serialized);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isValidLedgerState(candidate: unknown): candidate is LedgerState {
  if (!candidate || typeof candidate !== 'object') return false;
  const s = candidate as Partial<LedgerState>;
  return (
    typeof s.schema_version === 'number' &&
    s.schema_version === LEDGER_SCHEMA_VERSION &&
    Boolean(s.profile) &&
    typeof s.profile === 'object' &&
    Array.isArray(s.accounts) &&
    Array.isArray(s.categories) &&
    Array.isArray(s.movements) &&
    Array.isArray(s.budgets) &&
    Array.isArray(s.debts) &&
    Array.isArray(s.savings_goals) &&
    Array.isArray(s.recurring_incomes) &&
    Array.isArray(s.recurring_income_occurrences) &&
    Array.isArray(s.fixed_payments) &&
    Array.isArray(s.fixed_payment_occurrences) &&
    Array.isArray(s.month_closures) &&
    Array.isArray(s.account_reconciliations)
  );
}

/**
 * Loads persisted state preferring the freshest valid layer between IndexedDB
 * (primary) and Capacitor Preferences / localStorage (mirror).
 * Returns a clean 100%-empty initial state if nothing valid is stored yet.
 */
export async function loadPersistedState(): Promise<LedgerState> {
  const [idbEnv, mirrorEnv] = await Promise.all([readFromIndexedDB(), readFromMirror()]);

  const idbValid =
    idbEnv && idbEnv.schema_version === LEDGER_SCHEMA_VERSION && isValidLedgerState(idbEnv.state)
      ? idbEnv
      : null;
  const mirrorValid =
    mirrorEnv &&
    mirrorEnv.schema_version === LEDGER_SCHEMA_VERSION &&
    isValidLedgerState(mirrorEnv.state)
      ? mirrorEnv
      : null;

  if (idbValid && mirrorValid) {
    const idbTime = Date.parse(idbValid.updated_at || '') || 0;
    const mirrorTime = Date.parse(mirrorValid.updated_at || '') || 0;
    if (mirrorTime > idbTime) {
      void writeToIndexedDB(mirrorValid);
      return mirrorValid.state;
    }
    return idbValid.state;
  }

  if (idbValid) {
    void writeToMirror(idbValid);
    return idbValid.state;
  }

  if (mirrorValid) {
    void writeToIndexedDB(mirrorValid);
    return mirrorValid.state;
  }

  const fresh = createInitialState();
  await saveStateImmediate(fresh);
  return fresh;
}

export async function saveStateImmediate(state: LedgerState): Promise<void> {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  const envelope: PersistedEnvelope = {
    schema_version: LEDGER_SCHEMA_VERSION,
    updated_at: new Date().toISOString(),
    state,
  };
  pendingEnvelope = null;
  await Promise.all([writeToIndexedDB(envelope), writeToMirror(envelope)]);
}

export function saveStateDebounced(state: LedgerState): void {
  pendingEnvelope = {
    schema_version: LEDGER_SCHEMA_VERSION,
    updated_at: new Date().toISOString(),
    state,
  };
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    const env = pendingEnvelope;
    pendingEnvelope = null;
    debounceTimer = null;
    if (env) {
      void Promise.all([writeToIndexedDB(env), writeToMirror(env)]);
    }
  }, SAVE_DEBOUNCE_MS);
}

export async function flushPendingSave(): Promise<void> {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (pendingEnvelope) {
    const env = pendingEnvelope;
    pendingEnvelope = null;
    await Promise.all([writeToIndexedDB(env), writeToMirror(env)]);
  }
}

export async function clearAllPersistedData(): Promise<LedgerState> {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  pendingEnvelope = null;
  const fresh = createInitialState();
  await saveStateImmediate(fresh);
  return fresh;
}
