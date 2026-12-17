import type { StudioAuth } from '../types/config';

export const DEFAULT_PBKDF2_ITERATIONS = 100_000;
export const MIN_PBKDF2_ITERATIONS = 10_000;

const SALT_BYTES = 16;
const HASH_BITS = 256;
const HEX_RE = /^[0-9a-f]+$/i;

function getWebCrypto(): Crypto {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    return globalThis.crypto;
  }
  throw new Error('Web Crypto API (crypto.subtle) is unavailable in this environment');
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: unknown): Uint8Array<ArrayBuffer> | null {
  if (typeof hex !== 'string' || hex.length === 0 || hex.length % 2 !== 0) {
    return null;
  }
  if (!HEX_RE.test(hex)) {
    return null;
  }

  const byteLength = hex.length / 2;
  const bytes = new Uint8Array(new ArrayBuffer(byteLength));
  for (let i = 0; i < byteLength; i++) {
    const parsed = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(parsed)) {
      return null;
    }
    bytes[i] = parsed;
  }
  return bytes;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function derivePbkdf2Bits(
  password: string,
  saltBytes: Uint8Array<ArrayBuffer>,
  iterations: number,
  bitLength: number,
): Promise<Uint8Array> {
  const cryptoApi = getWebCrypto();
  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(password);

  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    passwordBytes,
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );

  const derivedBuffer = await cryptoApi.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    bitLength,
  );

  return new Uint8Array(derivedBuffer);
}

/**
 * Generates a salted PBKDF2-SHA256 `StudioAuth` credential object using Web Crypto.
 */
export async function hashStudioPassword(
  password: string,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS,
): Promise<StudioAuth> {
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('Studio password must be a non-empty string');
  }
  if (!Number.isInteger(iterations) || iterations < MIN_PBKDF2_ITERATIONS) {
    throw new Error(`PBKDF2 iterations must be an integer >= ${MIN_PBKDF2_ITERATIONS}`);
  }

  const cryptoApi = getWebCrypto();
  const saltBytes = new Uint8Array(new ArrayBuffer(SALT_BYTES));
  cryptoApi.getRandomValues(saltBytes);

  const derivedBytes = await derivePbkdf2Bits(password, saltBytes, iterations, HASH_BITS);

  return {
    algorithm: 'PBKDF2-SHA256',
    iterations,
    salt: bytesToHex(saltBytes),
    hash: bytesToHex(derivedBytes),
  };
}

/**
 * Verifies a plaintext password against a stored PBKDF2-SHA256 `StudioAuth` credential
 * using constant-time byte comparison. Returns `false` for invalid inputs or malformed hex.
 */
export async function verifyStudioPassword(
  password: string,
  auth: StudioAuth,
): Promise<boolean> {
  if (typeof password !== 'string' || password.length === 0) {
    return false;
  }
  if (!auth || typeof auth !== 'object') {
    return false;
  }
  if (auth.algorithm !== 'PBKDF2-SHA256') {
    return false;
  }
  if (
    typeof auth.iterations !== 'number' ||
    !Number.isInteger(auth.iterations) ||
    auth.iterations < MIN_PBKDF2_ITERATIONS
  ) {
    return false;
  }

  const saltBytes = hexToBytes(auth.salt);
  const expectedHashBytes = hexToBytes(auth.hash);
  if (!saltBytes || !expectedHashBytes) {
    return false;
  }

  try {
    const derivedBytes = await derivePbkdf2Bits(
      password,
      saltBytes,
      auth.iterations,
      HASH_BITS,
    );
    return constantTimeEqual(derivedBytes, expectedHashBytes);
  } catch {
    return false;
  }
}
