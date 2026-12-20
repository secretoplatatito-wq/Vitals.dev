import crypto from 'node:crypto';

/**
 * Cryptographic helpers for vital.dev (server-side only).
 * Uses Node.js built-in maintained primitives exclusively:
 * - AES-256-GCM authenticated encryption at rest with 96-bit random IVs and 128-bit auth tags
 * - Versioned key-id envelope supporting zero-downtime key rotation
 * - HMAC-SHA-256 signed short-lived download authorization tokens
 * - RFC 6238 TOTP (6-digit, 30s step) for optional administrator MFA
 * - SHA-256 integrity hashing + constant-time comparison
 */

const ENVELOPE_PREFIX = 'enc:v1:';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

export interface EncryptionKeyRing {
  activeKeyId: string | null;
  activeKey: Buffer | null;
  keys: Map<string, Buffer>;
}

function decodeKeyMaterial(raw: string): Buffer | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Support 64-char hex or base64 encoding representing exactly 32 bytes (256 bits)
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  try {
    const buf = Buffer.from(trimmed, 'base64');
    if (buf.length === 32) return buf;
  } catch {
    return null;
  }
  return null;
}

export function loadKeyRingFromEnv(env: Record<string, string | undefined> = process.env): EncryptionKeyRing {
  const keys = new Map<string, Buffer>();
  const activeKeyId = (env.DATA_ENCRYPTION_KEY_ID || 'k1').trim() || 'k1';
  const activeKey = decodeKeyMaterial(env.DATA_ENCRYPTION_KEY || '');

  if (activeKey) {
    keys.set(activeKeyId, activeKey);
  }

  // Format: "k0:<base64orhex>,kOld:<base64orhex>"
  const prevRaw = (env.DATA_ENCRYPTION_PREVIOUS_KEYS || '').trim();
  if (prevRaw) {
    for (const pair of prevRaw.split(',')) {
      const idx = pair.indexOf(':');
      if (idx === -1) continue;
      const id = pair.slice(0, idx).trim();
      const mat = decodeKeyMaterial(pair.slice(idx + 1));
      if (id && mat && !keys.has(id)) {
        keys.set(id, mat);
      }
    }
  }

  return {
    activeKeyId: activeKey ? activeKeyId : null,
    activeKey,
    keys,
  };
}

export function isEncryptedEnvelope(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(ENVELOPE_PREFIX);
}

/**
 * Encrypts a UTF-8 string using AES-256-GCM with a unique random 96-bit IV.
 * If no DATA_ENCRYPTION_KEY is configured, returns plaintext unchanged so local preview
 * remains readable across restarts without hardcoding keys in source code.
 */
export function encryptSecretField(
  plaintext: string,
  ring: EncryptionKeyRing = loadKeyRingFromEnv(),
  aad = 'vital.dev',
): string {
  if (!plaintext) return plaintext;
  if (!ring.activeKey || !ring.activeKeyId) return plaintext;
  if (isEncryptedEnvelope(plaintext)) return plaintext;

  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', ring.activeKey, iv, {
    authTagLength: AUTH_TAG_BYTES,
  });
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    'enc',
    'v1',
    ring.activeKeyId,
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join(':');
}

/**
 * Decrypts an AES-256-GCM envelope produced by encryptSecretField.
 * Throws on authentication tag failure or unknown key ID so tampering is never silently ignored.
 */
export function decryptSecretField(
  value: string,
  ring: EncryptionKeyRing = loadKeyRingFromEnv(),
  aad = 'vital.dev',
): string {
  if (!value || !isEncryptedEnvelope(value)) return value;
  const parts = value.split(':');
  if (parts.length !== 6 || parts[0] !== 'enc' || parts[1] !== 'v1') {
    throw new Error('Malformed encryption envelope.');
  }
  const [, , keyId, ivB64, tagB64, cipherB64] = parts;
  const key = ring.keys.get(keyId);
  if (!key) {
    throw new Error(`Missing decryption key for keyId "${keyId}".`);
  }
  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(cipherB64, 'base64url');
  if (iv.length !== IV_BYTES || tag.length !== AUTH_TAG_BYTES) {
    throw new Error('Invalid IV or authentication tag length.');
  }

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, {
    authTagLength: AUTH_TAG_BYTES,
  });
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

/**
 * Re-encrypts a plaintext or old-key envelope under the current active key ID.
 */
export function rotateEncryptedField(
  value: string,
  ring: EncryptionKeyRing,
  aad = 'vital.dev',
): { value: string; rotated: boolean } {
  if (!value || !ring.activeKey || !ring.activeKeyId) {
    return { value, rotated: false };
  }
  if (isEncryptedEnvelope(value)) {
    const keyId = value.split(':')[2];
    if (keyId === ring.activeKeyId) {
      return { value, rotated: false };
    }
    const plaintext = decryptSecretField(value, ring, aad);
    return { value: encryptSecretField(plaintext, ring, aad), rotated: true };
  }
  return { value: encryptSecretField(value, ring, aad), rotated: true };
}

export function sha256Hex(input: string | Buffer): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface DownloadTokenClaims {
  oid: string;
  cid: string;
  pid: string;
  exp: number;
  jti: string;
}

export function signDownloadToken(
  claims: Omit<DownloadTokenClaims, 'exp' | 'jti'>,
  secret: string,
  ttlSeconds = 900,
): { token: string; expiresAt: string } {
  const exp = Date.now() + ttlSeconds * 1000;
  const payload: DownloadTokenClaims = {
    ...claims,
    exp,
    jti: crypto.randomBytes(10).toString('hex'),
  };
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(b64).digest('base64url');
  return {
    token: `${b64}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyDownloadToken(token: string, secret: string): DownloadTokenClaims | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(b64).digest('base64url');
  if (!timingSafeStringEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as DownloadTokenClaims;
    if (
      typeof parsed.oid !== 'string' ||
      typeof parsed.cid !== 'string' ||
      typeof parsed.pid !== 'string' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// --- RFC 6238 TOTP (optional admin MFA, Base32 secret) ---
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buf.length; i += 1) {
    value = (value << 8) | buf[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(str: string): Buffer {
  const clean = str.toUpperCase().replace(/=+$/g, '').replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 1) {
    value = (value << 5) | BASE32_ALPHABET.indexOf(clean[i]);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function generateTotpCode(secretBase32: string, timestampMs = Date.now(), stepSeconds = 30): string {
  const key = base32Decode(secretBase32);
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secretBase32: string, code: string, windowSteps = 1, timestampMs = Date.now()): boolean {
  const normalized = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return false;
  for (let delta = -windowSteps; delta <= windowSteps; delta += 1) {
    const candidate = generateTotpCode(secretBase32, timestampMs + delta * 30_000);
    if (timingSafeStringEqual(candidate, normalized)) return true;
  }
  return false;
}

export function redactSensitiveText(input: string): string {
  return input
    .replace(/(enc:v1:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+)/g, '[ENCRYPTED]')
    .replace(/(bot\d+:[A-Za-z0-9_-]{20,})/g, '[REDACTED_BOT_TOKEN]');
}
