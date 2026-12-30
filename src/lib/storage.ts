export const STORAGE_SCHEMA_VERSION = 1;
export const STORAGE_SYNC_EVENT = 'kova:storage-sync';

export const STORE_STORAGE_KEYS = {
  cart: 'kova_store_cart_v1',
  wishlist: 'kova_store_wishlist_v1',
  orders: 'kova_store_orders_v1',
  aiEvents: 'kova_store_ai_events_v1',
  cmsUpdatedAt: 'kova_store_cms_updated_v1',
} as const;

export const LEGACY_STORE_STORAGE_KEYS = {
  cart: 'kova_atelier_cart_v3',
  wishlist: 'kova_atelier_wishlist_v3',
  orders: 'kova_atelier_orders_v4',
  aiEvents: 'kova_atelier_ai_events_v1',
} as const;

export const ADMIN_STORAGE_KEYS = {
  snapshot: 'kova_admin_snapshot_v1',
  prefs: 'kova_admin_prefs_v1',
  sessionHint: 'kova_admin_session_hint_v1',
} as const;

interface StorageEnvelope<T> {
  v: number;
  updatedAt: number;
  data: T;
}

export interface StorageSyncDetail {
  key: string;
  updatedAt: number;
}

const FORBIDDEN_KEY_FRAGMENTS = [
  'password',
  'admin_password_hash',
  'auth_secret',
  'session_token',
  'secret',
];

const FORBIDDEN_DATA_FIELDS = new Set([
  'password',
  'passwordhash',
  'admin_password_hash',
  'auth_secret',
  'authsecret',
  'sessiontoken',
  'session_token',
  'secret',
]);

function isForbiddenKey(key: string): boolean {
  const lower = key.toLowerCase();
  return FORBIDDEN_KEY_FRAGMENTS.some((frag) => lower.includes(frag));
}

function stripSensitiveFields<T>(value: T): T {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripSensitiveFields(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_DATA_FIELDS.has(k.toLowerCase())) continue;
    out[k] = stripSensitiveFields(v);
  }
  return out as T;
}

function getLocalStorageSafe(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    const storage = window.localStorage;
    if (!storage) return null;
    return storage;
  } catch {
    return null;
  }
}

export function isStorageAvailable(): boolean {
  const storage = getLocalStorageSafe();
  if (!storage) return false;
  const probeKey = '__kova_storage_probe__';
  try {
    storage.setItem(probeKey, '1');
    storage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export function emitStorageSync(key: string, updatedAt = Date.now()): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    window.dispatchEvent(
      new CustomEvent<StorageSyncDetail>(STORAGE_SYNC_EVENT, {
        detail: { key, updatedAt },
      })
    );
  } catch {
    // Ignore event dispatch errors in restricted environments
  }
}

export interface SafeGetOptions<T> {
  validate?: (value: unknown) => value is T;
  legacyKey?: string;
  schemaVersion?: number;
}

export function safeGetItem<T>(
  key: string,
  fallback: T,
  options?: SafeGetOptions<T>
): T {
  const storage = getLocalStorageSafe();
  if (!storage) return fallback;

  const expectedVersion = options?.schemaVersion ?? STORAGE_SCHEMA_VERSION;
  const validate = options?.validate;

  try {
    const raw = storage.getItem(key);
    if (raw !== null) {
      const parsed: unknown = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        'v' in parsed &&
        'data' in parsed
      ) {
        const envelope = parsed as Partial<StorageEnvelope<unknown>>;
        if (envelope.v !== expectedVersion) {
          // Schema version mismatch: clear stale entry safely rather than crashing
          storage.removeItem(key);
          return fallback;
        }
        if (validate && !validate(envelope.data)) {
          storage.removeItem(key);
          return fallback;
        }
        return envelope.data as T;
      }
      // Accept legacy un-enveloped data only if caller provided a validator that passes
      if (validate && validate(parsed)) {
        return parsed;
      }
      // Corrupted or unexpected format: remove safely and fall back
      storage.removeItem(key);
      return fallback;
    }

    // One-time safe fallback read from legacy unversioned key (migrated on next write)
    if (options?.legacyKey) {
      const legacyRaw = storage.getItem(options.legacyKey);
      if (legacyRaw !== null) {
        const legacyParsed: unknown = JSON.parse(legacyRaw);
        if (!validate || validate(legacyParsed)) {
          return legacyParsed as T;
        }
      }
    }
  } catch {
    // Corrupted JSON or blocked storage: remove broken key if possible and return fallback
    try {
      storage.removeItem(key);
    } catch {
      // Ignore cleanup error
    }
    return fallback;
  }

  return fallback;
}

export interface SafeSetOptions {
  emitEvent?: boolean;
  schemaVersion?: number;
}

export function safeSetItem<T>(
  key: string,
  value: T,
  options?: SafeSetOptions
): boolean {
  if (isForbiddenKey(key)) {
    return false;
  }
  const storage = getLocalStorageSafe();
  if (!storage) return false;

  const updatedAt = Date.now();
  const sanitized = stripSensitiveFields(value);
  const envelope: StorageEnvelope<T> = {
    v: options?.schemaVersion ?? STORAGE_SCHEMA_VERSION,
    updatedAt,
    data: sanitized,
  };

  try {
    storage.setItem(key, JSON.stringify(envelope));
    if (options?.emitEvent !== false) {
      emitStorageSync(key, updatedAt);
    }
    return true;
  } catch {
    // QuotaExceededError or private-browsing denial
    return false;
  }
}

export function safeRemoveItem(key: string, options?: { emitEvent?: boolean }): boolean {
  const storage = getLocalStorageSafe();
  if (!storage) return false;
  try {
    storage.removeItem(key);
    if (options?.emitEvent !== false) {
      emitStorageSync(key, Date.now());
    }
    return true;
  } catch {
    return false;
  }
}

export function hasStorageKeyPrefix(prefix: string): boolean {
  const storage = getLocalStorageSafe();
  if (!storage) return false;
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && key.startsWith(prefix)) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export function subscribeToStorageSync(
  keys: readonly string[],
  onSync: (key: string) => void
): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  const keySet = new Set(keys);

  const handleNativeStorage = (event: StorageEvent) => {
    if (event.key && keySet.has(event.key)) {
      onSync(event.key);
    }
  };

  const handleCustomSync = (event: Event) => {
    const custom = event as CustomEvent<StorageSyncDetail>;
    const key = custom.detail?.key;
    if (key && keySet.has(key)) {
      onSync(key);
    }
  };

  window.addEventListener('storage', handleNativeStorage);
  window.addEventListener(STORAGE_SYNC_EVENT, handleCustomSync);

  return () => {
    window.removeEventListener('storage', handleNativeStorage);
    window.removeEventListener(STORAGE_SYNC_EVENT, handleCustomSync);
  };
}

// Runtime type guards for persisted arrays
export function isArrayOfRecords(value: unknown): value is Record<string, unknown>[] {
  return (
    Array.isArray(value) &&
    value.every((item) => item !== null && typeof item === 'object' && !Array.isArray(item))
  );
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export interface AdminBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  app: 'kova-atelier-admin';
  data: {
    storeConfig?: Record<string, unknown>;
    homepage?: Record<string, unknown> | null;
    siteContent?: Record<string, unknown> | null;
    categories?: Record<string, unknown>[];
    banners?: Record<string, unknown>[];
    shopTheLook?: Record<string, unknown>[];
    coupons?: Record<string, unknown>[];
    products?: Record<string, unknown>[];
  };
}

export function createAdminBackupPayload(data: AdminBackupPayload['data']): AdminBackupPayload {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'kova-atelier-admin',
    data: stripSensitiveFields(data),
  };
}

export function parseAdminBackupPayload(
  rawJson: string
): { ok: true; payload: AdminBackupPayload } | { ok: false; error: string } {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, error: 'Backup file is empty.' };
  }
  if (rawJson.length > 5 * 1024 * 1024) {
    return { ok: false, error: 'Backup file exceeds the 5 MB limit.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Backup file contains invalid JSON.' };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Backup file must be a JSON object.' };
  }
  if (parsed.app !== 'kova-atelier-admin') {
    return { ok: false, error: 'Backup file is not a valid KOVA Atelier admin export.' };
  }
  if (typeof parsed.schemaVersion !== 'number' || parsed.schemaVersion > STORAGE_SCHEMA_VERSION) {
    return { ok: false, error: 'Unsupported backup schema version.' };
  }
  if (!isPlainObject(parsed.data)) {
    return { ok: false, error: 'Backup file is missing its data section.' };
  }

  const rawData = parsed.data;
  const cleanedData: AdminBackupPayload['data'] = {};
  if (isPlainObject(rawData.storeConfig)) {
    cleanedData.storeConfig = stripSensitiveFields(rawData.storeConfig);
  }
  if (isPlainObject(rawData.homepage)) {
    cleanedData.homepage = stripSensitiveFields(rawData.homepage);
  }
  if (isPlainObject(rawData.siteContent)) {
    cleanedData.siteContent = stripSensitiveFields(rawData.siteContent);
  }
  if (isArrayOfRecords(rawData.categories)) {
    cleanedData.categories = stripSensitiveFields(rawData.categories).slice(0, 100);
  }
  if (isArrayOfRecords(rawData.banners)) {
    cleanedData.banners = stripSensitiveFields(rawData.banners).slice(0, 100);
  }
  if (isArrayOfRecords(rawData.shopTheLook)) {
    cleanedData.shopTheLook = stripSensitiveFields(rawData.shopTheLook).slice(0, 100);
  }
  if (isArrayOfRecords(rawData.coupons)) {
    cleanedData.coupons = stripSensitiveFields(rawData.coupons).slice(0, 100);
  }
  if (isArrayOfRecords(rawData.products)) {
    cleanedData.products = stripSensitiveFields(rawData.products).slice(0, 250);
  }

  return {
    ok: true,
    payload: {
      schemaVersion: parsed.schemaVersion,
      exportedAt:
        typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      app: 'kova-atelier-admin',
      data: cleanedData,
    },
  };
}
