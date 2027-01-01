import { bindings, defineConfig, triggers } from '@cloudflare/config/public';

export default defineConfig({
  worker: {
    name: 'howdidwegethere',
    compatibilityDate: '2026-12-01',
    entrypoint: './worker/index.ts',
    assets: {
      notFoundHandling: 'none',
      runWorkerFirst: ['/'],
    },
    domains: ['ths04.id.vn', 'www.ths04.id.vn'],
    env: {
      DB: bindings.d1({
        name: 'howdidwegethere-db',
        id: 'd1d6bf38-6d77-4d6b-832e-fdaecf2b8a8a',
      }),
      MEDIA: bindings.r2({
        name: 'howdidwegethere-media',
      }),
      CACHE: bindings.kv({
        id: 'ebd184522dc147688aa78ebde0d573ef',
      }),
      ASSETS: bindings.assets(),
      ENVIRONMENT: bindings.text('production'),
      SITE_URL: bindings.text('https://ths04.id.vn'),
      CF_ACCESS_TEAM_DOMAIN: bindings.text('summer-recipe-1f48.cloudflareaccess.com'),
      CF_ACCESS_AUD: bindings.text('e9046021603f777cf35efdf895a83087d244289bf5ee5308277f0be29abe3834'),
    },
    triggers: [triggers.scheduled({ schedule: '0 */6 * * *' })],
  },
});
