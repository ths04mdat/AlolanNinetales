# Alolan Ninetales Bio-Link — Phase 2 Enhancements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add unlocked 4-mode Collection layouts (`List`, `Grid`, `Carousel`, `Showcase`) with drag-and-drop link assignment, Confirmed-Connected social avatar import & refresh-time live sync (hybrid browser + GitHub Actions static sync), and authentic Alolan Ninetales (Cửu Vĩ Hồ) nine-tailed fox SVG favicon, top-left crest icon, and visible Buttercream Aurora fox artwork across desktop and mobile.

**Architecture:** Extend `ProfileConfig` backwards-compatibly (`Section.layout`, `ConnectedProfileRef`, `syncSettings`), keep all 16 initial `mdat.ths04` links rendering identically by default (`layout: 'list'`), add a pure `src/lib/socialSync.ts` engine + `scripts/sync-profiles.ts` + `.github/workflows/sync-profiles.yml` for zero-server GitHub Pages syncing, and introduce dedicated multi-layer Alolan Ninetales vector artwork (`src/components/icons/AlolanNinetalesArt.tsx`) woven cleanly across favicon, TopBar, backdrop, mobile card accents, and About modal.

**Tech Stack:** React 19, TypeScript 5, Vite 6, Tailwind CSS v4, Vitest, Testing Library, GitHub Actions.

**Spec:** [2026-12-17-alolan-ninetales-biolink-design.md](file:///d:/4_Projects/AlolanNinetales/.worktrees/feat-alolan-ninetales-biolink/docs/superpowers/specs/2026-12-17-alolan-ninetales-biolink-design.md) (§6 Phase 2 Enhancements)

## Global Constraints

- **Zero Linktree branding or paywalls:** Unlock all 4 collection layouts (`list`, `grid`, `carousel`, `showcase`) with zero Pro lock icons or paywalls.
- **Backwards-compatible seed defaults:** Existing `profile.config.json` remains valid and renders the 3 `mdat.ths04` sections in `'list'` mode by default with zero broken images even completely offline.
- **Safe URL & CORS hygiene:** Every synced avatar URL, custom sync endpoint, and imported profile URL passes through `sanitizeExternalUrl`; live sync failures (network errors, CORS blocks, HTTP 4xx/5xx, AbortError) silently fall back to local cached assets/counts without throwing or breaking UI.
- **Refined Alolan Ninetales presence:** Nine-tailed fox SVG must be unmistakable as Alolan Ninetales (pointed ears, swept head plume, graceful fox silhouette, nine flowing tails) while harmonizing with the Buttercream Aurora palette (`#FFF8E0`, `#FFFDF4`, `#F6E5AF`, `#D6EEFC`, `#9CCCE3`, `#211B14`) and never obstructing link legibility or click targets (`pointer-events-none`).

## Review Focus

1. **Dragging a link into a different collection or onto itself:** Drag-and-drop must cleanly move items between collections without duplicating IDs, losing metadata, or crashing when dropping onto invalid/same targets (pinned in Task 1).
2. **Offline / CORS-blocked / malicious sync payloads:** If `./assets/live-sync.json`, `customSyncEndpoint`, or an external API returns `javascript:` avatar URLs, non-finite/negative follower counts, invalid JSON, or 404/network error, `socialSync.ts` rejects unsafe URLs, ignores invalid counts, and preserves fallback assets cleanly (pinned in Task 2).
3. **Rapid page unmount or AbortController cancellation during live refresh sync:** In-flight `fetch` calls abort cleanly on unmount so zero React state-update warnings occur (pinned in Task 2).
4. **Collection `grid` / `carousel` / `showcase` with 0, 1, or many items + `Action` buttons:** Every collection layout preserves item actions (Spotify embed modal, file preview, copy, vCard, ICS, 3-dot share) without nesting interactive controls (pinned in Task 1).
5. **Fox artwork accessibility & non-interference:** Decorative Alolan Ninetales backdrop/card illustrations carry `aria-hidden="true"` and `pointer-events-none` so keyboard navigation, screen readers, and link clicking remain completely unobstructed on desktop & mobile (pinned in Task 3).

---

### Task 1: Collection 4-Mode Layouts (`List`, `Grid`, `Carousel`, `Showcase`) & Drag-and-Drop Collection Cards

**Files:**
- Modify: `src/types/config.ts`, `src/lib/configValidation.ts`, `src/lib/configValidation.test.ts`, `src/components/studio/StudioDrawer.tsx`, `src/components/studio/StudioDrawer.test.tsx`, `src/App.tsx`
- Create: `src/components/layout/CollectionSection.tsx`, `src/components/layout/CollectionSection.test.tsx`

**Interfaces:**
- Produces:
  - `CollectionLayout = 'list' | 'grid' | 'carousel' | 'showcase'` (`src/types/config.ts`)
  - `Section.layout?: CollectionLayout` (`src/types/config.ts`)
  - `CollectionSection({ section, fallbackOwnerName, isUnlocked, onOpenEmbed, onOpenFilePreview, onShare, onCopyToast })` (`src/components/layout/CollectionSection.tsx`)

- [ ] **Step 1: Write failing tests**
  - In `src/lib/configValidation.test.ts`: assert `validateProfileConfig` accepts `section.layout` in `'list' | 'grid' | 'carousel' | 'showcase'` and rejects invalid values like `'masonry'`.
  - In `src/components/layout/CollectionSection.test.tsx`: assert all 4 layouts render distinct layout markers (`data-collection-layout="list|grid|carousel|showcase"`), `carousel` supports Next/Prev navigation across items, `showcase` spotlights the first item and puts remaining items in a 2-col shelf (and works cleanly with 1 item), `grid` renders a 2-column grid with zero cap, and every item preserves 3-dot Share & click actions without nested `<button>`s.
  - In `src/components/studio/StudioDrawer.test.tsx`: assert each collection card displays folder icon, inline editable title (`Add collection title`), 4 unlocked layout pills (`List`, `Grid`, `Carousel`, `Showcase`), collapse/expand toggle, `⋮` menu (duplicate/delete/reorder), `"Add or drag links into this collection"` dropzone, drag-and-drop moving a link from Section 1 into Section 2 without duplicate IDs, accessible `"Move to collection"` selector, and bottom `+ Add` pill button.

- [ ] **Step 2: Run tests to verify RED failures**

Run: `npx vitest run src/lib/configValidation.test.ts src/components/layout/CollectionSection.test.tsx src/components/studio/StudioDrawer.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `CollectionLayout`, `CollectionSection.tsx`, `StudioDrawer` Collection Cards with Drag-and-Drop, and wire `CollectionSection` in `App.tsx`**

- [ ] **Step 4: Run tests & typecheck to verify GREEN**

Run: `npx vitest run src/lib/configValidation.test.ts src/components/layout/CollectionSection.test.tsx src/components/studio/StudioDrawer.test.tsx; npm run test:run; npm run typecheck`
Expected: PASS (0 errors).

- [ ] **Step 5: Commit**

```bash
git add src/types/config.ts src/lib/configValidation.ts src/lib/configValidation.test.ts src/components/layout/CollectionSection.tsx src/components/layout/CollectionSection.test.tsx src/components/studio/StudioDrawer.tsx src/components/studio/StudioDrawer.test.tsx src/App.tsx
git commit -m "feat: unlock 4 collection layouts (List, Grid, Carousel, Showcase) and drag-and-drop collection cards"
```

---

### Task 2: Confirmed-Connected Social Avatar Import, Live Auto-Sync on Refresh & GitHub Actions Sync Workflow

**Files:**
- Modify: `src/types/config.ts`, `src/lib/configValidation.ts`, `src/data/profile.config.json`, `src/components/studio/StudioItemEditor.tsx`, `src/components/studio/StudioDrawer.tsx`, `src/components/modals/FollowersModal.tsx`, `src/App.tsx`, `package.json`
- Create: `src/lib/socialSync.ts`, `src/lib/socialSync.test.ts`, `public/assets/live-sync.json`, `scripts/sync-profiles.ts`, `.github/workflows/sync-profiles.yml`
- Test: `src/lib/socialSync.test.ts`, `src/components/studio/StudioDrawer.test.tsx`, `src/App.integration.test.tsx`

**Interfaces:**
- Produces:
  - `ConnectedProfileRef`, `SyncSettings`, `LiveSyncEntry`, `LiveSyncPayload` (`src/types/config.ts`)
  - `buildPublicAvatarUrl(platform: string, handle: string): string | null` (`src/lib/socialSync.ts`)
  - `verifyAndFetchConnection(platform: string, handle: string, signal?: AbortSignal): Promise<{ ok: boolean; avatarUrl?: string; followersCount?: number; displayBio?: string; source: 'github' | 'reddit' | 'unavatar' | 'static'; note?: string }>` (`src/lib/socialSync.ts`)
  - `fetchLiveSyncSnapshot(config: ProfileConfig, signal?: AbortSignal): Promise<Record<string, LiveSyncEntry>>` (`src/lib/socialSync.ts`)
  - `applyLiveSyncToConfig(config: ProfileConfig, snapshot: Record<string, LiveSyncEntry>): ProfileConfig` (`src/lib/socialSync.ts`)

- [ ] **Step 1: Write failing tests**
  - In `src/lib/socialSync.test.ts`:
    - `buildPublicAvatarUrl` builds safe URLs for `github`, `facebook`, `instagram`, `tiktok`, `youtube`, `threads`, `x`, `reddit`, `telegram` (rejecting empty/malicious handles).
    - `fetchLiveSyncSnapshot` fetches cache-busted `./assets/live-sync.json?t=...`, live GitHub `api.github.com/users/<handle>` (updating avatar + followers), live Reddit `about.json`, and optional sanitized `customSyncEndpoint`.
    - Rejects unsafe `javascript:`/`data:text/html` avatar URLs and negative/NaN follower counts from sync payloads, and degrades cleanly on HTTP errors / network throws / `AbortError` without throwing.
    - `applyLiveSyncToConfig` updates confirmed-connected link thumbnails (`autoSyncAvatar`), profile avatar (`connectedAvatar`), and follower accounts (`autoSyncFollowers` + `autoSyncAvatar`) cleanly while preserving non-connected entries and original local fallbacks.
  - In `src/components/studio/StudioDrawer.test.tsx`: assert Studio item editor & Profile/Followers tab offer **"Confirmed Connected"** avatar import (`Connect & Import` button setting `confirmed: true` + importing avatar URL) and `Theme & Sync` tab lets owner toggle `autoSyncOnLoad` and configure `customSyncEndpoint` (with inline URL validation).
  - In `src/App.integration.test.tsx`: assert on initial page mount/refresh, live sync updates confirmed-connected follower count (e.g., GitHub/static `live-sync.json` response) and displays `"Confirmed Connected"` badge in `FollowersModal`, and cleanly aborts on unmount without warnings.

- [ ] **Step 2: Run tests to verify RED failures**

Run: `npx vitest run src/lib/socialSync.test.ts src/components/studio/StudioDrawer.test.tsx src/App.integration.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `socialSync.ts`, schema/seed updates (`GitHub` link & follower accounts ready for confirmed sync), Studio Confirmed-Connected UI, `FollowersModal` confirmed badge, `App.tsx` auto-sync on load, `public/assets/live-sync.json`, `scripts/sync-profiles.ts`, and `.github/workflows/sync-profiles.yml`**

- [ ] **Step 4: Run tests & typecheck to verify GREEN**

Run: `npx vitest run src/lib/socialSync.test.ts src/components/studio/StudioDrawer.test.tsx src/App.integration.test.tsx; npm run test:run; npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/types/config.ts src/lib/configValidation.ts src/lib/socialSync.ts src/lib/socialSync.test.ts src/data/profile.config.json src/components/studio/ src/components/modals/FollowersModal.tsx src/App.tsx src/App.integration.test.tsx public/assets/live-sync.json scripts/sync-profiles.ts .github/workflows/sync-profiles.yml package.json
git commit -m "feat: add Confirmed-Connected profile avatar import, live refresh sync, and GitHub Actions sync workflow"
```

---

### Task 3: Authentic Alolan Ninetales (Cửu Vĩ Hồ) Nine-Tailed Fox SVG Favicon, Crest Icon & Visible Desktop/Mobile Artwork

**Files:**
- Create: `src/components/icons/AlolanNinetalesArt.tsx`
- Modify: `public/favicon.svg`, `src/components/icons/BrandIcons.tsx`, `src/components/theme/AlolanAtmosphere.tsx`, `src/components/header/ProfileHeader.tsx`, `src/components/layout/ProfileFooter.tsx`, `src/components/modals/AlolanAboutModal.tsx`, `src/components/common/UiPrimitives.test.tsx`, `src/test/smoke.test.ts`, `README.md`

**Interfaces:**
- Produces (`src/components/icons/AlolanNinetalesArt.tsx`):
  - `AlolanFoxCrestIcon({ className?: string })` — crisp nine-tailed fox head + sweeping 9-tail halo icon (re-exported as `AlolanCrestIcon` in `BrandIcons.tsx` so TopBar, Studio, Footer CTA, and `public/favicon.svg` all showcase the nine-tailed fox!)
  - `AlolanNinetalesCompanionArt({ className?: string })` — refined multi-layer pastel full-body seated Alolan Ninetales (Cửu Vĩ Hồ) flanking the desktop card in `AlolanAtmosphere.tsx` (`aria-hidden="true"`, `pointer-events-none`)
  - `AlolanFoxHeaderWatermark({ className?: string })` — delicate low-opacity reclining/peeking Alolan Ninetales crest tucked softly behind the card header aura (visible on mobile & desktop!)
  - `AlolanFoxFooterDivider({ className?: string })` — refined miniature nine-tailed fox emblem & frost-line divider above the footer CTA (visible on mobile & desktop!)
  - `AlolanNinetalesPortrait({ className?: string })` — crisp framed `#038 Alolan Ninetales` illustration card inside `AlolanAboutModal`

- [ ] **Step 1: Write failing tests**
  - In `src/test/smoke.test.ts`: assert `public/favicon.svg` contains nine-tailed fox marker (`data-icon="alolan-ninetales-fox"` or fox ears/tails paths) and valid `<svg`.
  - In `src/components/common/UiPrimitives.test.tsx`: assert `AlolanCrestIcon` renders `data-icon="alolan-ninetales-fox"`, `AlolanAtmosphere` renders `[data-alolan-fox-art="companion"]` with `aria-hidden="true"` and `pointer-events-none`, and `AlolanFoxHeaderWatermark` / `AlolanFoxFooterDivider` / `AlolanNinetalesPortrait` render cleanly with accessible decorative attributes.

- [ ] **Step 2: Run tests to verify RED failures**

Run: `npx vitest run src/test/smoke.test.ts src/components/common/UiPrimitives.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Craft bespoke multi-layer Alolan Ninetales (Cửu Vĩ Hồ) SVGs in `AlolanNinetalesArt.tsx` and `public/favicon.svg`, wire across `BrandIcons`, `AlolanAtmosphere`, `ProfileHeader`, `ProfileFooter`, `AlolanAboutModal`, and update `README.md` with Collection Layouts & Confirmed-Connected Sync docs**

- [ ] **Step 4: Run full test suite, typecheck, and production build**

Run: `npm run test:run; npm run typecheck; npm run build`
Expected: PASS (0 errors, clean `dist/`).

- [ ] **Step 5: Commit**

```bash
git add public/favicon.svg src/components/icons/AlolanNinetalesArt.tsx src/components/icons/BrandIcons.tsx src/components/theme/AlolanAtmosphere.tsx src/components/header/ProfileHeader.tsx src/components/layout/ProfileFooter.tsx src/components/modals/AlolanAboutModal.tsx src/components/common/UiPrimitives.test.tsx src/test/smoke.test.ts README.md
git commit -m "feat: add authentic Alolan Ninetales nine-tailed fox SVG favicon, crest icon, and desktop/mobile artwork"
```
