import { describe, expect, it } from 'vitest';
import seedConfigJson from '../test/fixtures/seed.profile.config.json';
import type { ProfileConfig, StudioAuth } from '../types/config';
import { hashStudioPassword, verifyStudioPassword } from './studioCrypto';

const seedConfig = seedConfigJson as ProfileConfig;

describe('studioCrypto', () => {
  it('hashes a password using PBKDF2-SHA256 with 100000 iterations and hex salt/hash without plaintext', async () => {
    const password = 'secret-frost-038';
    const auth = await hashStudioPassword(password);

    expect(auth.algorithm).toBe('PBKDF2-SHA256');
    expect(auth.iterations).toBe(100000);
    expect(auth.salt).toMatch(/^[0-9a-f]{32}$/i);
    expect(auth.hash).toMatch(/^[0-9a-f]{64}$/i);

    const serialized = JSON.stringify(auth);
    expect(serialized).not.toContain(password);
  });

  it('produces distinct random salts and hashes on repeated calls for the same password', async () => {
    const password = 'secret-frost-038';
    const first = await hashStudioPassword(password);
    const second = await hashStudioPassword(password);

    expect(first.salt).not.toBe(second.salt);
    expect(first.hash).not.toBe(second.hash);
  });

  it('verifies the matching password as true and rejects wrong or empty passwords', async () => {
    const auth = await hashStudioPassword('secret-frost-038');

    expect(await verifyStudioPassword('secret-frost-038', auth)).toBe(true);
    expect(await verifyStudioPassword('wrong-frost-038', auth)).toBe(false);
    expect(await verifyStudioPassword('', auth)).toBe(false);
  });

  it('verifies default seedConfig.studioAuth against alolan-ninetales-038 and rejects wrong-pass', async () => {
    expect(await verifyStudioPassword('alolan-ninetales-038', seedConfig.studioAuth)).toBe(true);
    expect(await verifyStudioPassword('wrong-pass', seedConfig.studioAuth)).toBe(false);
  });

  it('returns false gracefully for malformed, odd-length, or non-hex salts/hashes and invalid metadata', async () => {
    const valid = await hashStudioPassword('secret-frost-038');

    const malformedCases: StudioAuth[] = [
      { ...valid, salt: '' },
      { ...valid, salt: 'abc' }, // odd length
      { ...valid, salt: 'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz' }, // non-hex
      { ...valid, hash: '' },
      { ...valid, hash: '12345' }, // odd length
      { ...valid, hash: 'not-a-hex-string-at-all-0000000000000000000000000000000000000000' },
      { ...valid, hash: valid.hash.slice(0, 32) }, // wrong byte length
      { ...valid, iterations: 0 },
      { ...valid, iterations: -100 },
      { ...valid, iterations: 1 },
      { ...valid, iterations: 9999 },
      { ...valid, algorithm: 'UNKNOWN' as StudioAuth['algorithm'] },
    ];

    for (const badAuth of malformedCases) {
      await expect(verifyStudioPassword('secret-frost-038', badAuth)).resolves.toBe(false);
    }
  });

  it('rejects low positive PBKDF2 iteration counts below 10000 in both hashStudioPassword and verifyStudioPassword', async () => {
    await expect(hashStudioPassword('secret-frost-038', 1)).rejects.toThrow(/10000|10_000|minimum|iterations/i);
    await expect(hashStudioPassword('secret-frost-038', 9999)).rejects.toThrow(/10000|10_000|minimum|iterations/i);

    const valid = await hashStudioPassword('secret-frost-038');
    await expect(
      verifyStudioPassword('secret-frost-038', { ...valid, iterations: 1 }),
    ).resolves.toBe(false);
    await expect(
      verifyStudioPassword('secret-frost-038', { ...valid, iterations: 9999 }),
    ).resolves.toBe(false);
  });
});
