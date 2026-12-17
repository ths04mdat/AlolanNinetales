import { webcrypto } from 'node:crypto';
import { hashStudioPassword } from '../src/lib/studioCrypto';

if (!globalThis.crypto || !globalThis.crypto.subtle) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
}

async function main(): Promise<void> {
  const rawArgs = process.argv.slice(2);
  const args = rawArgs[0] === '--' ? rawArgs.slice(1) : rawArgs;
  const password = args.join(' ');

  if (!password) {
    console.error('Usage: npm run studio:hash-password -- "<passphrase>"');
    process.exit(1);
  }

  const studioAuth = await hashStudioPassword(password);
  console.log(JSON.stringify(studioAuth, null, 2));
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Failed to hash Studio password: ${message}`);
  process.exit(1);
});
