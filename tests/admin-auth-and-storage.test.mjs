import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Bundle server/adminAuth.ts and src/lib/storage.ts into temporary ESM modules using esbuild
// so this test runs cleanly under standard Node.js without requiring tsx or mutating src/.
const tmpDir = path.resolve(process.cwd(), '.kova-test-tmp');
fs.mkdirSync(tmpDir, { recursive: true });

function bundleTs(entry, outName) {
  const outPath = path.join(tmpDir, outName);
  execFileSync(
    'npx',
    [
      'esbuild',
      entry,
      '--platform=node',
      '--bundle',
      '--format=esm',
      '--packages=external',
      `--outfile=${outPath}`,
    ],
    { stdio: 'pipe' }
  );
  return outPath;
}

let passed = 0;
function ok(name) {
  passed += 1;
  console.log(`PASS: ${name}`);
}

try {
  process.env.VERCEL = '1';
  process.env.VERCEL_ENV = 'production';

  const authBundle = bundleTs('server/adminAuth.ts', 'adminAuth.mjs');
  const storageBundle = bundleTs('src/lib/storage.ts', 'storage.mjs');

  const auth = await import(authBundle);
  const storage = await import(storageBundle);

  const testEmail = 'admin-verify@kova.test';
  const testPass = 'StrongVerifyPass2026!';

  // 1. scrypt hash verification (including wrapping quotes & whitespace)
  const scryptHash = auth.hashPasswordScrypt(testPass);
  assert.equal(auth.verifyPasswordHash(testPass, scryptHash), true);
  assert.equal(auth.verifyPasswordHash('WrongPass123!', scryptHash), false);
  process.env.ADMIN_EMAIL = `  "${testEmail}"  `;
  process.env.ADMIN_PASSWORD_HASH = `  "${scryptHash}"  `;
  process.env.AUTH_SECRET = `  '${crypto.randomBytes(24).toString('hex')}'  `;
  assert.equal(auth.getEnvPasswordStatus(), 'valid_scrypt');
  assert.equal(auth.getAuthConfigDiagnostic(), null);
  assert.equal(auth.verifyAdminCredentials(testEmail, testPass).ok, true);
  assert.equal(auth.verifyAdminCredentials(testEmail, 'WrongPass123!').code, 'WRONG_CREDENTIALS');
  ok('Valid scrypt hash passes with wrapping quotes and rejects wrong password');

  // 2. bcrypt ($2a$, $2b$, $2y$) hash verification
  const bcrypt2b = bcrypt.hashSync(testPass, 10);
  const bcrypt2a = `$2a$${bcrypt2b.slice(4)}`;
  const bcrypt2y = `$2y$${bcrypt2b.slice(4)}`;
  for (const [label, h] of [
    ['$2b$', bcrypt2b],
    ['$2a$', bcrypt2a],
    ['$2y$', bcrypt2y],
  ]) {
    process.env.ADMIN_PASSWORD_HASH = h;
    assert.equal(auth.getEnvPasswordStatus(), 'valid_bcrypt', `${label} should be valid_bcrypt`);
    assert.equal(auth.verifyPasswordHash(testPass, h), true, `${label} should match`);
    assert.equal(auth.verifyPasswordHash('WrongPass123!', h), false, `${label} should reject wrong`);
    assert.equal(auth.verifyAdminCredentials(testEmail, testPass).ok, true);
  }
  ok('Valid bcrypt ($2a$, $2b$, $2y$) hashes pass and reject wrong passwords');

  // 3. Plain-text and malformed hashes rejected with MALFORMED_PASSWORD_HASH
  for (const bad of ['plain-text-password', 'scrypt$bad', '$2b$10$short', 'md5$abc123']) {
    process.env.ADMIN_PASSWORD_HASH = bad;
    assert.equal(auth.getEnvPasswordStatus(), 'invalid_format');
    const diag = auth.getAuthConfigDiagnostic();
    assert.equal(diag?.code, 'MALFORMED_PASSWORD_HASH');
    assert.equal(diag?.message.includes(bad), false, 'Diagnostic must not echo secret value');
    assert.equal(auth.verifyPasswordHash(bad, bad), false, 'Must never compare plain text');
  }
  ok('Plain-text and malformed hashes rejected with non-leaking MALFORMED_PASSWORD_HASH');

  // 4. Missing ADMIN_EMAIL diagnostic
  process.env.ADMIN_EMAIL = '';
  process.env.ADMIN_PASSWORD_HASH = bcrypt2b;
  assert.equal(auth.getAuthConfigDiagnostic()?.code, 'MISSING_ADMIN_EMAIL');
  ok('Missing ADMIN_EMAIL returns MISSING_ADMIN_EMAIL diagnostic');

  // 5. Missing ADMIN_PASSWORD / ADMIN_PASSWORD_HASH on Vercel diagnostic
  process.env.ADMIN_EMAIL = testEmail;
  delete process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD_HASH = '';
  assert.equal(auth.getAuthConfigDiagnostic()?.code, 'MISSING_ADMIN_PASSWORD');
  ok('Missing ADMIN_PASSWORD on Vercel returns MISSING_ADMIN_PASSWORD diagnostic');

  // 5b. Simple ADMIN_EMAIL + ADMIN_PASSWORD mode (no hash, no AUTH_SECRET needed)
  process.env.ADMIN_EMAIL = testEmail;
  process.env.ADMIN_PASSWORD = '  "SimpleAdminPass2026!"  ';
  delete process.env.ADMIN_PASSWORD_HASH;
  delete process.env.AUTH_SECRET;
  assert.equal(auth.getAuthConfigDiagnostic(), null);
  assert.equal(auth.getActiveCredentialSource(), 'env');
  assert.equal(auth.getActiveCredentialMode(), 'password');
  assert.equal(auth.verifyAdminCredentials(testEmail, 'SimpleAdminPass2026!').ok, true);
  assert.equal(
    auth.verifyAdminCredentials(testEmail, 'WrongPass!').code,
    'WRONG_CREDENTIALS'
  );
  delete process.env.ADMIN_PASSWORD;
  ok('Simple server-side ADMIN_PASSWORD mode works without hash or AUTH_SECRET');

  // 6. SSR execution of storage utility when window is undefined
  assert.equal(typeof globalThis.window, 'undefined');
  assert.equal(storage.isStorageAvailable(), false);
  assert.deepEqual(storage.safeGetItem('kova_store_cart_v1', []), []);
  assert.equal(storage.safeSetItem('kova_store_cart_v1', [{ id: '1' }]), false);
  assert.equal(storage.safeRemoveItem('kova_store_cart_v1'), false);
  assert.equal(storage.hasStorageKeyPrefix('firebase:authUser:'), false);
  const noopUnsub = storage.subscribeToStorageSync(['kova_store_cart_v1'], () => {});
  assert.equal(typeof noopUnsub, 'function');
  noopUnsub();
  ok('SSR execution of src/lib/storage.ts never throws when window is undefined');

  // 7. Mock browser localStorage: corrupted JSON, wrong schema version, quota errors, forbidden keys
  const map = new Map();
  const mockStorage = {
    get length() {
      return map.size;
    },
    key: (i) => Array.from(map.keys())[i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
  globalThis.window = {
    localStorage: mockStorage,
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  assert.equal(storage.isStorageAvailable(), true);

  // Corrupted JSON falls back cleanly & clears bad key
  map.set('kova_store_cart_v1', '{not valid json');
  assert.deepEqual(
    storage.safeGetItem('kova_store_cart_v1', [], { validate: storage.isArrayOfRecords }),
    []
  );
  assert.equal(map.has('kova_store_cart_v1'), false);
  ok('Corrupted JSON in localStorage falls back cleanly and clears bad entry');

  // Wrong schema version falls back cleanly
  map.set('kova_store_wishlist_v1', JSON.stringify({ v: 999, updatedAt: 1, data: ['a'] }));
  assert.deepEqual(
    storage.safeGetItem('kova_store_wishlist_v1', [], { validate: storage.isStringArray }),
    []
  );
  ok('Mismatched schema version falls back cleanly');

  // Valid write + read + stripSensitiveFields + forbidden key block
  assert.equal(storage.safeSetItem('kova_admin_password_test', 'should-block'), false);
  assert.equal(
    storage.safeSetItem('kova_admin_snapshot_v1', {
      siteName: 'KOVA',
      passwordHash: 'must-strip',
      authSecret: 'must-strip',
    }),
    true
  );
  const loadedSnap = storage.safeGetItem('kova_admin_snapshot_v1', {});
  assert.equal(loadedSnap.siteName, 'KOVA');
  assert.equal('passwordHash' in loadedSnap, false);
  assert.equal('authSecret' in loadedSnap, false);
  ok('Sensitive keys blocked and credential-like fields stripped automatically');

  // QuotaExceededError handled gracefully
  globalThis.window.localStorage.setItem = () => {
    const err = new Error('QuotaExceededError');
    err.name = 'QuotaExceededError';
    throw err;
  };
  assert.equal(storage.safeSetItem('kova_store_cart_v1', [{ id: 'x' }]), false);
  ok('Storage quota errors fail gracefully without throwing');

  // 8. Backup payload export/import validation
  const exported = storage.createAdminBackupPayload({
    storeConfig: { siteName: 'KOVA', password: 'never-exported' },
    products: [{ id: 'p1', name: 'Coat' }],
  });
  const imported = storage.parseAdminBackupPayload(JSON.stringify(exported));
  assert.equal(imported.ok, true);
  assert.equal('password' in (imported.payload.data.storeConfig || {}), false);
  assert.equal(storage.parseAdminBackupPayload('{broken').ok, false);
  assert.equal(storage.parseAdminBackupPayload(JSON.stringify({ app: 'other' })).ok, false);
  ok('Admin JSON backup export/import validates schema and strips sensitive fields');

  delete globalThis.window;
  console.log(`\nALL ${passed} TESTS PASSED`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
