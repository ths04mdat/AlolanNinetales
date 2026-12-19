# ToQGer Rainbow Line — Pastel Express Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign Minh Đạt's static GitHub Pages bio-link into a *Super Sentai ToQGer — Rainbow Line Pastel Express* experience backed by a 3-layer W3C DTCG Design System, 18 bespoke Canva/Freepik-style pastel vector raster assets (zero hand-coded decorative SVGs), refreshed railway-station copy and ambient steam/sparkle effects, and a visual 10-train Studio Ressha Picker for thumbnail-less links.

**Architecture:** A formal 3-layer token source (`src/styles/design-tokens.json`) generates `src/styles/design-tokens.css` consumed by `src/styles/theme.css` and React components. All decorative illustrations and 10 selectable Ressha train badges live as optimized WebP/PNG files in `public/assets/toqger/` (resolved via `resolveAssetUrl`) while personal URLs, animated avatar, live sync, real social/music photos, and existing PBKDF2-SHA256 Studio credentials remain intact. A shared `resolveItemThumbnail` helper enforces Direction 1 + Hybrid Ressha selection across every display mode and modal, paired with a `transformIndexHtml` hook in `vite.config.ts` that injects repo-rename-resilient absolute Open Graph URLs.

**Tech Stack:** React 19, TypeScript 5.7, Vite 6, Tailwind CSS 4, Vitest 3 + Testing Library, Lucide React, Sharp (dev-time asset transparency & WebP/PNG optimizer), `.agents/skills/design-system/scripts/generate-tokens.cjs`.

**Spec:** [docs/superpowers/specs/2026-12-19-toqger-rainbow-line-design.md](file:///d:/4_Projects/AlolanNinetales/docs/superpowers/specs/2026-12-19-toqger-rainbow-line-design.md)

## Global Constraints

- Zero remaining Pokémon / Alolan Ninetales visuals, copy, Pokédex `#038` labels, fox SVGs, icy frost `#D6EEFC` accents, or snowfall copy in user-facing UI.
- Zero hand-coded multi-path decorative SVG illustrations for trains, tracks, or stations (keep crisp monochrome brand logos in `BrandIcons.tsx` and Lucide UI icons only).
- Warm pastel cream-yellow palette (`#FFFDF6`, `#FFF8E2`, `#FAEDC8`, `#F4E1AB`, `#EBDCB8`) dominates `>= 85%` of visual area; desaturated pastel Rainbow Line tones accent trims, pills, and station badges only.
- WCAG AA contrast preserved (`#241C14` primary ink, `#6B5D4D` secondary ink on cream surfaces); decorative art uses `aria-hidden="true"` and `pointer-events-none`; `prefers-reduced-motion: reduce` disables ambient drift and hover transitions.
- Static GitHub Pages subpath safety: `vite.config.ts` keeps `base: process.env.BASE_PATH || './'`; all local assets resolve through `resolveAssetUrl('./assets/toqger/...')`; OG/Twitter tags resolve to absolute `https://` URLs via `SITE_URL` (default `https://ths04mdat.github.io/AlolanNinetales/`).
- Preserve Minh Đạt's exact personal identity (`Minh Đạt`, `@mdat.ths04`, `bạc 'hà' xỉu`, `./assets/media/avatar.gif`), all 16 real URLs, all existing real photo thumbnails, all 5 header styles, 7 display modes, 4 collection layouts, 5 modals, live sync, and exact existing PBKDF2-SHA256 `studioAuth` `salt` + `hash`.
- Decorative overlays (`flank-*`, `header-*`, `footer-*`, `crest-*`) have clean RGBA alpha transparency; total `public/assets/toqger/` footprint stays around `<= 2.0 MB`.

## Review Focus

1. **Legacy Alolan config import (`snowEnabled` / `snowIntensity` without `atmosphereEnabled`):** Importing a previously exported Alolan-era JSON must still pass `validateProfileConfig` and preserve its boolean toggle + intensity without crashing or silently defaulting to the wrong state. *(Pinned in Task 2)*
2. **Thumbnail priority + unsafe URL fallback + `'none'` opt-out:** Valid custom `thumbnailUrl` always beats `resshaId`; empty `thumbnailUrl` shows explicit `resshaId` or deterministic content-type Ressha default; `resshaId: 'none'` suppresses train art (showing monochrome icon/monogram); unsafe `thumbnailUrl` (`javascript:...`) is rejected safely without unescaped `<img>` rendering. *(Pinned in Task 2 & Task 5)*
3. **Invalid `resshaId` or `lineColor` in imported JSON:** Unknown train IDs or line colors must fail `validateProfileConfig` with clear error strings instead of rendering broken 404 image paths. *(Pinned in Task 2)*
4. **Canonical `SITE_URL` trailing-slash normalization for OG/Twitter meta tags:** Whether `SITE_URL` is supplied with or without a trailing slash (e.g. `https://example.com/bio` vs `https://example.com/bio/`), built `index.html` must emit clean `https://.../assets/toqger/og-thumbnail.png` with zero double slashes (`//assets`). *(Pinned in Task 4)*
5. **Reduced-motion guard & Studio Ressha override UX:** Under `prefers-reduced-motion: reduce`, `ResshaAtmosphere` renders zero motes and toggling shows an explanatory toast; in Studio, picking a Ressha while a custom `thumbnailUrl` is set preserves the photo and reveals a working 1-click "Use Ressha instead" button. *(Pinned in Task 6 & Task 7)*

---

## File Structure Map

- **Assets & Optimization:**
  - `scripts/optimize-toqger-assets.mjs` — Sharp-based RGBA background keying/feathering, WebP compression, and multi-size PNG favicon/OG generation.
  - `public/assets/toqger/*.webp`, `public/assets/toqger/crest-express.png`, `public/assets/toqger/og-thumbnail.png`, `public/assets/toqger/ressha/*.webp` (10 trains), `public/favicon-32x32.png`, `public/favicon-64x64.png`, `public/apple-touch-icon.png` (and delete `public/favicon.svg`).
- **Data, Types & Validation:**
  - `src/data/resshaCatalog.ts` + `src/data/resshaCatalog.test.ts` — 10-train catalog, types, and `resolveItemThumbnail`.
  - `src/types/config.ts`, `src/lib/configValidation.ts`, `src/lib/draftStorage.ts`, `src/data/profile.config.json`, `src/test/fixtures/seed.profile.config.json`.
- **3-Layer Design System:**
  - `src/styles/design-tokens.json`, `src/styles/design-tokens.css` (generated), `src/styles/theme.css`, `src/styles/designTokens.test.ts`.
- **Build & Hosting Metadata:**
  - `vite.config.ts`, `index.html`, `.github/workflows/deploy.yml`, `README.md`.
- **UI Components:**
  - Create: `src/components/icons/ToqgerArtwork.tsx`, `src/components/theme/ResshaAtmosphere.tsx`, `src/components/modals/StationPassModal.tsx`, `src/components/studio/ResshaPicker.tsx`.
  - Delete: `src/components/icons/AlolanNinetalesArt.tsx`, `src/components/theme/AlolanAtmosphere.tsx`, `src/components/modals/AlolanAboutModal.tsx`.
  - Modify: `src/components/icons/BrandIcons.tsx`, `src/components/common/SafeImage.tsx`, `src/components/common/ModalShell.tsx`, `src/components/cards/*`, `src/components/header/*`, `src/components/layout/*`, `src/components/modals/*`, `src/components/studio/*`, `src/App.tsx`.

---

### Task 1: Generate & Optimize Bespoke Pastel ToQGer Vector Illustration Suite

**Files:**
- Create: `scripts/optimize-toqger-assets.mjs`
- Create: `public/assets/toqger/flank-steam-express.webp`, `public/assets/toqger/flank-shinkansen-convoy.webp`, `public/assets/toqger/header-rainbow-arch.webp`, `public/assets/toqger/footer-mini-train.webp`, `public/assets/toqger/about-rainbow-terminal.webp`, `public/assets/toqger/crest-express.png`, `public/assets/toqger/og-thumbnail.png`
- Create: `public/assets/toqger/ressha/{red-steam,blue-shinkansen,yellow-commuter,green-express,pink-local,build-orange,hyper-gold,diesel-utility,fire-rescue,shield-police}.webp`
- Create: `public/favicon-32x32.png`, `public/favicon-64x64.png`, `public/apple-touch-icon.png`
- Delete: `public/favicon.svg`
- Modify: `package.json` (add `sharp` devDependency)
- Test: `src/data/toqgerAssets.test.ts`

**Interfaces:**
- Produces: Static local assets at exact relative paths under `public/assets/toqger/`, `public/assets/toqger/ressha/<resshaId>.webp`, and `public/favicon-*.png` / `public/apple-touch-icon.png` consumed by Tasks 2, 4, 5, 6, and 7.

- [ ] **Step 1: Write the failing asset manifest test**

Create `src/data/toqgerAssets.test.ts` checking with Node `fs` + `path` that:
1. All 7 scene/brand files (`flank-steam-express.webp`, `flank-shinkansen-convoy.webp`, `header-rainbow-arch.webp`, `footer-mini-train.webp`, `about-rainbow-terminal.webp`, `crest-express.png`, `og-thumbnail.png`) exist in `public/assets/toqger/` and are non-empty.
2. All 10 Ressha files (`red-steam.webp`, `blue-shinkansen.webp`, `yellow-commuter.webp`, `green-express.webp`, `pink-local.webp`, `build-orange.webp`, `hyper-gold.webp`, `diesel-utility.webp`, `fire-rescue.webp`, `shield-police.webp`) exist in `public/assets/toqger/ressha/`.
3. `public/favicon-32x32.png`, `public/favicon-64x64.png`, and `public/apple-touch-icon.png` exist, while legacy `public/favicon.svg` does not exist.
4. Combined size of `public/assets/toqger/` is `<= 2.5 * 1024 * 1024` bytes (target `<= 2.0 MB`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/data/toqgerAssets.test.ts`
Expected: FAIL (missing `public/assets/toqger/*` files and legacy `public/favicon.svg` still exists).

- [ ] **Step 3: Install `sharp` devDependency and write `scripts/optimize-toqger-assets.mjs`**

Run: `npm install -D sharp`
Create `scripts/optimize-toqger-assets.mjs` supporting:
- `--key-bg` flood-fill edge background removal (samples corner pixels, removes solid flat white/cream backdrop connected to image border with soft 2-pixel anti-aliased alpha feather so interiors stay 100% opaque).
- Resize & output WebP (`quality: 86`, `alphaQuality: 95`) for scenes and `256×256` Ressha thumbnails.
- Generate `favicon-32x32.png`, `favicon-64x64.png`, `apple-touch-icon.png` (`180×180`) centered on a `#FFF8E2` rounded-square badge with warm `#D9C596` rim from `crest-express.png`.
- Resize/crop `og-thumbnail.png` to exact `1200×630` PNG.

- [ ] **Step 4: Generate all 18 bespoke Canva/Freepik-style pastel ToQGer illustrations via `image-generator`**

Generate raw illustrations into `<Artifact Directory>/scratch/toqger-raw/` in cohesive batches using the shared art direction lock (flat Canva/Freepik vector pastel, warm `#5C4938` soft contours, `#FFF8E2`/`#F4E1AB` buttercream-yellow base, muted pastel Rainbow Line tones, isolated on solid flat `#FFFFFF` backdrop for transparent overlays so edge-keying produces crystal-clear alpha):
- Batch 1 (Hero & Chrome): `flank-steam-express`, `flank-shinkansen-convoy`, `header-rainbow-arch`, `footer-mini-train`, `about-rainbow-terminal`, `crest-express`, `og-thumbnail`.
- Batch 2 (Core 5 + Build Ressha): `red-steam`, `blue-shinkansen`, `yellow-commuter`, `green-express`, `pink-local`, `build-orange`.
- Batch 3 (Flagship & Support Ressha): `hyper-gold`, `diesel-utility`, `fire-rescue`, `shield-police`.

Visually inspect EVERY generated image via `read_file`; regenerate any asset that has text artifacts, harsh shadows, or off-palette neon tones.

- [ ] **Step 5: Run `scripts/optimize-toqger-assets.mjs`, remove `public/favicon.svg`, and visually inspect processed outputs**

Run: `node scripts/optimize-toqger-assets.mjs`
Delete `public/favicon.svg`. Visually spot-check processed transparent assets (`crest-express.png`, `flank-steam-express.webp`, `about-rainbow-terminal.webp`, `og-thumbnail.png`, and representative Ressha badges) with `read_file` to verify zero halos or clipping.

- [ ] **Step 6: Run asset manifest test to verify it passes**

Run: `npx vitest run src/data/toqgerAssets.test.ts`
Expected: PASS (all 18 assets present, favicons generated, `favicon.svg` removed, total size within budget).

- [ ] **Step 7: Commit**

```powershell
git add package.json package-lock.json scripts/optimize-toqger-assets.mjs public/assets/toqger public/favicon-32x32.png public/favicon-64x64.png public/apple-touch-icon.png src/data/toqgerAssets.test.ts
git rm public/favicon.svg
git commit -m "feat(assets): add pastel ToQGer vector illustration suite and favicons"
```

---

### Task 2: Ressha Catalog, Schema Types, Visual Resolver & Legacy Config Validation

**Files:**
- Create: `src/data/resshaCatalog.ts`
- Modify: `src/types/config.ts`
- Modify: `src/lib/configValidation.ts`
- Modify: `src/lib/draftStorage.ts`
- Modify: `src/lib/contentUtils.ts`
- Test: `src/data/resshaCatalog.test.ts`, `src/lib/configValidation.test.ts`, `src/lib/draftStorage.test.ts`, `src/lib/contentUtils.test.ts`

**Interfaces:**
- Consumes: `public/assets/toqger/ressha/*.webp` paths from Task 1.
- Produces:
  - `src/types/config.ts`:
    - `export type ResshaId = 'red-steam' | 'blue-shinkansen' | 'yellow-commuter' | 'green-express' | 'pink-local' | 'build-orange' | 'hyper-gold' | 'diesel-utility' | 'fire-rescue' | 'shield-police'`
    - `export type ResshaSelection = ResshaId | 'none'`
    - `export type ResshaCategory = 'steam' | 'electric' | 'support'`
    - `export type ResshaLineColor = 'red' | 'blue' | 'yellow' | 'green' | 'pink' | 'orange' | 'gold' | 'diesel'`
    - `LinkItem.resshaId?: ResshaSelection`
    - `Section.lineCode?: string`, `Section.lineColor?: ResshaLineColor`
    - `ThemeSettings`: `{ atmosphereEnabled?: boolean; atmosphereIntensity?: 'subtle' | 'gentle' | 'off'; snowEnabled?: boolean; snowIntensity?: 'subtle' | 'gentle' | 'off'; showQrWidget?: boolean }`
  - `src/data/resshaCatalog.ts`:
    - `export const RESSHA_IDS: readonly ResshaId[]`
    - `export const RESSHA_LINE_COLORS: readonly ResshaLineColor[]`
    - `export const RESSHA_CATALOG: readonly ResshaSpec[]`
    - `export const RESSHA_LINE_META: Record<ResshaLineColor, { softBg: string; border: string; ink: string; label: string }>`
    - `export function getResshaById(id?: string): ResshaSpec | undefined`
    - `export function getDefaultResshaIdForItem(item: Pick<LinkItem, 'contentType' | 'icon' | 'platformBadge'>): ResshaId`
    - `export interface ResolvedItemVisual { kind: 'photo' | 'ressha' | 'icon'; imageUrl?: string; fallbackUrl?: string; ressha?: ResshaSpec; iconName?: string }`
    - `export function resolveItemThumbnail(item: LinkItem): ResolvedItemVisual`
  - `src/lib/configValidation.ts`:
    - `export function resolveAtmosphereSettings(theme: ThemeSettings): { enabled: boolean; intensity: 'subtle' | 'gentle' | 'off' }`
    - Extended `validateProfileConfig` validating `resshaId`, `lineCode`, `lineColor`, and accepting either `theme.atmosphereEnabled` OR legacy `theme.snowEnabled`.
  - `src/lib/draftStorage.ts`:
    - `STUDIO_UNLOCKED_STORAGE_KEY = 'toqger_studio_unlocked_v1'`
    - `STUDIO_DRAFT_STORAGE_KEY = 'toqger_studio_draft_v1'`

- [ ] **Step 1: Write failing tests for Ressha catalog, `resolveItemThumbnail`, validation & storage keys**

1. Create `src/data/resshaCatalog.test.ts` testing:
   - `RESSHA_CATALOG` contains all 10 unique `RESSHA_IDS` across `steam`, `electric`, `support`.
   - `resolveItemThumbnail` returns `{ kind: 'photo', imageUrl }` when `thumbnailUrl` is valid even if `resshaId` is also set (Direction 1 priority).
   - `resolveItemThumbnail` returns `{ kind: 'ressha', ressha }` with `./assets/toqger/ressha/hyper-gold.webp` when `thumbnailUrl` is absent and `resshaId: 'hyper-gold'`.
   - `resolveItemThumbnail` returns `{ kind: 'icon' }` when `thumbnailUrl` is absent and `resshaId: 'none'`.
   - `resolveItemThumbnail` returns deterministic default Ressha (`diesel-utility` for `icon: 'github'`, `hyper-gold` for `icon: 'award'`, `red-steam` for generic link) when both `thumbnailUrl` and `resshaId` are omitted.
   - `resolveItemThumbnail` rejects unsafe `thumbnailUrl: 'javascript:alert(1)'` and does NOT return `kind: 'photo'` with that string (Review Focus #2).
2. Extend `src/lib/configValidation.test.ts` testing:
   - Valid `resshaId: 'diesel-utility'`, `resshaId: 'none'`, `lineCode: '01'`, `lineColor: 'gold'` pass.
   - Invalid `resshaId: 'shadow-line'` and invalid `lineColor: 'neon-purple'` fail with descriptive errors (Review Focus #3).
   - Legacy config with only `theme: { snowEnabled: false, snowIntensity: 'gentle' }` (no `atmosphereEnabled`) passes `validateProfileConfig` and `resolveAtmosphereSettings` returns `{ enabled: false, intensity: 'gentle' }` (Review Focus #1).
   - New config with `theme: { atmosphereEnabled: true, atmosphereIntensity: 'subtle' }` passes without requiring `snowEnabled`.
3. Update `src/lib/draftStorage.test.ts` asserting `toqger_studio_unlocked_v1` and `toqger_studio_draft_v1`.
4. Update `src/lib/contentUtils.test.ts` asserting generated `.ics` calendar payloads use `PRODID:-//ToQGer Rainbow Line//BioLink//EN` and `@toqger-rainbow-line.local`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/data/resshaCatalog.test.ts src/lib/configValidation.test.ts src/lib/draftStorage.test.ts src/lib/contentUtils.test.ts`
Expected: FAIL (`resshaCatalog` module missing, validation errors, old storage key names, old `.ics` PRODID).

- [ ] **Step 3: Update `src/types/config.ts`, create `src/data/resshaCatalog.ts`, update `src/lib/configValidation.ts`, `src/lib/draftStorage.ts`, and `src/lib/contentUtils.ts`**

- Implement `RESSHA_CATALOG` with all 10 entries matching Spec §5.2 (`red-steam`, `blue-shinkansen`, `yellow-commuter`, `green-express`, `pink-local`, `build-orange`, `hyper-gold`, `diesel-utility`, `fire-rescue`, `shield-police`) and `RESSHA_LINE_META` mapping each `ResshaLineColor` to soft pastel pill background, border, and ink CSS tokens.
- Implement `resolveItemThumbnail(item)`:
  - If `item.thumbnailUrl?.trim()` is present: validate with `sanitizeImageUrl`. If valid, return `{ kind: 'photo', imageUrl: safe, fallbackUrl: item.fallbackThumbnailUrl }`. If unsafe, return `{ kind: 'icon', iconName: item.icon }` (preserving safe fallback without bypassing URL sanitization tests!).
  - If `item.resshaId === 'none'`: return `{ kind: 'icon', iconName: item.icon }`.
  - If `item.resshaId` resolves in `RESSHA_CATALOG`: return `{ kind: 'ressha', imageUrl: ressha.thumbnailUrl, ressha, iconName: item.icon }`.
  - Else (`text` / `divider` excluded): auto-pick via `getDefaultResshaIdForItem(item)` and return `{ kind: 'ressha', imageUrl: ressha.thumbnailUrl, ressha, iconName: item.icon }`.
- In `configValidation.ts`, implement `resolveAtmosphereSettings(theme)` preferring `theme.atmosphereEnabled ?? theme.snowEnabled ?? true` and `theme.atmosphereIntensity ?? theme.snowIntensity ?? 'subtle'`, and require at least one boolean (`atmosphereEnabled` or `snowEnabled`) in `validateProfileConfig`.
- Update `draftStorage.ts` keys to `toqger_studio_unlocked_v1` and `toqger_studio_draft_v1`.
- Update `contentUtils.ts` `.ics` generator metadata to `PRODID:-//ToQGer Rainbow Line//BioLink//EN` and `@toqger-rainbow-line.local`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/data/resshaCatalog.test.ts src/lib/configValidation.test.ts src/lib/draftStorage.test.ts src/lib/contentUtils.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/types/config.ts src/data/resshaCatalog.ts src/data/resshaCatalog.test.ts src/lib/configValidation.ts src/lib/configValidation.test.ts src/lib/draftStorage.ts src/lib/draftStorage.test.ts src/lib/contentUtils.ts src/lib/contentUtils.test.ts
git commit -m "feat(schema): add 10-train ToQGer Ressha catalog, visual resolver, and atmosphere schema"
```

---

### Task 3: Formal 3-Layer Design System Tokens (`design-tokens.json` → `design-tokens.css`) & Theme CSS

**Files:**
- Create: `src/styles/design-tokens.json`
- Create: `src/styles/design-tokens.css` (generated via `generate-tokens.cjs`)
- Modify: `src/styles/theme.css`
- Test: `src/styles/designTokens.test.ts`

**Interfaces:**
- Produces:
  - Generated 3-layer CSS custom properties (`--primitive-*`, `--color-*`, `--gradient-rainbow-line`, `--shell-*`, `--item-*`, `--glass-btn-*`, `--crest-btn-*`, `--station-pill-*`, `--avatar-halo`, plus backward-compatible `--ink-primary`, `--ink-secondary`, `--card-surface` aliases).
  - Theme utility classes in `src/styles/theme.css`: `.tq-card-shell`, `.tq-rainbow-ribbon`, `.tq-item-surface`, `.tq-glass-btn`, `.tq-fan-stage`, `.tq-fan-card`, `.tq-fan-front`, `.tq-fan-left`, `.tq-fan-right`, `.tq-shape-{lobe,squircle,arch,flower,hexagon,star}`, `.tq-hero-feather`, `.tq-cutout-feather`, `.tq-steam-mote`, `.tq-modal-enter`.

- [ ] **Step 1: Write failing design-system token test**

Create `src/styles/designTokens.test.ts` asserting:
1. `src/styles/design-tokens.json` parses cleanly with `primitive`, `semantic`, and `component` top-level objects.
2. `src/styles/design-tokens.css` contains `/* === PRIMITIVES === */`, `/* === SEMANTIC === */`, `/* === COMPONENTS === */`, `--primitive-color-cream-50: #FFFDF6;`, `--primitive-color-cream-400: #EBDCB8;`, `--primitive-color-ink-900: #241C14;`, and `--color-focus-ring: #3A6992;`.
3. `src/styles/theme.css` imports `./design-tokens.css`, defines `.tq-card-shell`, `.tq-rainbow-ribbon`, `.tq-item-surface`, `.tq-steam-mote`, and contains zero occurrences of `Alolan`, `Ninetales`, `#D6EEFC`, or `an-snow-drift`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/styles/designTokens.test.ts`
Expected: FAIL (`design-tokens.json` and `design-tokens.css` missing; `theme.css` still has Alolan tokens).

- [ ] **Step 3: Author `src/styles/design-tokens.json`, generate `src/styles/design-tokens.css`, and rewrite `src/styles/theme.css`**

- Write `src/styles/design-tokens.json` with exact Primitive, Semantic, and Component tokens from Spec §5.1.
- Generate CSS:
  `node .agents/skills/design-system/scripts/generate-tokens.cjs --config src/styles/design-tokens.json -o src/styles/design-tokens.css`
- Update `src/styles/theme.css` to `@import "./design-tokens.css";`, style `html, body` with warm buttercream-honey sunlight glows (zero icy frost), define `.tq-card-shell`, `.tq-rainbow-ribbon` (`height: 3px; background: var(--gradient-rainbow-line);`), `.tq-item-surface`, `.tq-glass-btn`, `.tq-fan-*`, `.tq-shape-*`, `.tq-hero-feather`, `.tq-cutout-feather`, `@keyframes tq-steam-rise` (gentle upward drifting steam puffs & sparkles), `.tq-modal-enter`, and `@media (prefers-reduced-motion: reduce)`.

- [ ] **Step 4: Run token tests & verify token script**

Run: `npx vitest run src/styles/designTokens.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/styles/design-tokens.json src/styles/design-tokens.css src/styles/theme.css src/styles/designTokens.test.ts
git commit -m "feat(design-system): add 3-layer ToQGer pastel cream-gold tokens and theme stylesheet"
```

---

### Task 4: Build Pipeline (`SITE_URL` OG Injection), `index.html`, Seed Config & Deploy Workflow

**Files:**
- Modify: `vite.config.ts`
- Modify: `index.html`
- Modify: `.github/workflows/deploy.yml`
- Modify: `src/data/profile.config.json`
- Modify: `src/test/fixtures/seed.profile.config.json`
- Test: `src/test/smoke.test.ts`

**Interfaces:**
- Consumes: Task 1 favicons/OG asset paths and Task 2 schema fields (`resshaId`, `lineCode`, `lineColor`, `atmosphereEnabled`, `atmosphereIntensity`).
- Produces:
  - `normalizeSiteUrl(raw?: string): string` exported or tested helper normalizing trailing slashes (defaulting to `'https://ths04mdat.github.io/AlolanNinetales/'`).
  - Updated `src/data/profile.config.json` with exact ToQGer station sections (`LINE 01`, `LINE 02`, `LINE 03`), `diesel-utility` on GitHub, `hyper-gold` on My best Achievement, and preserved personal URLs + PBKDF2 `studioAuth`.

- [ ] **Step 1: Write failing tests in `src/test/smoke.test.ts`**

Update `src/test/smoke.test.ts` to assert:
1. Seed `profile.config.json` passes `validateProfileConfig`, has `pageTitle: "Minh Đạt (@mdat.ths04) · Rainbow Line Express"`, preserves `displayName: "Minh Đạt"`, `bio: "bạc 'hà' xỉu"`, 16 items, exact existing PBKDF2 `studioAuth.salt` & `hash`.
2. Sections have `lineCode` `'01'`, `'02'`, `'03'` and German station titles (`Soziale Medien`, `Musik Express`, `Arbeitszimmer Depot`).
3. `item-github` has `resshaId: 'diesel-utility'` and `item-achievement` has `resshaId: 'hyper-gold'`; existing photo-backed social/music items keep their `thumbnailUrl` intact.
4. `index.html` links PNG favicons (`./favicon-32x32.png`, `./favicon-64x64.png`, `./apple-touch-icon.png`), loads `Plus Jakarta Sans` + `IBM Plex Sans` + `JetBrains Mono`, contains `%SITE_URL%assets/toqger/og-thumbnail.png` placeholder (with zero Alolan/fox references), and `normalizeSiteUrl` strips extra trailing slashes cleanly (Review Focus #4).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/test/smoke.test.ts`
Expected: FAIL (old Alolan titles, missing `lineCode`/`resshaId`, old `index.html` SVG favicon).

- [ ] **Step 3: Update `vite.config.ts`, `index.html`, `.github/workflows/deploy.yml`, `src/data/profile.config.json`, and `src/test/fixtures/seed.profile.config.json`**

- Create tiny `normalizeSiteUrl` helper (exported from `src/lib/siteUrl.ts` or inline + imported in `vite.config.ts`) and a Vite `transformIndexHtml` plugin in `vite.config.ts` replacing `%SITE_URL%` with `normalizeSiteUrl(process.env.SITE_URL)` (default `'https://ths04mdat.github.io/AlolanNinetales/'`).
- Update `index.html` with `#EBDCB8` theme-color, new title, PNG favicons + apple touch icon, Google Fonts (`Plus Jakarta Sans:wght@500;600;700`, `IBM Plex Sans:wght@400;500;600;700`, `JetBrains Mono:wght@500;600`), and Open Graph + Twitter meta tags referencing `%SITE_URL%assets/toqger/og-thumbnail.png`.
- Update `.github/workflows/deploy.yml` build step `env:` to include:
  `SITE_URL: ${{ vars.SITE_URL || format('https://{0}.github.io/{1}/', github.repository_owner, github.event.repository.name) }}`
- Update `src/data/profile.config.json` and `src/test/fixtures/seed.profile.config.json` per Spec §5.3 while preserving every URL, follower account, avatar/thumbnail, and PBKDF2 hash verbatim.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/test/smoke.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add vite.config.ts index.html .github/workflows/deploy.yml src/lib/siteUrl.ts src/data/profile.config.json src/test/fixtures/seed.profile.config.json src/test/smoke.test.ts
git commit -m "feat(config): wire ToQGer seed stations, PNG favicons, and repo-rename-safe OG metadata"
```

---

### Task 5: Replace Decorative SVGs with ToQGer Pastel Artwork & Upgrade Cards/Sections

**Files:**
- Create: `src/components/icons/ToqgerArtwork.tsx`
- Delete: `src/components/icons/AlolanNinetalesArt.tsx`
- Modify: `src/components/icons/BrandIcons.tsx`
- Modify: `src/components/common/SafeImage.tsx`
- Modify: `src/components/cards/cardShared.tsx`
- Modify: `src/components/cards/ClassicCard.tsx`, `FeaturedCard.tsx`, `CardsFanCard.tsx`, `GridBentoCard.tsx`, `CarouselCard.tsx`, `ProfileHighlightCard.tsx`, `SingleSpotlightCard.tsx`, `UniversalBlockCard.tsx`
- Modify: `src/components/layout/CollectionSection.tsx`
- Test: `src/components/common/SafeImage.test.tsx`, `src/components/common/UiPrimitives.test.tsx`, `src/components/cards/DisplayModes.test.tsx`, `src/components/cards/ContentItemRenderer.test.tsx`, `src/components/layout/CollectionSection.test.tsx`

**Interfaces:**
- Consumes: `resolveAssetUrl` (`src/lib/configValidation.ts`), `resolveItemThumbnail` & `RESSHA_LINE_META` (`src/data/resshaCatalog.ts`), Task 1 assets, Task 3 `.tq-*` classes.
- Produces:
  - `src/components/icons/ToqgerArtwork.tsx`:
    - `ToqgerCrestIcon({ className? })` (`<img>` pointing to `./assets/toqger/crest-express.png`, `data-icon="toqger-express-crest"`)
    - `ToqgerLeftFlankArt({ className? })` (`./assets/toqger/flank-steam-express.webp`, `data-toqger-art="flank-left"`)
    - `ToqgerRightFlankArt({ className? })` (`./assets/toqger/flank-shinkansen-convoy.webp`, `data-toqger-art="flank-right"`)
    - `ToqgerHeaderArchArt({ className? })` (`./assets/toqger/header-rainbow-arch.webp`, `data-toqger-art="header-arch"`)
    - `ToqgerFooterTrainDivider({ className? })` (`./assets/toqger/footer-mini-train.webp`, `data-toqger-art="footer-divider"`)
    - `ToqgerTerminalPortrait({ className? })` (`./assets/toqger/about-rainbow-terminal.webp`, `data-toqger-art="modal-portrait"`)
  - `src/components/cards/cardShared.tsx`: `RainbowLineFallback({ resshaId?, iconName?, label?, variant?, className? })`.

- [ ] **Step 1: Update/write failing tests for cards, `SafeImage`, `CollectionSection`, and artwork primitives**

Update:
- `src/components/cards/DisplayModes.test.tsx`:
  - Assert `ClassicCard` renders `resshaId: 'diesel-utility'` image (`./assets/toqger/ressha/diesel-utility.webp`) when `thumbnailUrl` is absent, renders custom `thumbnailUrl` over `resshaId` when both exist, renders monochrome SVG icon when `resshaId: 'none'` (and `icon: 'github'`), and renders safe fallback without raw `<img>` on `javascript:alert(1)` (Review Focus #2).
  - Assert `CardsFanCard` uses `.tq-fan-stage`, `.tq-fan-front`, `.tq-fan-left`, `.tq-fan-right` and renders `RainbowLineFallback` on sparse media.
  - Assert `FeaturedCard`, `GridBentoCard`, `CarouselCard`, `ProfileHighlightCard`, `SingleSpotlightCard` resolve `resolveItemThumbnail` cleanly.
- `src/components/layout/CollectionSection.test.tsx`:
  - Assert section heading renders `LINE 01` station pill when `section.lineCode` is set and renders Ressha artwork in `grid`/`carousel`/`showcase` tiles for thumbnail-less items.
- `src/components/common/SafeImage.test.tsx` & `UiPrimitives.test.tsx` & `ContentItemRenderer.test.tsx`:
  - Replace Alolan fox assertions with `ToqgerArtwork` raster `<img>` assertions (`data-icon="toqger-express-crest"`, `data-toqger-art`, zero `<svg data-alolan-fox-art>`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/cards/DisplayModes.test.tsx src/components/cards/ContentItemRenderer.test.tsx src/components/layout/CollectionSection.test.tsx src/components/common/SafeImage.test.tsx`
Expected: FAIL (missing `ToqgerArtwork`, old `.an-*` classes, `ClassicCard` does not resolve `resshaId` yet).

- [ ] **Step 3: Create `ToqgerArtwork.tsx`, delete `AlolanNinetalesArt.tsx`, update `BrandIcons.tsx`, `SafeImage.tsx`, all card components, and `CollectionSection.tsx`**

- Build `ToqgerArtwork.tsx` using clean `<img>` elements via `resolveAssetUrl` (`aria-hidden="true"`, `draggable={false}`, `loading="lazy"` on flanks/divider/portrait and `loading="eager"` on crest/header).
- Update `BrandIcons.tsx` to export `ToqgerCrestIcon`, `SparklesIcon` / `CloudIcon` (from Lucide for ambient toggle), and route `'toqger' | 'ressha' | 'train' | 'crest'` to `ToqgerCrestIcon`.
- Update `SafeImage.tsx` fallback styling to warm buttercream-honey tokens (`TQ` default monogram).
- Update `cardShared.tsx` (`RainbowLineFallback` showing miniature Ressha illustration or pastel train emblem) and all 7 card components + `UniversalBlockCard.tsx` + `CollectionSection.tsx` to use `resolveItemThumbnail(item)`, `.tq-item-surface`, `.tq-fan-*`, `.tq-glass-btn`, and render the subtle `LINE {lineCode}` pastel station pill beside `section.title`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/cards/DisplayModes.test.tsx src/components/cards/ContentItemRenderer.test.tsx src/components/layout/CollectionSection.test.tsx src/components/common/SafeImage.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/icons/ToqgerArtwork.tsx src/components/icons/BrandIcons.tsx src/components/common/SafeImage.tsx src/components/common/SafeImage.test.tsx src/components/cards src/components/layout/CollectionSection.tsx src/components/layout/CollectionSection.test.tsx
git rm src/components/icons/AlolanNinetalesArt.tsx
git commit -m "feat(ui): replace decorative fox SVGs with ToQGer pastel artwork and Ressha card thumbnails"
```

---

### Task 6: Redesign Atmosphere, Header, TopBar, Footer, Modals & App Shell

**Files:**
- Create: `src/components/theme/ResshaAtmosphere.tsx`
- Delete: `src/components/theme/AlolanAtmosphere.tsx`
- Create: `src/components/modals/StationPassModal.tsx`
- Delete: `src/components/modals/AlolanAboutModal.tsx`
- Modify: `src/components/header/TopBar.tsx`, `src/components/header/ProfileHeader.tsx`
- Modify: `src/components/layout/ProfileFooter.tsx`, `src/components/layout/DesktopQrWidget.tsx`
- Modify: `src/components/common/ModalShell.tsx`, `src/components/modals/ShareModal.tsx`, `src/components/modals/FollowersModal.tsx`, `src/components/modals/MediaEmbedModal.tsx`
- Modify: `src/App.tsx`
- Test: `src/components/common/UiPrimitives.test.tsx`, `src/components/header/ProfileHeader.test.tsx`, `src/components/modals/Modals.test.tsx`, `src/App.integration.test.tsx`

**Interfaces:**
- Consumes: `ToqgerArtwork.tsx` (Task 5), `resolveAtmosphereSettings` (Task 2), `resolveItemThumbnail` (Task 2), Task 3 CSS tokens/classes.
- Produces:
  - `ResshaAtmosphere({ atmosphereEnabled: boolean; atmosphereIntensity?: 'subtle' | 'gentle' | 'off' })`
  - `StationPassModal({ isOpen, profile, studioAuth, atmosphereEnabled, isUnlocked, onToggleAtmosphere, onUnlockSuccess, onOpenStudio, onClose })`

- [ ] **Step 1: Update failing tests for header, modals, primitives, and full App integration**

Update `UiPrimitives.test.tsx`, `ProfileHeader.test.tsx`, `Modals.test.tsx`, and `App.integration.test.tsx` to assert:
1. `ResshaAtmosphere` renders desktop left/right train illustrations (`[data-toqger-art="flank-left"]`, `[data-toqger-art="flank-right"]`) and `12` (`subtle`), `20` (`gentle`), or `0` (`off` / disabled) `[data-steam-mote="true"]` elements.
2. `StationPassModal` displays `"Rainbow Line · Express #38"`, `[data-toqger-art="modal-portrait"]`, `"Super Sentai #38 · ToQGer"`, `"Buttercream Rainbow Line"`, `"Imagination Steam"` switch, and unlocks PBKDF2 Studio via the discreet padlock button.
3. `ProfileFooter` displays `[data-toqger-art="footer-divider"]`, `"Share Minh Đạt's Page"`, `QR Code`, `Steam`, `About`, and `"Rainbow Line #38 · Ressha Express"`.
4. `ProfileHeader` renders `[data-toqger-art="header-arch"]` across all 5 header styles and uses `.tq-shape-*` classes.
5. `ShareModal` link preview renders a thumbnail-less link's assigned Ressha illustration (`resolveItemThumbnail`).
6. Under `prefers-reduced-motion: reduce`, `App` renders `0` steam motes and clicking the `Steam` toggle shows a toast (`"Imagination Steam stays off while Reduced Motion is enabled"`) without enabling motes (Review Focus #5).

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/common/UiPrimitives.test.tsx src/components/header/ProfileHeader.test.tsx src/components/modals/Modals.test.tsx src/App.integration.test.tsx`
Expected: FAIL (components still render Alolan copy/components).

- [ ] **Step 3: Implement `ResshaAtmosphere.tsx`, `StationPassModal.tsx`, and update Header, Footer, Modals, and `App.tsx`**

- Build `ResshaAtmosphere.tsx`: fixed pointer-events-none desktop flanks (`ToqgerLeftFlankArt` bottom-left, `ToqgerRightFlankArt` top-right at `min-[960px]:block`) + lightweight CSS-animated warm vanilla steam puffs & soft pastel Rainbow Line sparkles (`tq-steam-mote`).
- Build `StationPassModal.tsx` preserving all PBKDF2-SHA256 verification, exponential failure cooldown (`MAX_COOLDOWN_SECONDS = 16`), focus management, and keyboard accessibility.
- Update `TopBar.tsx`, `ProfileHeader.tsx` (replacing SVG banner fallback with `ToqgerHeaderArchArt` over warm buttercream-peach gradient), `ProfileFooter.tsx`, `DesktopQrWidget.tsx`, `ModalShell.tsx`, `ShareModal.tsx`, `FollowersModal.tsx`, `MediaEmbedModal.tsx`, and `App.tsx` (including the delicate 3px `.tq-rainbow-ribbon` strip at the top of `.tq-card-shell`).
- Delete `AlolanAtmosphere.tsx` and `AlolanAboutModal.tsx`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/common/UiPrimitives.test.tsx src/components/header/ProfileHeader.test.tsx src/components/modals/Modals.test.tsx src/App.integration.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/theme/ResshaAtmosphere.tsx src/components/modals/StationPassModal.tsx src/components/header src/components/layout/ProfileFooter.tsx src/components/layout/DesktopQrWidget.tsx src/components/common/ModalShell.tsx src/components/common/UiPrimitives.test.tsx src/components/modals src/App.tsx src/App.integration.test.tsx
git rm src/components/theme/AlolanAtmosphere.tsx src/components/modals/AlolanAboutModal.tsx
git commit -m "feat(app): rebrand atmosphere, header, footer, and Station Pass modal to ToQGer Rainbow Line"
```

---

### Task 7: Studio Visual Ressha Picker & Rainbow Line Studio Upgrade

**Files:**
- Create: `src/components/studio/ResshaPicker.tsx`
- Modify: `src/components/studio/StudioItemEditor.tsx`
- Modify: `src/components/studio/StudioDrawer.tsx`
- Modify: `src/components/studio/AddContentCatalogModal.tsx`, `StudioDraftBar.tsx`, `HeaderStylePicker.tsx`, `DisplayModePicker.tsx`
- Test: `src/components/studio/ResshaPicker.test.tsx`, `src/components/studio/StudioDrawer.test.tsx`

**Interfaces:**
- Consumes: `RESSHA_CATALOG`, `RESSHA_LINE_COLORS`, `ResshaSelection` (Task 2), `ToqgerCrestIcon` (Task 5), `resolveAtmosphereSettings` (Task 2).
- Produces:
  - `ResshaPicker({ value?: ResshaSelection; hasCustomThumbnail: boolean; onSelect: (next?: ResshaSelection) => void; onClearCustomThumbnail?: () => void })`

- [ ] **Step 1: Write failing tests for `ResshaPicker` and `StudioDrawer`**

1. Create `src/components/studio/ResshaPicker.test.tsx` asserting:
   - Renders all 10 Ressha train tiles + `Auto (Default)` + `Icon only` options.
   - Category filter tabs (`All`, `Steam`, `Electric`, `Support`) filter displayed trains accurately (`Steam`: 2, `Electric`: 4, `Support`: 4).
   - Clicking a Ressha tile invokes `onSelect('fire-rescue')`; clicking `Icon only` invokes `onSelect('none')`; clicking `Auto (Default)` invokes `onSelect(undefined)`.
   - When `hasCustomThumbnail` is `true`, renders the non-blocking priority notice and a `"Use Ressha instead"` button that calls `onClearCustomThumbnail` (Review Focus #5).
2. Update `src/components/studio/StudioDrawer.test.tsx`:
   - Assert header shows `"Rainbow Line Studio"`.
   - Assert Theme tab controls `"Default Imagination Steam"` (`atmosphereEnabled`) and `"Steam & Sparkle intensity"` (`atmosphereIntensity`).
   - Assert editing a link's Ressha in Studio updates the config (`item.resshaId`) and switching a collection's `lineCode` / `lineColor` persists in the draft config.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/studio/ResshaPicker.test.tsx src/components/studio/StudioDrawer.test.tsx`
Expected: FAIL (`ResshaPicker` missing, `StudioDrawer` still shows `Alolan Studio` & `Default snowfall`).

- [ ] **Step 3: Build `ResshaPicker.tsx` and update Studio components**

- Implement `ResshaPicker.tsx` with clean category filter pills (`All`, `Steam`, `Electric`, `Support`), tactile thumbnail cards (`40×40` preview image + name + line code badge), `Auto` and `Icon only` options, active selection ring using semantic tokens, and the custom-thumbnail priority helper with 1-click `"Use Ressha instead"` button.
- Wire `ResshaPicker` inside `StudioItemEditor.tsx` (for all non-text/divider items) directly below the Thumbnail URL / Icon row.
- Update `StudioDrawer.tsx`:
  - Title `"Rainbow Line Studio"`, `ToqgerCrestIcon` badge, drag MIME `application/x-toqger-link-item`.
  - Add compact `Line Code` (e.g., `01`) and `Line Color` (`red..diesel`) selectors on each Collection card header.
  - Update Theme tab from `"Buttercream Aurora Atmosphere"` / `"Default snowfall"` to `"Rainbow Line Atmosphere"` / `"Default Imagination Steam"` writing `atmosphereEnabled` & `atmosphereIntensity` (and clearing legacy `snowEnabled`/`snowIntensity` cleanly so exported JSON is spotless).
- Refresh hardcoded `#D6EEFC` / `#5B7E96` / `.an-*` styling across `AddContentCatalogModal.tsx`, `StudioDraftBar.tsx`, `HeaderStylePicker.tsx`, and `DisplayModePicker.tsx` to use our 3-layer ToQGer tokens.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/studio/ResshaPicker.test.tsx src/components/studio/StudioDrawer.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/studio
git commit -m "feat(studio): add visual 10-train Ressha picker and Rainbow Line station controls"
```

---

### Task 8: Documentation, Full Regression Gate & Live Browser Visual Verification

**Files:**
- Modify: `README.md`

**Interfaces:**
- Verifies end-to-end integration of Tasks 1–7 across tokens, TypeScript types, Vitest suite, production bundle, and live rendered desktop + mobile UI.

- [ ] **Step 1: Update `README.md`**

Rewrite `README.md` for **ToQGer Rainbow Line — Pastel Express Bio-Link**, documenting:
- The Rainbow Line Pastel Express concept & 3-layer Design System (`design-tokens.json` → `generate-tokens.cjs` → `design-tokens.css`).
- The 10-train Super Sentai Ressha fleet & Studio Ressha Picker workflow.
- Repo-rename-resilient GitHub Pages deployment (`BASE_PATH=./` + automatic `SITE_URL` OG metadata).
- Studio password unlock instructions (noting existing PBKDF2 credential stays unchanged until rotated by the owner).

- [ ] **Step 2: Run full automated verification suite & token audit**

Run all checks cleanly:
1. `node .agents/skills/design-system/scripts/generate-tokens.cjs --config src/styles/design-tokens.json -o src/styles/design-tokens.css` (confirm zero unexpected diff)
2. `npm run typecheck` — Expected: exit code 0.
3. `npm run test:run` — Expected: 100% test files and tests PASS.
4. `npm run build` — Expected: exit code 0; verify `dist/index.html` contains `https://ths04mdat.github.io/AlolanNinetales/assets/toqger/og-thumbnail.png` and `./favicon-32x32.png`.
5. Audit `src/` and `index.html` for stray Pokémon/Alolan user-facing text (`Alolan`, `Ninetales`, `#038`, `Pokédex`, `an-snow`) — Expected: zero user-facing leaks (only backward-compat schema field name `snowEnabled` in `types/config.ts`, `configValidation.ts`, and its migration test).

- [ ] **Step 3: Live browser visual QA on desktop (`1440×900`) and mobile (`390×844`)**

Start `npm run preview -- --port 4173` (daemon), delegate visual inspection to the `browser` subagent at `http://localhost:4173/`:
- Verify desktop (`1440×900`): left & right flanking ToQGer train illustrations blend seamlessly with zero boxy borders, 3px pastel Rainbow Line top ribbon, soft header arch behind avatar, 3 `LINE 01/02/03` stations, real social/music photos untouched, GitHub (`diesel-utility`) and My best Achievement (`hyper-gold`) displaying crisp pastel train thumbnails, footer mini-train divider, and zero console/network 404 errors.
- Verify interactive modals: open top-left button → inspect `StationPassModal` (Rainbow Line Terminal illustration, Imagination Steam toggle); unlock Studio → open GitHub item editor → verify `ResshaPicker` 10-train grid + category filtering works live.
- Verify mobile (`390×844`): clean full-bleed card, crisp readability, zero horizontal overflow.
- Stop preview server after inspection.

- [ ] **Step 4: Commit documentation & any visual polish tweaks**

```powershell
git add README.md
git commit -m "docs: update README for ToQGer Rainbow Line Pastel Express bio-link"
```
