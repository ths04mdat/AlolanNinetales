# HowDidWeGetHere v3 (`ths04.id.vn`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `HowDidWeGetHere` from scratch as a Cloudflare Full-Edge personal Bio-Link Hub for `https://ths04.id.vn` featuring *Nocturne Chalk × Minecraft* (8/10 Overworld `/` + ~3/10 Recruiter `/work`), full Linktree Pro parity, Live Split-Screen `/studio` with 1-click Publish, server-side R2 avatar sync, Studio-baked View-Only Document Vault, branded shortlinks, and cookie-free analytics.

**Architecture:** One unified **React 19 + Vite 7 + Tailwind v4** component system serves both public routes (`/`, `/work`) and the lazy-loaded Live Split-Screen `/studio` for 1:1 WYSIWYG parity, backed by a **Cloudflare Workers (Hono)** edge API with **D1** (configs, 20-revision rollback, shortlinks, analytics, sync state, vault metadata), **R2** (avatars, uploads, Studio-baked `1200×630` OG PNGs, flattened redacted Vault WebP pages), **KV** (Spotify/GitHub live widgets), **Cron Triggers** (6h avatar sync), and **Cloudflare Access** (RS256 JWT auth for `/studio`).

**Tech Stack:** TypeScript 5.7+ (`strict`), React `^19.3.1`, Vite `^7.3.8`, `@vitejs/plugin-react@^5.2.0`, Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), `@cloudflare/vite-plugin@^2.2.3`, Wrangler `^4.177.0`, Hono `^5.0.6`, Zod `^4.6.7`, `@dnd-kit/core@^6.3.1` + `@dnd-kit/sortable@^10.0.0`, `@phosphor-icons/react@^2.1.10`, `qrcode@^1.5.4`, `pdfjs-dist@^6.5.438` (Studio-only), Vitest `^4.1.12` + `@cloudflare/vitest-pool-workers@^0.23.0` + Testing Library (`jsdom@^31.3.0`).

**Spec:** `docs/superpowers/specs/2026-12-26-howdidwegethere-v3-design.md`

---

## Global Constraints

- **Node & Package Hygiene:** Node.js `>= 22` (verified on `v24.20.0`); `npm audit` MUST report `0` Critical and `0` High vulnerabilities.
- **Public Initial JS Budget:** `/` and `/work` initial JS MUST stay `<= 95 kB` gzip (`<= 80 kB` Brotli, `<= 30 kB` gzip app code excluding React 19 core). `/studio`, `qrcode`, `pdfjs-dist`, and analytics charts MUST be strictly lazy-loaded (`0 kB` on public initial load).
- **Cloudflare Free Tier CPU Safety (`10ms` cap):** Zero runtime WASM OG rasterization or Cron WASM image transcoding on Workers; `/og.png` and `/og/work.png` are baked in `/studio`'s browser Canvas on Publish and served from R2 at `0ms` CPU; Cron avatar sync stores validated native raster formats (`webp`/`jpeg`/`png`/`gif`, `<= 2 MB`) with `SHA-256` deduplication.
- **Nocturne Chalk Visual Invariants:** 100% opaque matte living slate surfaces (`--chalk-board: #12151B` on `/`, `#101318` on `/work`); **0 occurrences** of `backdrop-filter` / `backdrop-blur` and **0 hardcoded** `#hex`/`rgba(...)` color literals inside `src/components/`; all primary text & pastel chalk accents `>= 7.0:1` (WCAG AAA) and metadata `>= 4.5:1` (WCAG AA).
- **Accessibility & Semantics:** All external links MUST render as semantic `<a href="..." target="_blank" rel="noopener noreferrer me">` (never `<button>` + `window.open()`); all interactive targets `>= 44×44px`; all media iframes MUST enforce `sandbox` + provider allowlists; full `prefers-reduced-motion: reduce` support; single `<h1>` (displayName), `<p>` for bio, `<h2>` for section titles.
- **Minecraft IP Compliance:** 100% original hand-rubbed powdery-chalk artwork (zero Mojang textures/box art/official logos), non-commercial posture, footer disclaimer verbatim: `"Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft."`
- **Zero Public Credentials & Zero Cloud Raw PII:** Zero password hashes in repo/DB/bundle; raw unredacted Vault PDFs are permanently discarded in `/studio` after flattening redacted watermarked WebP pages; total follower count permanently removed; zero Linktree/Alolan/ToQGer residue.
- **Modularity & Speed:** No single `.tsx` component file exceeds `400` lines; full automated test suite runs in `< 25s` with zero flaky timeouts.
- **Language & i18n:** Pure international English (`en`) Day 1; all UI copy loaded via `src/i18n/en.json` with `vi.json` and `de.json` ready and in-page `EN | VI | DE` switcher hidden until non-EN locales are enabled in config.

---

## Review Focus

1. **Cloudflare Access Auth Bypass / Forged JWT (`Task 5`):** A missing, malformed, expired, or wrong-audience `Cf-Access-Jwt-Assertion` header on `/api/studio/*` when `ENVIRONMENT !== 'development'` MUST fail closed with `401`/`403` and perform zero D1/R2 mutations.
2. **Shortlink Reserved-Slug & Open-Redirect Injection (`Task 2`, `Task 4`, `Task 5`):** Submitting reserved slugs (`work`, `studio`, `api`, `media`, `assets`, `og`, `og.png`, `robots.txt`, `sitemap.xml`, `favicon.ico`, `en`, `vi`, `de` — in any case or whitespace) or unsafe URLs (`javascript:`, `//evil.com`, `data:text/html`) MUST return `400` and never shadow system routes.
3. **View-Only Vault Token Forgery & Expiry (`Task 6`):** Calling `/api/vault/:docId/page/:n` without a valid HMAC-SHA256 token, with an expired `exp`, or reusing a valid token signed for a different `docId`/`pageNum` MUST return `403` with `X-Robots-Tag: noindex, nofollow` and leak zero bytes.
4. **Link Scheduling Edge Cases (`Task 2`, `Task 12`):** Links with future `publishAt`, past `expireAt`, or inverted windows (`expireAt <= publishAt`) MUST be hidden from public `/` and `/work` feeds while staying editable with a visible status badge in `/studio`.
5. **Automated Visual, Semantic & Bundle Regressions (`Task 18`):** Any hardcoded `#hex`/`rgba(...)` color or `backdrop-blur` in `src/components/`, any external link using `<button>` instead of `<a href>`, any public initial chunk `> 95 kB` gzip, or any WCAG AA contrast regression MUST fail CI automatically.

---

## Architecture & File Map

```text
HowDidWeGetHere/
├── AGENTS.md, DESIGN.md, README.md, package.json, wrangler.jsonc, vite.config.ts, vitest.config.ts
├── migrations/0001_init.sql
├── scripts/build-chalk-assets.mjs
├── public/
│   ├── robots.txt, favicon-32x32.png, favicon-64x64.png, apple-touch-icon.png
│   └── assets/{chalk/, og/, media/}
├── shared/
│   ├── schema.ts, sanitize.ts, schedule.ts, contentUtils.ts, motifs.ts, i18n.ts, seedConfig.ts
├── worker/
│   ├── index.ts, types.ts
│   ├── middleware/{securityHeaders.ts, cfAccessAuth.ts}
│   ├── services/{configRepo.ts, shortlinkRepo.ts, analyticsRepo.ts, vaultService.ts, avatarSyncService.ts, liveWidgetsService.ts}
│   └── routes/{publicRoutes.ts, studioRoutes.ts}
└── src/
    ├── main.tsx, App.tsx
    ├── styles/{design-tokens.json, design-tokens.css, chalk-theme.css}
    ├── i18n/{en.json, vi.json, de.json}
    ├── lib/{apiClient.ts, clipboard.ts, chalkAudio.ts, ogCanvasRenderer.ts}
    └── components/
        ├── common/{ModalShell.tsx, SafeImage.tsx, QrCodeSvg.tsx, LocaleSwitcher.tsx, ChalkIcons.tsx}
        ├── minecraft/{ChalkDioramaHeader.tsx, ChalkHotbar.tsx, StatusEffectsBar.tsx, AdvancementToast.tsx, PortalSwitch.tsx, LiveWidgetsStrip.tsx}
        ├── profile/{TopBar.tsx, ProfileHeader.tsx, CollectionSection.tsx, ProfileFooter.tsx}
        ├── cards/{cardShared.tsx, ClassicCard.tsx, FeaturedCard.tsx, CardsFanCard.tsx, GridBentoCard.tsx, CarouselCard.tsx, ProfileHighlightCard.tsx, SingleSpotlightCard.tsx, UniversalBlockCard.tsx, ContentItemRenderer.tsx}
        ├── modals/{ShareModal.tsx, MediaEmbedModal.tsx, VaultViewerModal.tsx}
        └── studio/{StudioApp.tsx, StudioPreviewPane.tsx, LinksTab.tsx, ItemEditorPanel.tsx, AddContentCatalog.tsx, AppearanceTab.tsx, WorkAndVaultTab.tsx, ShortlinksAnalyticsTab.tsx, SyncAndWidgetsTab.tsx, PublishHistoryTab.tsx}
```

---

## Milestone 1: Workspace Reset, Shared Contracts & Edge Core

### Task 1: Archive v2, Synchronize Workspace Kit & Scaffold Clean v3 Foundation

**Files:**
- Create: `AGENTS.md`, `DESIGN.md`, `wrangler.jsonc`, `vitest.config.ts`, `migrations/0001_init.sql`, `public/robots.txt`, `worker/types.ts`
- Modify: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.gitignore`, `README.md`, `../README.md` (workspace table row only)
- Archive & Clean: Preserve full v2 history on branch `archive/toqger-v2`; remove legacy v2 `src/`, `scripts/`, `public/assets/toqger/`, `public/assets/live-sync.json`, `.github/workflows/sync-profiles.yml` on `main` (keep `public/assets/media/` personal photos & `docs/superpowers/`).

**Interfaces:**
- Produces: `Env` interface in `worker/types.ts` (`DB: D1Database`, `MEDIA: R2Bucket`, `CACHE: KVNamespace`, `ASSETS: Fetcher`, `ENVIRONMENT: 'development' | 'production'`, `SITE_URL: string`, `CF_ACCESS_TEAM_DOMAIN?: string`, `CF_ACCESS_AUD?: string`, `VAULT_HMAC_SECRET: string`, `GITHUB_TOKEN?: string`, `YOUTUBE_API_KEY?: string`, `META_GRAPH_TOKEN?: string`, `SPOTIFY_CLIENT_ID?: string`, `SPOTIFY_CLIENT_SECRET?: string`, `SPOTIFY_REFRESH_TOKEN?: string`); D1 schema in `migrations/0001_init.sql` (exact 6 tables + 2 indexes from Spec §9.2); `npm run test:run`, `npm run typecheck`, `npm run build`, `npm run db:migrate:local`.

- [ ] **Step 1: Archive v2 safely onto `archive/toqger-v2` and verify clean branch preservation**
  - Create branch `archive/toqger-v2` from current `main` (`git branch archive/toqger-v2 HEAD`), verify `git branch --list archive/toqger-v2` succeeds.
  - Keep `docs/superpowers/` and `public/assets/media/` intact; add `rcm/`, `.wrangler/`, `.dev.vars` to `.gitignore`.

- [ ] **Step 2: Write Workspace Kit files (`AGENTS.md`, `DESIGN.md`, and update `../README.md` row)**
  - Populate `AGENTS.md` from `../_shared/templates/PROJECT_AGENTS.md` locked to `HowDidWeGetHere` + `Minecraft`.
  - Populate `DESIGN.md` with Spec §6 tables (living slate tokens, WCAG AAA palette, `Patrick Hand` + `Be Vietnam Pro` + `JetBrains Mono`, 80/20 checklist, Mojang disclaimer).
  - Update `../README.md` table row from `AlolanNinetales/` (`ToQGer → Nemo`) to `HowDidWeGetHere/` (`Active`, `Minecraft`, `Web Bio-Link (ths04.id.vn)`, `Vite 7, React 19, TypeScript, Tailwind v4, Cloudflare Workers (Hono, D1, R2)`).

- [ ] **Step 3: Replace `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `wrangler.jsonc`, `index.html`, `worker/types.ts`, and `migrations/0001_init.sql`**
  - Set `package.json` `"name": "howdidwegethere"`, `"version": "3.0.0"`, exact peer-verified deps (`react@^19.3.1`, `react-dom@^19.3.1`, `hono@^5.0.6`, `zod@^4.6.7`, `@phosphor-icons/react@^2.1.10`, `@dnd-kit/core@^6.3.1`, `@dnd-kit/sortable@^10.0.0`, `@dnd-kit/utilities@^3.2.2`, `qrcode@^1.5.4`, `pdfjs-dist@^6.5.438`; devDeps: `vite@^7.3.8`, `@vitejs/plugin-react@^5.2.0`, `@tailwindcss/vite@^4.3.5`, `tailwindcss@^4.3.5`, `@cloudflare/vite-plugin@^2.2.3`, `wrangler@^4.177.0`, `vitest@^4.1.12`, `@cloudflare/vitest-pool-workers@^0.23.0`, `jsdom@^31.3.0`, `@testing-library/react@^16.2.0`, `@testing-library/user-event@^14.6.0`, `@testing-library/jest-dom@^6.6.3`, `sharp@^0.35.6`, `typescript@^5.7.3`).
  - Configure `wrangler.jsonc` with `main: "worker/index.ts"`, `assets: { directory: "./dist/client", binding: "ASSETS", not_found_handling: "none" }`, `d1_databases` (`DB`), `r2_buckets` (`MEDIA`), `kv_namespaces` (`CACHE`), `triggers: { crons: ["0 */6 * * *"] }`.
  - Write `migrations/0001_init.sql` verbatim from Spec §9.2 (`site_configs`, `config_revisions`, `shortlinks`, `synced_avatars`, `vault_documents`, `analytics_events`, `idx_analytics_created`, `idx_analytics_target`).
  - Write `index.html` with `<html lang="en">`, Google Fonts `Patrick Hand`, `Be Vietnam Pro`, `JetBrains Mono` (`display=swap`), and edge injection placeholders `<!--__EDGE_META__-->` and `<!--__EDGE_BOOTSTRAP__-->`.
  - Remove obsolete v2 files (`src/`, `scripts/`, `public/assets/toqger/`, `public/assets/live-sync.json`, `.github/workflows/sync-profiles.yml`).

- [ ] **Step 4: Install dependencies & verify toolchain + audit + migration**
  - Run: `npm install ; npm audit --audit-level=high ; npx wrangler d1 migrations apply howdidwegethere-db --local`
  - Expected: Clean install (0 `ERESOLVE`), `0` high/critical vulnerabilities, all 6 tables created cleanly in local Miniflare D1.

- [ ] **Step 5: Commit clean v3 foundation**
  ```bash
  git add -A
  git commit -m "chore: archive v2 and scaffold HowDidWeGetHere v3 Cloudflare foundation"
  ```

---

### Task 2: Shared Core Schemas, Sanitization, Scheduling, Motifs, i18n & Clean Seed

**Files:**
- Create: `shared/sanitize.ts`, `shared/motifs.ts`, `shared/schedule.ts`, `shared/i18n.ts`, `shared/schema.ts`, `shared/seedConfig.ts`
- Test: `shared/__tests__/core.test.ts`

**Interfaces:**
- Consumes: `zod`
- Produces:
  - `shared/sanitize.ts`: `RESERVED_SLUGS: ReadonlySet<string>`, `sanitizeExternalUrl(raw: string): string | null`, `sanitizeImageUrl(raw: string): string | null`, `sanitizeSlug(raw: string): { ok: true; slug: string } | { ok: false; reason: string }`.
  - `shared/motifs.ts`: `CHALK_MOTIF_IDS`, `CHALK_MOTIFS: readonly ChalkMotifSpec[]` (all 12 motifs), `BIOME_META: Record<BiomeId, BiomeStyle>`, `resolveItemVisual(item: LinkItem): ResolvedVisual`.
  - `shared/schedule.ts`: `isItemScheduledVisible(item: Pick<LinkItem, 'enabled' | 'publishAt' | 'expireAt'>, now?: Date): boolean`, `getScheduleState(item, now?: Date): 'live' | 'scheduled' | 'expired' | 'invalid' | 'hidden'`, `filterSectionsForSurface(sections: readonly Section[], surface: 'overworld' | 'work', now?: Date): Section[]`.
  - `shared/i18n.ts`: `Locale = 'en' | 'vi' | 'de'`, `resolveLocalizedText(base: string, translations?: Partial<Record<'vi' | 'de', string>>, locale?: Locale): string`.
  - `shared/schema.ts`: `SiteConfigSchema`, `SectionSchema`, `LinkItemSchema`, `ShortlinkInputSchema`, `VaultCreateSchema`, `AnalyticsEventInputSchema`, and inferred TS types (`SiteConfig`, `Section`, `LinkItem`, `HeaderStyle`, `HeaderShape`, `CollectionLayout`, `DisplayMode`, `ContentType`, `AudienceScope`, `HighlightStyle`, `BiomeId`, `StatusEffect`, `ChalkMotifId`, `WorkOverrides`).
  - `shared/seedConfig.ts`: `createSeedSiteConfig(): SiteConfig` (English Day 1, 16 real links stripped of `utm_source=linktree`, fixed Threads `@ths04.mdat__`, complete playlist titles, zero `studioAuth`, zero follower count, `contact@ths04.id.vn` contact item, flagship `4_Projects` links tagged `work`/`both`).

- [ ] **Step 1: Write failing tests in `shared/__tests__/core.test.ts`**
  ```ts
  it('blocks XSS schemes, SVG data URLs, protocol-relative URLs, and reserved slugs in any case', () => {
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('//evil.example/a')).toBeNull();
    expect(sanitizeImageUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
    expect(sanitizeExternalUrl('mailto:contact@ths04.id.vn')).toBe('mailto:contact@ths04.id.vn');
    for (const bad of ['work', ' STUDIO ', 'Api', 'media', 'en', 'vi', 'de', 'og.png']) {
      expect(sanitizeSlug(bad).ok).toBe(false);
    }
    expect(sanitizeSlug('IG')).toEqual({ ok: true, slug: 'ig' });
  });

  it('enforces link scheduling boundaries and inverted windows (Review Focus #4)', () => {
    const now = new Date('2027-02-01T12:00:00Z');
    expect(isItemScheduledVisible({ enabled: true, publishAt: '2027-02-02T00:00:00Z' }, now)).toBe(false);
    expect(isItemScheduledVisible({ enabled: true, expireAt: '2027-01-31T00:00:00Z' }, now)).toBe(false);
    expect(getScheduleState({ enabled: true, publishAt: '2027-02-05T00:00:00Z', expireAt: '2027-02-01T00:00:00Z' }, now)).toBe('invalid');
    expect(isItemScheduledVisible({ enabled: true, publishAt: '2027-02-05T00:00:00Z', expireAt: '2027-02-01T00:00:00Z' }, now)).toBe(false);
  });

  it('validates clean English seedConfig with zero Linktree/Alolan/ToQGer residue and 12 motifs', () => {
    const seed = createSeedSiteConfig();
    expect(SiteConfigSchema.safeParse(seed).success).toBe(true);
    expect(JSON.stringify(seed)).not.toMatch(/utm_source=linktree|alolan|toqger|studioAuth|283/i);
    expect(CHALK_MOTIFS).toHaveLength(12);
  });
  ```

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run shared/__tests__/core.test.ts`
  - Expected: FAIL with module-not-found errors.

- [ ] **Step 3: Implement `shared/sanitize.ts`, `shared/motifs.ts`, `shared/schedule.ts`, `shared/i18n.ts`, `shared/schema.ts`, and `shared/seedConfig.ts`**
  - Include exact reserved slug set (`work`, `studio`, `api`, `media`, `assets`, `og`, `og.png`, `robots.txt`, `sitemap.xml`, `favicon.ico`, `en`, `vi`, `de`).
  - Include all 12 motifs (`torch-lantern`, `crafting-bench`, `nether-portal`, `diamond-ore`, `emerald-gem`, `jukebox-disc`, `enchanted-book`, `redstone-spark`, `compass`, `brewing-vial`, `treasure-chest`, `wolf-companion`) and 6 biomes (`overworld`, `jukebox`, `crafting-bench`, `nether-portal`, `redstone-lab`, `end-archive`) mapped strictly to CSS token names.
  - Seed config contains Overworld `/` links + `/work` tagged flagship projects (`chronicles.ths04.id.vn`, `DynamicIsland`, `CoralWave`, `TapAI`) and `contact@ths04.id.vn` contact card.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run shared/__tests__/core.test.ts`
  - Expected: PASS (all assertions green).

- [ ] **Step 5: Commit**
  ```bash
  git add shared/
  git commit -m "feat(shared): add Zod v3 schemas, sanitizer, scheduling, 12 chalk motifs, i18n, and clean seed"
  ```

---

### Task 3: Shared Content Utilities (Sandboxed Smart Embeds, vCard 3.0, `.ics`, Countdown)

**Files:**
- Create: `shared/contentUtils.ts`
- Test: `shared/__tests__/contentUtils.test.ts`

**Interfaces:**
- Consumes: `shared/sanitize.ts`, `shared/schema.ts`
- Produces:
  - `detectSmartEmbed(url: string): SmartEmbedResult | null` (includes `provider`, `embedUrl`, `providerLabel`, `sandbox: string`, `allow: string`).
  - `generateVCard(contact: ContactMeta, fallbackName: string): string` (RFC 2426 UTF-8 safe).
  - `generateIcsCalendar(event: EventMeta, title: string): string` (RFC 5545 with `PRODID:-//HowDidWeGetHere//ths04.id.vn//EN`).
  - `formatCountdown(isoDate: string, now?: Date): { isPast: boolean; label: string }`.
  - `buildShareTargets(url: string, title: string): ShareTarget[]`.
  - `inspectFileUrl(url: string, explicitMeta?: FileMeta): FileInspectionResult`.

- [ ] **Step 1: Write failing tests in `shared/__tests__/contentUtils.test.ts`**
  ```ts
  it('assigns strict iframe sandbox and strips clipboard-write for untrusted generic web embeds', () => {
    const spotify = detectSmartEmbed('https://open.spotify.com/playlist/4gSAd0Lt6ik2UMDIPPhxOR');
    expect(spotify?.provider).toBe('spotify');
    expect(spotify?.sandbox).toContain('allow-scripts');
    const generic = detectSmartEmbed('https://example.org/embed');
    expect(generic?.provider).toBe('web');
    expect(generic?.sandbox).toBe('allow-scripts allow-popups');
    expect(generic?.allow).not.toContain('clipboard-write');
  });

  it('generates RFC-compliant UTF-8 vCard and .ics calendar without legacy branding', () => {
    const vcf = generateVCard({ name: 'Minh Đạt', email: 'contact@ths04.id.vn' }, 'Minh Đạt');
    expect(vcf).toContain('FN:Minh Đạt');
    expect(vcf).toContain('EMAIL;TYPE=INTERNET:contact@ths04.id.vn');
    const ics = generateIcsCalendar({ startIso: '2027-01-01T12:00:00Z' }, 'Launch Day');
    expect(ics).toContain('PRODID:-//HowDidWeGetHere//ths04.id.vn//EN');
    expect(ics).toContain('@ths04.id.vn');
  });
  ```

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run shared/__tests__/contentUtils.test.ts`
  - Expected: FAIL (module not found).

- [ ] **Step 3: Implement `shared/contentUtils.ts`**
  - Support all 8 providers (`spotify`, `youtube`, `soundcloud`, `vimeo`, `apple-music`, `figma`, `google-maps`, `codepen`) + `web` fallback, assigning least-privilege `sandbox` (`allow-scripts allow-same-origin allow-popups allow-presentation` only for allowlisted trusted embeds; `allow-scripts allow-popups` and empty `allow` for generic `web`).

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run shared/__tests__/contentUtils.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add shared/contentUtils.ts shared/__tests__/contentUtils.test.ts
  git commit -m "feat(shared): add sandboxed smart embeds, vCard 3.0, .ics, share targets, and countdown utils"
  ```

---

### Task 4: D1 Repositories (Configs, 20-Revision Rollback, Shortlinks, Cookie-Free Analytics)

**Files:**
- Create: `worker/services/configRepo.ts`, `worker/services/shortlinkRepo.ts`, `worker/services/analyticsRepo.ts`
- Test: `worker/__tests__/repositories.test.ts`

**Interfaces:**
- Consumes: `worker/types.ts`, `shared/schema.ts`, `shared/sanitize.ts`, `shared/seedConfig.ts`
- Produces:
  - `configRepo.ts`: `getConfig(db: D1Database, env: 'draft' | 'published'): Promise<{ config: SiteConfig; etag: string; updatedAt: string }>`, `saveDraftConfig(db, config): Promise<{ etag: string; updatedAt: string }>`, `publishDraftConfig(db, summary?: string): Promise<{ revisionId: string; etag: string; publishedAt: string }>`, `discardDraftConfig(db): Promise<SiteConfig>`, `listRevisions(db): Promise<RevisionSummary[]>`, `rollbackToRevision(db, revisionId): Promise<SiteConfig>`.
  - `shortlinkRepo.ts`: `listShortlinks(db)`, `upsertShortlink(db, input)`, `deleteShortlink(db, slug)`, `resolveShortlink(db, slug): Promise<{ slug: string; targetUrl: string; linkItemId: string | null } | null>`.
  - `analyticsRepo.ts`: `recordEvent(db, event): Promise<void>`, `getAnalyticsSummary(db, rangeDays: 7 | 30 | 90): Promise<AnalyticsSummary>`.

- [ ] **Step 1: Write failing D1 worker tests in `worker/__tests__/repositories.test.ts`**
  - Verify `getConfig('published')` seeds cleanly on empty D1, `saveDraftConfig` does not alter `published`, `publishDraftConfig` snapshots into `config_revisions` and trims history strictly to the latest `20` rows, `rollbackToRevision` restores both `draft` and `published`.
  - Verify `upsertShortlink` rejects reserved slugs (`work`, `en`) and unsafe URLs (`javascript:`), and `resolveShortlink` resolves enabled slugs only.
  - Verify `recordEvent` stores zero IP/PII and `getAnalyticsSummary(7)` aggregates page views, link clicks, CTR, top links, top referrers, devices, and countries accurately.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run worker/__tests__/repositories.test.ts`
  - Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `configRepo.ts`, `shortlinkRepo.ts`, and `analyticsRepo.ts`**
  - Compute deterministic `etag` via `crypto.subtle.digest('SHA-256', ...)` (hex prefix 16 chars).
  - Use parameterized D1 prepared statements exclusively (zero string interpolation in SQL).
  - Run revision pruning (`DELETE FROM config_revisions WHERE id NOT IN (SELECT id FROM config_revisions ORDER BY published_at DESC LIMIT 20)`) inside `db.batch([...])` atomically on publish.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run worker/__tests__/repositories.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add worker/services/configRepo.ts worker/services/shortlinkRepo.ts worker/services/analyticsRepo.ts worker/__tests__/repositories.test.ts
  git commit -m "feat(worker): add D1 config, 20-revision rollback, shortlink, and cookie-free analytics repos"
  ```

---

### Task 5: Worker Entry, Security Headers, Cloudflare Access RS256 Auth & Public/Shortlink Routes

**Files:**
- Create: `worker/middleware/securityHeaders.ts`, `worker/middleware/cfAccessAuth.ts`, `worker/routes/publicRoutes.ts`, `worker/index.ts`
- Test: `worker/__tests__/publicAndAuth.test.ts`

**Interfaces:**
- Consumes: `worker/types.ts`, `worker/services/configRepo.ts`, `worker/services/shortlinkRepo.ts`, `worker/services/analyticsRepo.ts`, `shared/schedule.ts`
- Produces:
  - `securityHeadersMiddleware`: Hono middleware setting `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
  - `requireStudioAuth`: Hono middleware verifying Cloudflare Access RS256 JWT (`Cf-Access-Jwt-Assertion`) against `https://${CF_ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs` (cached in memory/KV), checking `aud`, `exp`, `iss`; permits local bypass ONLY when `env.ENVIRONMENT === 'development'`.
  - `publicRoutes`: `GET /api/public/bootstrap` (Edge-cached, filtered by schedule), `POST /api/analytics/hit`, `GET /media/*` (R2 stream with `Cache-Control: public, max-age=31536000, immutable`), `GET /og.png` & `GET /og/work.png` (R2 with build-time static fallback, `0ms` CPU), `GET /:slug` (`302` + `ctx.waitUntil` analytics log), and Edge HTML injection for `/` and `/work` injecting live `<title>`, `<meta>`, `og:image`, and serialized bootstrap JSON into `ASSETS.fetch('/index.html')`.

- [ ] **Step 1: Write failing tests in `worker/__tests__/publicAndAuth.test.ts`**
  - **Review Focus #1:** Test `requireStudioAuth` in `ENVIRONMENT='production'` rejects missing header (`401`), malformed JWT (`401`), expired JWT (`401`), and wrong `aud` (`403`) — and allows valid RS256-signed JWT matching `CF_ACCESS_AUD` (`200`).
  - **Review Focus #2:** Test `GET /ig` returns `302` to Instagram and records a `shortlink_hit`; test `GET /work` and `GET /studio` are NEVER intercepted by shortlinks; test `GET /unknown-slug` returns `404`.
  - Verify security headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`) appear on HTML and API responses.
  - Verify HTML edge injection escapes `</script>` sequences safely inside `<!--__EDGE_BOOTSTRAP__-->` and injects `/og/work.png` for `/work`.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run worker/__tests__/publicAndAuth.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `securityHeaders.ts`, `cfAccessAuth.ts`, `publicRoutes.ts`, and `worker/index.ts`**
  - Verify RS256 JWT via Web Crypto `crypto.subtle.importKey('jwk', ...)` + `crypto.subtle.verify` (zero heavy Node crypto dependencies).
  - Escape `<` as `\u003c` when serializing inline bootstrap JSON into HTML to prevent script breakout XSS.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run worker/__tests__/publicAndAuth.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add worker/middleware/ worker/routes/publicRoutes.ts worker/index.ts worker/__tests__/publicAndAuth.test.ts
  git commit -m "feat(worker): add security headers, Cloudflare Access RS256 guard, edge HTML injection, and public routes"
  ```

---

## Milestone 2: Edge Services (Vault, Avatar Sync, Live Widgets) & Studio API

### Task 6: View-Only Document Vault Service (HMAC-Signed Private R2 Streaming)

**Files:**
- Create: `worker/services/vaultService.ts`
- Modify: `worker/routes/publicRoutes.ts` (wire `GET /api/vault/:docId/meta` and `GET /api/vault/:docId/page/:pageNum`)
- Test: `worker/__tests__/vaultService.test.ts`

**Interfaces:**
- Consumes: `worker/types.ts` (`DB`, `MEDIA`, `VAULT_HMAC_SECRET`)
- Produces:
  - `signVaultPageToken(secret: string, docId: string, pageNum: number, ttlSeconds?: number): Promise<{ sig: string; exp: number }>`
  - `verifyVaultPageToken(secret: string, docId: string, pageNum: number, sig: string, exp: number, nowSec?: number): Promise<boolean>` (constant-time comparison).
  - `saveBakedVaultPages(env: Env, docId: string, title: string, watermarkText: string, pages: Uint8Array[]): Promise<VaultDocumentMeta>` (accepts strictly validated WebP magic bytes `RIFF....WEBP`, rejects PDFs `%PDF-` so raw PII PDFs can never be persisted in R2!).
  - `streamVaultPage(env: Env, docId: string, pageNum: number, sig: string, exp: number): Promise<Response>` (`Content-Disposition: inline`, `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow`).
  - `deleteVaultDocument(env: Env, docId: string): Promise<void>`.

- [ ] **Step 1: Write failing tests in `worker/__tests__/vaultService.test.ts`**
  - **Review Focus #3:** Verify missing token, tampered signature, expired `exp`, or token signed for `docA/page1` replayed on `docA/page2` or `docB/page1` ALL return `403` with `X-Robots-Tag: noindex, nofollow`.
  - Verify `saveBakedVaultPages` rejects raw `%PDF-` bytes (`400`) and stores valid WebP bytes under private `vault/{docId}/page-{n}.webp` (inaccessible via `/media/*`).
  - Verify valid signed request returns `200` with `Content-Type: image/webp`, `Content-Disposition: inline`, `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow`.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run worker/__tests__/vaultService.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `worker/services/vaultService.ts` and mount public vault endpoints**
  - Use Web Crypto HMAC-SHA256 + XOR constant-time verification; `GET /api/vault/:docId/meta` issues short-lived (`300s`) per-page signed URLs and logs an async `vault_view` analytics event.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run worker/__tests__/vaultService.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add worker/services/vaultService.ts worker/routes/publicRoutes.ts worker/__tests__/vaultService.test.ts
  git commit -m "feat(worker): add HMAC-signed View-Only Vault service rejecting raw PDFs"
  ```

---

### Task 7: Server-Side Auto Avatar Sync (Cron + R2) & Live Widgets (Spotify / GitHub)

**Files:**
- Create: `worker/services/avatarSyncService.ts`, `worker/services/liveWidgetsService.ts`
- Modify: `worker/index.ts` (wire `scheduled` Cron handler calling `runAvatarSyncJob(env)`), `worker/routes/publicRoutes.ts` (hydrate synced R2 avatar URLs via `applySyncedAvatarsToConfig` and attach optional `spotify`/`github` live widgets to `/api/public/bootstrap` and Edge HTML bootstrap)
- Test: `worker/__tests__/syncAndWidgets.test.ts`

**Interfaces:**
- Consumes: `worker/types.ts`, `worker/services/configRepo.ts`, `shared/sanitize.ts`
- Produces:
  - `avatarSyncService.ts`: `runAvatarSyncJob(env: Env, fetcher?: typeof fetch): Promise<AvatarSyncReport>`, `syncSingleHandle(env: Env, platform: string, handle: string, fetcher?: typeof fetch): Promise<SyncedAvatarRow>`, `applySyncedAvatarsToConfig(db: D1Database, config: SiteConfig): Promise<SiteConfig>`.
  - `liveWidgetsService.ts`: `getSpotifyWidget(env: Env, fetcher?: typeof fetch): Promise<SpotifyLiveState | null>` (60s KV cache), `getGitHubSnapshot(env: Env, handle: string, fetcher?: typeof fetch): Promise<GitHubSnapshot | null>` (6h KV cache).

- [ ] **Step 1: Write failing tests in `worker/__tests__/syncAndWidgets.test.ts`**
  - Verify `runAvatarSyncJob` skips handles with `autoSyncAvatar: false`, fetches confirmed handles, validates raster `Content-Type` (`image/gif`, `image/webp`, `image/jpeg`, `image/png`) & `<= 2 MB`, preserves `avatar.gif` native extension, writes to R2 on new `SHA-256`, and performs **0 R2 writes** when `SHA-256` matches (`last_changed_at` unchanged!).
  - Verify upstream 500/429 error marks `status = 'stale'` while preserving existing `r2_key` so visitors never see broken images.
  - Verify `getSpotifyWidget` caches for 60s in KV and returns `null` cleanly when Spotify secrets are unset; `getGitHubSnapshot` caches 6h in KV and degrades silently on rate-limit.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run worker/__tests__/syncAndWidgets.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `avatarSyncService.ts`, `liveWidgetsService.ts`, and wire Worker `scheduled` export**
  - Strictly avoid WASM image transcoding inside Cron so execution stays `< 5ms` active CPU on Cloudflare Free Tier.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run worker/__tests__/syncAndWidgets.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add worker/services/avatarSyncService.ts worker/services/liveWidgetsService.ts worker/index.ts worker/__tests__/syncAndWidgets.test.ts
  git commit -m "feat(worker): add SHA-256 deduped R2 avatar sync cron and KV-cached Spotify/GitHub widgets"
  ```

---

### Task 8: Authenticated Studio REST API (`/api/studio/*`)

**Files:**
- Create: `worker/routes/studioRoutes.ts`
- Modify: `worker/index.ts` (mount `studioRoutes` under `/api/studio` behind `requireStudioAuth`)
- Test: `worker/__tests__/studioRoutes.test.ts`

**Interfaces:**
- Consumes: `requireStudioAuth`, `configRepo`, `shortlinkRepo`, `analyticsRepo`, `vaultService`, `avatarSyncService`, `SiteConfigSchema`
- Produces HTTP endpoints (all protected by `requireStudioAuth`):
  - `GET /api/studio/state` → `{ draft, published, hasUnpublishedChanges, revisions, shortlinks, syncedAvatars, vaultDocs }`
  - `PUT /api/studio/draft` → validates with `SiteConfigSchema`, saves draft
  - `POST /api/studio/publish` → accepts optional `{ summary, ogOverworldPngBase64?, ogWorkPngBase64? }`, stores baked OG PNGs to R2 (`og/overworld.png`, `og/work.png`), publishes draft atomically
  - `POST /api/studio/discard` → resets draft to published
  - `POST /api/studio/rollback/:revisionId` → restores revision
  - `POST /api/studio/media` → multipart upload (`<= 10 MB` for files, `<= 2 MB` raster for thumbnails) to R2 `uploads/`
  - `POST /api/studio/vault` & `DELETE /api/studio/vault/:docId` → stores Studio-baked flattened WebP pages
  - `PUT /api/studio/shortlinks/:slug` & `DELETE /api/studio/shortlinks/:slug`
  - `GET /api/studio/analytics?days=7|30|90`
  - `POST /api/studio/sync-avatars` → runs immediate avatar sync (all or `{ platform, handle }`)

- [ ] **Step 1: Write failing API integration tests in `worker/__tests__/studioRoutes.test.ts`**
  - Verify full authenticated lifecycle: `GET /api/studio/state` → `PUT /api/studio/draft` (reject invalid schema `400`, accept valid `200`) → `POST /api/studio/publish` (writes OG PNG to R2 so `GET /og.png` returns `200` `image/png`) → `POST /api/studio/rollback/:id` → `PUT /api/studio/shortlinks/gh` → `GET /api/studio/analytics?days=30`.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run worker/__tests__/studioRoutes.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `worker/routes/studioRoutes.ts` and mount in `worker/index.ts`**
  - Validate uploaded MIME bytes (magic header check) and enforce strict size caps before R2 writes.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run worker/__tests__/studioRoutes.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add worker/routes/studioRoutes.ts worker/index.ts worker/__tests__/studioRoutes.test.ts
  git commit -m "feat(worker): implement authenticated Studio CRUD, publish/OG, vault, and analytics API"
  ```

---

## Milestone 3: *Nocturne Chalk × Minecraft* Visual Engine & Public Experience

### Task 9: 3-Layer DTCG Design Tokens, Living Chalkboard CSS, i18n Dictionaries & Original Chalk-Minecraft Assets

**Files:**
- Create: `src/styles/design-tokens.json`, `src/styles/design-tokens.css`, `src/styles/chalk-theme.css`, `src/i18n/en.json`, `src/i18n/vi.json`, `src/i18n/de.json`, `scripts/build-chalk-assets.mjs`
- Generate: `public/assets/chalk/diorama-overworld.webp`, 12 motif files in `public/assets/chalk/motifs/*.webp`, `public/assets/og/og-overworld.png`, `public/assets/og/og-work.png`, `public/favicon-32x32.png`, `public/favicon-64x64.png`, `public/apple-touch-icon.png`
- Test: `src/styles/__tests__/tokensAndContrast.test.ts`

**Interfaces:**
- Consumes: `../.agents/skills/design-system/scripts/generate-tokens.cjs`, `sharp`
- Produces:
  - 3-layer tokens (`primitive` → `semantic` → `component`) implementing Spec §6.1 & §6.2 exact hex values (`--chalk-board`, `--chalk-card`, `--chalk-card-elev`, `--chalk-tile`, `--chalk-tile-active`, `--chalk-shadow-hard`, `--chalk-white`, `--chalk-dust`, `--chalk-faint`, `--chalk-on-accent`, `--mc-torch`, `--mc-diamond`, `--mc-grass`, `--mc-emerald`, `--mc-redstone`, `--mc-portal`, plus `[data-surface="work"]` architectural slate overrides).
  - Living textured blackboard utility classes (`.mc-chalkboard-surface`, `.mc-voxel-card` with `3px` chamfered feel + `4px 4px 0 var(--chalk-shadow-hard)` + `translate(2px, 2px)` tactile press, 6 `.mc-shape-*` frames, `@media (prefers-reduced-motion: reduce)` complete disable).
  - Complete `src/i18n/en.json` (+ `vi.json`, `de.json` scaffolds with identical keys).

- [ ] **Step 1: Write failing token & WCAG contrast test in `src/styles/__tests__/tokensAndContrast.test.ts`**
  - Verify compiled `design-tokens.css` contains all Spec §6 tokens, zero `backdrop-filter` in `chalk-theme.css`, every primary text & pastel accent pair achieves `>= 7.0:1` (AAA) on `#181C24`, `--chalk-faint` achieves `>= 4.5:1` on `#181C24`, and `en.json` / `vi.json` / `de.json` share identical key sets.
  - Verify all 12 motif WebPs + diorama + seed OG PNGs exist and each decorative WebP is `<= 35 KB`.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run src/styles/__tests__/tokensAndContrast.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Author `design-tokens.json`, compile `design-tokens.css`, write `chalk-theme.css`, i18n JSONs, and run `scripts/build-chalk-assets.mjs`**
  - Compile tokens via `node ../.agents/skills/design-system/scripts/generate-tokens.cjs --config src/styles/design-tokens.json -o src/styles/design-tokens.css`.
  - Craft original powdery-chalk vector-to-WebP assets (100% original non-Mojang hand-rubbed chalk strokes on transparent backgrounds using SVG chalk grain + `sharp` rendering) for the Overworld floating island diorama, all 12 motifs, favicons, and `1200×630` seed OG cards.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/styles/__tests__/tokensAndContrast.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/styles/ src/i18n/ scripts/build-chalk-assets.mjs public/
  git commit -m "feat(design-system): add Nocturne Chalk x Minecraft DTCG tokens, textured slate CSS, i18n, and chalk assets"
  ```

---

### Task 10: Accessible UI Primitives (`ModalShell`, `SafeImage`, Lazy `QrCodeSvg`, `LocaleSwitcher`, `ChalkIcons`, `chalkAudio`)

**Files:**
- Create: `src/lib/clipboard.ts`, `src/lib/chalkAudio.ts`, `src/lib/apiClient.ts`, `src/components/common/ChalkIcons.tsx`, `src/components/common/SafeImage.tsx`, `src/components/common/ModalShell.tsx`, `src/components/common/QrCodeSvg.tsx`, `src/components/common/LocaleSwitcher.tsx`
- Test: `src/components/common/__tests__/primitives.test.tsx`

**Interfaces:**
- Consumes: `shared/sanitize.ts`, `@phosphor-icons/react`, `qrcode` (dynamic `import('qrcode')` only!)
- Produces:
  - `ModalShell({ isOpen, onClose, title, hideHeader?, maxWidthClass?, children })` (stacked Escape/Tab focus trap, body scroll lock, `44×44px` close button, opaque matte surface).
  - `SafeImage({ src, fallbackSrc, alt, className, fallbackLabel, fallbackIcon, loading })`.
  - `QrCodeSvg({ value, size, ariaLabel })` — uses `QRCode.create()` + pure React `<svg><path .../></svg>` (**zero `dangerouslySetInnerHTML`**), wrapped in a warm chalk quiet-zone card so dark QR modules scan reliably on dark slate!
  - `LocaleSwitcher({ locale, availableLocales, onChange })` — returns `null` when `availableLocales.length <= 1`.
  - `ChalkPlatformIcon({ name, className })` — crisp hand-drawn chalk-line vector platform SVGs + Phosphor UI icons.
  - `playChalkTap(kind: 'slot' | 'press' | 'portal' | 'advancement', enabled: boolean): void` — procedural Web Audio API micro-SFX (zero audio file downloads, muted by default).

- [ ] **Step 1: Write failing tests in `src/components/common/__tests__/primitives.test.tsx`**
  - Verify `ModalShell` traps `Tab`/`Shift+Tab`, handles nested modals without prematurely unlocking scroll, closes on `Escape`, and renders a `>= 44×44px` (`min-w-11 min-h-11`) close button.
  - Verify `QrCodeSvg` renders `<svg>` without `dangerouslySetInnerHTML` and lazy-imports `qrcode`.
  - Verify `LocaleSwitcher` stays hidden when `availableLocales = ['en']`, and switches cleanly when `['en', 'vi', 'de']`.
  - Verify `SafeImage` cascades `primary -> fallbackSrc -> monogram` and rejects `javascript:` URLs.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run src/components/common/__tests__/primitives.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement all Task 10 primitives & helpers**
  - Enforce 100% CSS custom properties (zero raw hex/rgba or `backdrop-blur`).

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/components/common/__tests__/primitives.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/lib/clipboard.ts src/lib/chalkAudio.ts src/lib/apiClient.ts src/components/common/
  git commit -m "feat(ui): add accessible Nocturne Chalk primitives, lazy React-SVG QR, and procedural chalk audio"
  ```

---

### Task 11: Signature Minecraft × Chalk Interactive Storefront Modules

**Files:**
- Create: `src/components/minecraft/ChalkDioramaHeader.tsx`, `src/components/minecraft/ChalkHotbar.tsx`, `src/components/minecraft/StatusEffectsBar.tsx`, `src/components/minecraft/AdvancementToast.tsx`, `src/components/minecraft/PortalSwitch.tsx`, `src/components/minecraft/LiveWidgetsStrip.tsx`
- Test: `src/components/minecraft/__tests__/minecraftModules.test.tsx`

**Interfaces:**
- Consumes: `shared/schema.ts`, `src/components/common/ChalkIcons.tsx`, `src/lib/chalkAudio.ts`
- Produces:
  - `ChalkDioramaHeader({ surface: 'overworld' | 'work', intensity: 'full' | 'subtle' })` (renders powdery-chalk floating island on `/`, subtle corner voxel accents only on `/work`).
  - `ChalkHotbar({ socials, soundEnabled, onSlotSelect?, onTrackClick })` (up to 9 square `48×48px` `<a href>` slots with `1..9` key badges; desktop `1..9` hotkey highlights slot & `Enter` triggers link when no input/modal has focus).
  - `StatusEffectsBar({ effects, activeEffectId, onToggleEffect })` (clicking active chip filters feed; clicking again clears).
  - `AdvancementToast({ advancement, onDismiss })` (non-intrusive chalk toast; strictly disabled when `surface === 'work'` on direct entry or `prefers-reduced-motion`).
  - `PortalSwitch({ surface, onSwitch })` (`Overworld` ↔ `Work / Recruiter` pill with `aria-current="page"`).
  - `LiveWidgetsStrip({ spotify, github, surface })` (Chalk Jukebox bar + GitHub Engineering Snapshot).

- [ ] **Step 1: Write failing tests in `src/components/minecraft/__tests__/minecraftModules.test.tsx`**
  - Verify `ChalkHotbar` renders real `<a href="..." target="_blank" rel="noopener noreferrer me">`, activates slot 2 on pressing key `"2"` outside inputs, and ignores `"2"` while typing inside an `<input>`.
  - Verify `StatusEffectsBar` toggles `aria-pressed` and invokes `onToggleEffect(id)` / `onToggleEffect(null)`.
  - Verify `AdvancementToast` renders accessible `role="status"` on `/` and is suppressed on direct `/work` landing.
  - Verify `LiveWidgetsStrip` hides cleanly when both `spotify` and `github` are `null`.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run src/components/minecraft/__tests__/minecraftModules.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement all 6 Minecraft × Chalk storefront modules**
  - Keep every component under `200` lines and strictly token-driven.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/components/minecraft/__tests__/minecraftModules.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/components/minecraft/
  git commit -m "feat(minecraft): add Chalk Diorama, 1-9 hotkey Hotbar, Status Effects filter, Advancements, PortalSwitch, and Live Widgets"
  ```

---

### Task 12: Profile Chrome, All 5 Header Styles, 4 Collection Layouts, 7 Display Modes & 9 Universal Pro Blocks

**Files:**
- Create: `src/components/profile/TopBar.tsx`, `src/components/profile/ProfileHeader.tsx`, `src/components/profile/CollectionSection.tsx`, `src/components/profile/ProfileFooter.tsx`
- Create: `src/components/cards/cardShared.tsx`, `src/components/cards/ClassicCard.tsx`, `src/components/cards/FeaturedCard.tsx`, `src/components/cards/CardsFanCard.tsx`, `src/components/cards/GridBentoCard.tsx`, `src/components/cards/CarouselCard.tsx`, `src/components/cards/ProfileHighlightCard.tsx`, `src/components/cards/SingleSpotlightCard.tsx`, `src/components/cards/UniversalBlockCard.tsx`, `src/components/cards/ContentItemRenderer.tsx`
- Test: `src/components/cards/__tests__/cardsAndChrome.test.tsx`

**Interfaces:**
- Consumes: `shared/schema.ts`, `shared/motifs.ts`, `shared/contentUtils.ts`, `shared/schedule.ts`, `src/components/common/*`, `src/components/minecraft/*`
- Produces:
  - `TopBar`, `ProfileHeader` (5 header styles + 6 chalk-voxel shapes + Recruiter `/work` overrides; `<h1>` displayName, `<p>` bio — never `<h2>` for bio!), `CollectionSection` (4 layouts + Biome pill + `<h2>` heading), `ProfileFooter` (Share CTA, QR trigger, Sound toggle, `contact@ths04.id.vn`, verbatim Mojang disclaimer).
  - `ContentItemRenderer` & all 7 Display Modes + 9 Block Types:
    - **Crucial Semantic Rule:** When effective action is `'link'` (external URL), `CardPrimaryTrigger` in `cardShared.tsx` renders a real `<a href={safeUrl} target="_blank" rel="noopener noreferrer me" onClick={() => onTrackClick(item)}>` (NOT `<button>` + `window.open()`!). Non-link actions (`embed`, `vault`, `file`, `vcard`, `ics`, `copy`) render `<button type="button">`.
    - Live `1000ms` interval countdown inside `EventFooterMeta` (cleans up on unmount, pauses/formats cleanly when past).
    - Sibling `ShareDotsButton` always `>= 44×44px` (`w-11 h-11`).

- [ ] **Step 1: Write failing tests in `src/components/cards/__tests__/cardsAndChrome.test.tsx`**
  - Verify external `social`/`link` items render genuine `<a href>` with `rel="noopener noreferrer me"` across `classic`, `featured`, `cards`, `grid`, `carousel`, `profile`, `single`, and `CollectionSection` `grid`/`carousel`/`showcase` tiles (ZERO `window.open` calls!).
  - Verify `ProfileHeader` uses `<h1>` for displayName, `<p>` for bio, renders all 5 header styles, and omits any follower counter.
  - Verify `EventFooterMeta` ticks countdown live under Vitest fake timers (`vi.advanceTimersByTime(2000)`).
  - Verify `ProfileFooter` displays verbatim Mojang disclaimer `"Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft."`.
  - Verify scheduled items outside `[publishAt, expireAt]` are hidden on public `CollectionSection` (**Review Focus #4**).

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run src/components/cards/__tests__/cardsAndChrome.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement Profile Chrome and all Card/Block components**
  - Memoize card action handlers via `useMemo`/`useCallback`; zero nested interactive elements; keep every file `<= 350` lines.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/components/cards/__tests__/cardsAndChrome.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/components/profile/ src/components/cards/
  git commit -m "feat(ui): implement 5 headers, 4 collection layouts, 7 display modes, and 9 Pro blocks with semantic links"
  ```

---

### Task 13: Public Interactive Modals (`ShareModal`, Sandboxed `MediaEmbedModal`, Canvas `VaultViewerModal`) & Public App Shell

**Files:**
- Create: `src/components/modals/ShareModal.tsx`, `src/components/modals/MediaEmbedModal.tsx`, `src/components/modals/VaultViewerModal.tsx`, `src/App.tsx`, `src/main.tsx`
- Test: `src/components/modals/__tests__/modalsAndApp.test.tsx`

**Interfaces:**
- Consumes: `ModalShell`, lazy `QrCodeSvg`, `ProfileHeader`, `CollectionSection`, `ProfileFooter`, `Minecraft` modules, `apiClient`, `shared/contentUtils.ts`
- Produces:
  - `ShareModal` (Profile & Per-Link modes, QR tab, 8 share targets, mobile/desktop Messenger handling).
  - `MediaEmbedModal` (renders `<iframe>` strictly with `sandbox` and `allow` returned by `detectSmartEmbed`, plus native `<audio>`, `<video>`, image lightbox, safe text preview).
  - `VaultViewerModal` (fetches `/api/vault/:docId/meta` signed page URLs, loads each flattened WebP onto an HTML5 `<canvas>` with `onContextMenu={(e) => e.preventDefault()}`, zero download/print UI, multi-page prev/next stepper).
  - `PublicBioLinkApp` (accepts optional `previewConfig`, `previewSurface`, `previewLocale`, `isPreview` props so `/studio` reuses the **100% identical public renderer** for Live Split-Screen Preview!).
  - `src/main.tsx` routes `/`, `/work`, and `React.lazy(() => import('./components/studio/StudioApp'))` strictly when `pathname.startsWith('/studio')`.

- [ ] **Step 1: Write failing tests in `src/components/modals/__tests__/modalsAndApp.test.tsx`**
  - Verify `MediaEmbedModal` sets `sandbox` on every iframe and blocks `javascript:` URLs.
  - Verify `VaultViewerModal` paints signed pages to `<canvas>`, exposes zero download/print links/buttons, and disables context menu.
  - Verify `App` reads initial hydrated `window.__HOWDIDWEGETHERE_BOOTSTRAP__`, supports `/` ↔ `/work` `PortalSwitch` updating `document.title` and `[data-surface]`, suppresses Advancement toasts on direct `/work` load, and fires `navigator.sendBeacon('/api/analytics/hit', ...)` on outbound link clicks.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run src/components/modals/__tests__/modalsAndApp.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement the 3 modals, `src/App.tsx`, and `src/main.tsx`**
  - Verify `StudioApp` is NEVER statically imported anywhere in `src/App.tsx` or `src/main.tsx`.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/components/modals/__tests__/modalsAndApp.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/components/modals/ src/App.tsx src/main.tsx
  git commit -m "feat(app): add sandboxed embeds, canvas Vault viewer, ShareModal, and code-split public App shell"
  ```

---

## Milestone 4: Live Split-Screen Studio, Analytics, Ops & `ths04.id.vn` Launch

### Task 14: Live Split-Screen Studio Shell & Interactive Preview Pane

**Files:**
- Create: `src/components/studio/StudioApp.tsx`, `src/components/studio/StudioPreviewPane.tsx`
- Test: `src/components/studio/__tests__/studioShell.test.tsx`

**Interfaces:**
- Consumes: `apiClient` (`/api/studio/state`, `PUT /api/studio/draft`), `PublicBioLinkApp` (in `isPreview` mode)
- Produces:
  - `StudioApp`: Fetches authenticated `/api/studio/state`, manages `draftConfig` state with `600ms` debounced auto-save to D1 (`Saving…` / `Draft saved` / `Unpublished changes` indicator), renders 55% Left Tabbed Workspace (6 tabs) + 45% Right `StudioPreviewPane` on desktop (`>= 1024px`) and Editor/Preview toggle on mobile.
  - `StudioPreviewPane`: Renders live `PublicBioLinkApp` with toolbar controls: **Mobile (`390px`) / Desktop (`100%`)**, **Overworld (`/`) / Recruiter (`/work`)**, **Draft / Published**, and **Locale (`EN` / `VI` / `DE`)**.

- [ ] **Step 1: Write failing tests in `src/components/studio/__tests__/studioShell.test.tsx`**
  - Verify `StudioApp` loads `/api/studio/state`, toggles preview between Mobile/Desktop, `/` vs `/work`, and `Draft` vs `Published`, and debounces `PUT /api/studio/draft` calls (`600ms`) when edits occur.
  - Verify `401`/`403` from `/api/studio/state` renders a clean Cloudflare Access sign-in prompt rather than crashing.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run src/components/studio/__tests__/studioShell.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `StudioApp.tsx` and `StudioPreviewPane.tsx`**
  - Keep both files `<= 350` lines; ensure preview link clicks open in preview toast or new tab without firing production analytics beacons.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/components/studio/__tests__/studioShell.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/components/studio/StudioApp.tsx src/components/studio/StudioPreviewPane.tsx src/components/studio/__tests__/studioShell.test.tsx
  git commit -m "feat(studio): add Live Split-Screen Studio shell with debounced D1 draft sync and interactive preview"
  ```

---

### Task 15: Studio Links Tab (`@dnd-kit`), Pro Item Editor & Add Content Catalog

**Files:**
- Create: `src/components/studio/LinksTab.tsx`, `src/components/studio/ItemEditorPanel.tsx`, `src/components/studio/ItemMetaFields.tsx`, `src/components/studio/AddContentCatalog.tsx`
- Test: `src/components/studio/__tests__/studioLinks.test.tsx`

**Interfaces:**
- Consumes: `@dnd-kit/core`, `@dnd-kit/sortable`, `shared/schema.ts`, `shared/motifs.ts`, `shared/contentUtils.ts`, `shared/schedule.ts`
- Produces:
  - `LinksTab`: Section CRUD, Biome & Audience (`both` | `personal` | `work`) selectors, 4 Collection Layout visual pickers, keyboard-accessible `@dnd-kit` item reordering & cross-section move, visibility toggle, duplicate/delete, schedule status badges (`Scheduled` / `Expired` / `Invalid`).
  - `ItemEditorPanel`: 7 Display Mode visual picker, 12 Chalk-Voxel Motif picker (`Auto` / `Icon only` / 12 motifs), Smart Embed 1-click converter, R2 direct file/image uploader (`POST /api/studio/media`), Link Scheduling inputs (`publishAt` / `expireAt`), Highlight style selector, Status Effect multi-tagger, and metadata editors for Commerce, Contact, Event, File/Vault, Profile, Text, Unlimited `mediaItems`.
  - `AddContentCatalog`: 8-category instant-search Linktree Pro template modal.

- [ ] **Step 1: Write failing tests in `src/components/studio/__tests__/studioLinks.test.tsx`**
  - Verify adding a template from `AddContentCatalog`, switching Display Mode to `carousel`, assigning a Chalk-Voxel Motif (`nether-portal`), setting `publishAt`/`expireAt` schedule, assigning `audience: 'work'`, uploading thumbnail to `/api/studio/media`, and reordering items updates `draftConfig` accurately and live-updates preview.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run src/components/studio/__tests__/studioLinks.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `LinksTab.tsx`, `ItemEditorPanel.tsx`, and `AddContentCatalog.tsx`**
  - Split metadata field sub-forms cleanly so no file exceeds `400` lines (zero monolith regression!).

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/components/studio/__tests__/studioLinks.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/components/studio/LinksTab.tsx src/components/studio/ItemEditorPanel.tsx src/components/studio/AddContentCatalog.tsx src/components/studio/__tests__/studioLinks.test.tsx
  git commit -m "feat(studio): add DnD Links tab, full Pro ItemEditorPanel, Chalk Motif picker, and AddContentCatalog"
  ```

---

### Task 16: Studio Appearance, `/work` Recruiter Overrides & Browser-Side PDF Redaction Vault Baker

**Files:**
- Create: `src/components/studio/AppearanceTab.tsx`, `src/components/studio/WorkAndVaultTab.tsx`, `src/lib/vaultPdfBaker.ts`
- Test: `src/components/studio/__tests__/studioAppearanceVault.test.tsx`

**Interfaces:**
- Consumes: `pdfjs-dist` (dynamic `import('pdfjs-dist')` inside `vaultPdfBaker.ts` ONLY), `POST /api/studio/vault`, `DELETE /api/studio/vault/:docId`
- Produces:
  - `AppearanceTab`: 5 Header Styles + 6 chalk-voxel shapes visual picker, identity/bio/avatar R2 uploader, 9-slot Hotbar editor, Status Effects editor, Hero Diorama toggle, and `EN` + optional `VI`/`DE` translation toggles & editors.
  - `vaultPdfBaker.ts`: `rasterizeLocalDocumentToCanvasPages(file: File): Promise<HTMLCanvasElement[]>`, `flattenRedactedWebpPages(canvases, redactionRectsByPage, watermarkText): Promise<Blob[]>` — permanently burns opaque chalk-slate redaction boxes and diagonal watermark (`Viewed on ths04.id.vn`) into WebP blobs and **never uploads the raw PDF**.
  - `WorkAndVaultTab`: `/work` Recruiter Header/Bio/CTA override editor, subtle Minecraft intensity toggle (`Off` vs `Subtle 3/10`), and interactive **PDF/Image Redaction Canvas** allowing drag-to-draw redaction boxes before uploading flattened WebP pages to `/api/studio/vault`.

- [ ] **Step 1: Write failing tests in `src/components/studio/__tests__/studioAppearanceVault.test.tsx`**
  - Verify `AppearanceTab` switches all 5 Header Styles + 6 shapes, adds Hotbar slots (capped at 9), and edits Status Effects.
  - Verify `WorkAndVaultTab` edits `/work` header override and `flattenRedactedWebpPages` sends ONLY `image/webp` blobs (never raw `.pdf` `File`!) to `POST /api/studio/vault`.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run src/components/studio/__tests__/studioAppearanceVault.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `AppearanceTab.tsx`, `vaultPdfBaker.ts`, and `WorkAndVaultTab.tsx`**
  - Configure `pdfjs-dist` worker cleanly via Vite asset URL inside Studio chunk only so public CSP & public JS bundle remain completely untouched.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/components/studio/__tests__/studioAppearanceVault.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/components/studio/AppearanceTab.tsx src/components/studio/WorkAndVaultTab.tsx src/lib/vaultPdfBaker.ts src/components/studio/__tests__/studioAppearanceVault.test.tsx
  git commit -m "feat(studio): add Appearance tab, /work Recruiter overrides, and browser-side PDF redaction Vault baker"
  ```

---

### Task 17: Studio Shortlinks, Analytics Charts, Server Avatar Sync, Live Widgets & Publish / OG-Baker / Rollback

**Files:**
- Create: `src/lib/ogCanvasRenderer.ts`, `src/components/studio/ShortlinksAnalyticsTab.tsx`, `src/components/studio/SyncAndWidgetsTab.tsx`, `src/components/studio/PublishHistoryTab.tsx`
- Test: `src/components/studio/__tests__/studioOpsPublish.test.tsx`

**Interfaces:**
- Consumes: `/api/studio/shortlinks/*`, `/api/studio/analytics`, `/api/studio/sync-avatars`, `/api/studio/publish`, `/api/studio/discard`, `/api/studio/rollback/:id`, `shared/sanitize.ts`
- Produces:
  - `ogCanvasRenderer.ts`: `renderOgCardPngBase64(config: SiteConfig, surface: 'overworld' | 'work'): Promise<string>` — renders crisp `1200×630` Nocturne Chalk × Minecraft social cards using HTML5 Canvas on Publish so `/og.png` and `/og/work.png` serve from R2 at `0ms` CPU!
  - `ShortlinksAnalyticsTab`: Branded `ths04.id.vn/:slug` CRUD with live reserved-slug validation + lightweight responsive SVG bar/sparkline analytics charts (`7d` / `30d` / `90d`, total views, clicks, CTR, `/` vs `/work`, top links, top referrers, countries, devices).
  - `SyncAndWidgetsTab`: Manage confirmed-connected social accounts for R2 auto-avatar sync (`Sync Now` button + status badges) + toggle Spotify Chalk Jukebox & GitHub Snapshot widgets.
  - `PublishHistoryTab`: Draft-vs-Published diff summary, 1-click **Publish Live** (bakes OG PNGs + calls `POST /api/studio/publish`), Discard Draft, JSON backup Export/Import (validated by `SiteConfigSchema`), and 20-revision Rollback list.

- [ ] **Step 1: Write failing tests in `src/components/studio/__tests__/studioOpsPublish.test.tsx`**
  - Verify `ShortlinksAnalyticsTab` blocks reserved slugs (`work`, `vi`) client-side before API call and renders 7d/30d/90d metrics cleanly.
  - Verify `PublishHistoryTab` invokes `renderOgCardPngBase64` for both `'overworld'` and `'work'`, submits `POST /api/studio/publish`, supports 1-click Rollback, and rejects malformed JSON imports with clear error list.
  - Verify `SyncAndWidgetsTab` triggers `POST /api/studio/sync-avatars` and displays synced R2 avatar status.

- [ ] **Step 2: Run test to verify fail**
  - Run: `npx vitest run src/components/studio/__tests__/studioOpsPublish.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `ogCanvasRenderer.ts`, `ShortlinksAnalyticsTab.tsx`, `SyncAndWidgetsTab.tsx`, and `PublishHistoryTab.tsx` (and wire all 6 tabs into `StudioApp.tsx`)**
  - Keep charts pure lightweight SVG (zero extra chart library bloat even inside `/studio`!).

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/components/studio/__tests__/studioOpsPublish.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  ```bash
  git add src/lib/ogCanvasRenderer.ts src/components/studio/
  git commit -m "feat(studio): add shortlinks, analytics charts, avatar sync UI, OG canvas baker, and 1-click publish/rollback"
  ```

---

### Task 18: Architecture Compliance Guards, CI/CD Cloudflare Deploy Pipeline & `ths04.id.vn` Launch Runbook

**Files:**
- Create: `tests/architectureGuards.test.ts`, `.github/workflows/deploy-cloudflare.yml`
- Delete: `.github/workflows/deploy.yml` (old GitHub Pages deploy workflow)
- Modify: `README.md` (complete v3 developer, Cloudflare D1/R2/KV/Access, DNS coexistence with `chronicles.ths04.id.vn` + `contact@ths04.id.vn`, and 2027-01-01 `.id.vn` launch guide)

**Interfaces:**
- Consumes: Built `dist/client/` bundle + all `src/components/**/*.tsx` files
- Produces:
  - Automated CI guard suite (`tests/architectureGuards.test.ts`) enforcing **Review Focus #5**:
    1. `0` hardcoded `#hex`/`rgba(...)` color literals in `src/components/**/*.tsx`.
    2. `0` occurrences of `backdrop-blur` / `backdrop-filter` across `src/`.
    3. `0` `window.open(` calls inside `src/components/cards/` and `src/components/profile/` (enforcing semantic `<a href>` across all cards and collection tiles).
    4. Every `.tsx` file in `src/components/` is `<= 400` lines.
    5. Built public entry JS chunk is `<= 95 kB` gzipped (`<= 80 kB` Brotli) and contains zero strings from `StudioApp` or `pdfjs-dist`.
  - `.github/workflows/deploy-cloudflare.yml`: runs `npm ci`, `npm run typecheck`, `npm run test:run`, `npm run build`, `npx vitest run tests/architectureGuards.test.ts`, and `npx wrangler deploy` (using `CLOUDFLARE_API_TOKEN` & `CLOUDFLARE_ACCOUNT_ID` secrets).

- [ ] **Step 1: Write `tests/architectureGuards.test.ts`**
  - Implement all 5 static & post-build bundle assertions directly reading `src/components/` and `dist/client/assets/*.js` (using Node `zlib.gzipSync` and `zlib.brotliCompressSync`).

- [ ] **Step 2: Write `.github/workflows/deploy-cloudflare.yml`, remove old `deploy.yml`, and write final `README.md`**
  - Document exact Cloudflare DNS setup table for `ths04.id.vn` (apex Worker), `chronicles.ths04.id.vn` (`CNAME` → `cname.vercel-dns.com`, **DNS Only / Grey Cloud**), future `*.ths04.id.vn`, and reserved `MX/TXT` records for the standalone `contact@ths04.id.vn` project.
  - Document Cloudflare Access Zero Trust policy setup for `/studio` and `/api/studio/*` + required Worker Secrets (`VAULT_HMAC_SECRET`, optional `GITHUB_TOKEN`, `YOUTUBE_API_KEY`, `SPOTIFY_*`).

- [ ] **Step 3: Run full end-to-end verification suite**
  - Run: `npm run typecheck ; npm run test:run ; npm run build ; npx vitest run tests/architectureGuards.test.ts ; npm audit --audit-level=high`
  - Expected:
    - `tsc --noEmit`: `0` errors
    - Full Vitest suite (client + worker): `100%` PASS in `< 25s`
    - `vite build`: clean split chunks (`public` entry `<= 95 kB` gzip / `<= 80 kB` Brotli, `StudioApp` & `pdfjs-dist` strictly in lazy chunks)
    - `architectureGuards.test.ts`: `100%` PASS (`0` hardcoded colors, `0` blur, `0` `window.open` cards, all `.tsx <= 400` lines)
    - `npm audit --audit-level=high`: `0` Critical/High vulnerabilities

- [ ] **Step 4: Commit final guards, CI/CD workflow, and v3 documentation**
  ```bash
  git add tests/architectureGuards.test.ts .github/workflows/ README.md
  git commit -m "chore(ci): add architecture/bundle compliance guards, Cloudflare deploy pipeline, and v3 launch runbook"
  ```
