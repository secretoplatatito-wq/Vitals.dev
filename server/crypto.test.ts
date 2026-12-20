import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  decryptSecretField,
  encryptSecretField,
  generateTotpCode,
  generateTotpSecret,
  isEncryptedEnvelope,
  loadKeyRingFromEnv,
  rotateEncryptedField,
  signDownloadToken,
  verifyDownloadToken,
  verifyTotpCode,
} from './crypto';

test('AES-256-GCM encrypts with unique IVs, authenticates AAD, and rejects tampering', () => {
  const key = crypto.randomBytes(32).toString('base64');
  const ring = loadKeyRingFromEnv({ DATA_ENCRYPTION_KEY: key, DATA_ENCRYPTION_KEY_ID: 'k1' });

  const secret = 'https://drive.google.com/drive/folders/private-pack-xyz';
  const encA = encryptSecretField(secret, ring, 'delivery:p1');
  const encB = encryptSecretField(secret, ring, 'delivery:p1');

  assert.equal(isEncryptedEnvelope(encA), true);
  assert.notEqual(encA, encB, 'unique nonce must produce distinct ciphertexts');
  assert.equal(decryptSecretField(encA, ring, 'delivery:p1'), secret);

  // Wrong AAD must fail authentication tag check
  assert.throws(() => decryptSecretField(encA, ring, 'delivery:other'));

  // Bit-flip an actual ciphertext byte (not unused trailing base64url padding bits)
  const parts = encA.split(':');
  const rawCipher = Buffer.from(parts[5], 'base64url');
  rawCipher[0] ^= 0xff;
  parts[5] = rawCipher.toString('base64url');
  assert.throws(() => decryptSecretField(parts.join(':'), ring, 'delivery:p1'));
});

test('key rotation re-encrypts envelopes from previous key to active key seamlessly', () => {
  const k1 = crypto.randomBytes(32).toString('hex');
  const k2 = crypto.randomBytes(32).toString('hex');
  const oldRing = loadKeyRingFromEnv({ DATA_ENCRYPTION_KEY: k1, DATA_ENCRYPTION_KEY_ID: 'k1' });
  const newRing = loadKeyRingFromEnv({
    DATA_ENCRYPTION_KEY: k2,
    DATA_ENCRYPTION_KEY_ID: 'k2',
    DATA_ENCRYPTION_PREVIOUS_KEYS: `k1:${k1}`,
  });

  const encOld = encryptSecretField('secret-delivery-url', oldRing, 'vital.dev');
  assert.equal(encOld.split(':')[2], 'k1');

  const rotated = rotateEncryptedField(encOld, newRing, 'vital.dev');
  assert.equal(rotated.rotated, true);
  assert.equal(rotated.value.split(':')[2], 'k2');
  assert.equal(decryptSecretField(rotated.value, newRing, 'vital.dev'), 'secret-delivery-url');

  const rotatedAgain = rotateEncryptedField(rotated.value, newRing, 'vital.dev');
  assert.equal(rotatedAgain.rotated, false);
});

test('short-lived HMAC download tokens verify claims, reject tampering, and expire', () => {
  const secret = crypto.randomBytes(32).toString('hex');
  const { token } = signDownloadToken({ oid: 'ORD-00001', cid: 'usr-1', pid: 'prod-1' }, secret, 60);
  const claims = verifyDownloadToken(token, secret);
  assert.ok(claims);
  assert.equal(claims.oid, 'ORD-00001');
  assert.equal(verifyDownloadToken(token, 'wrong-secret'), null);

  const expired = signDownloadToken({ oid: 'ORD-00001', cid: 'usr-1', pid: 'prod-1' }, secret, -5);
  assert.equal(verifyDownloadToken(expired.token, secret), null);
});

test('RFC 6238 TOTP MFA generates and verifies 6-digit codes within 1-step window', () => {
  const secret = generateTotpSecret();
  const now = 1_760_000_000_000;
  const code = generateTotpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code, 1, now), true);
  assert.equal(verifyTotpCode(secret, code, 1, now + 29_000), true);
  assert.equal(verifyTotpCode(secret, code, 1, now + 120_000), false);
  assert.equal(verifyTotpCode(secret, '000000', 0, now), code === '000000');
});
