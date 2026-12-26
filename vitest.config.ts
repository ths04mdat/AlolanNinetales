import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsPath = path.join(__dirname, 'migrations');

export default defineConfig(async () => {
  const migrations = await readD1Migrations(migrationsPath);

  return {
    test: {
      projects: [
        {
          plugins: [react()],
          test: {
            name: 'unit',
            environment: 'jsdom',
            globals: false,
            setupFiles: ['./src/test/setup.ts'],
            include: [
              'shared/__tests__/**/*.test.ts',
              'src/**/*.test.{ts,tsx}',
              'tests/**/*.test.ts',
            ],
          },
        },
        {
          plugins: [
            cloudflareTest({
              wrangler: { configPath: './wrangler.jsonc' },
              miniflare: {
                bindings: {
                  TEST_MIGRATIONS: migrations,
                },
              },
            }),
          ],
          test: {
            name: 'worker',
            include: ['worker/__tests__/**/*.test.ts'],
          },
        },
      ],
    },
  };
});
