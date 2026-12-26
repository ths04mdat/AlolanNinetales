import { bindings, defineConfig, triggers } from '@cloudflare/config/public';

export default defineConfig({
  worker: {
    name: 'howdidwegethere',
    compatibilityDate: '2026-12-01',
    entrypoint: './worker/index.ts',
    assets: {
      notFoundHandling: 'none',
    },
    env: {
      DB: bindings.d1({
        name: 'howdidwegethere-db',
        id: '00000000-0000-0000-0000-000000000000',
      }),
      MEDIA: bindings.r2({
        name: 'howdidwegethere-media',
      }),
      CACHE: bindings.kv({
        id: '00000000-0000-0000-0000-000000000000',
      }),
      ASSETS: bindings.assets(),
      ENVIRONMENT: bindings.text('development'),
      SITE_URL: bindings.text('https://ths04.id.vn'),
    },
    triggers: [triggers.scheduled({ schedule: '0 */6 * * *' })],
  },
});
