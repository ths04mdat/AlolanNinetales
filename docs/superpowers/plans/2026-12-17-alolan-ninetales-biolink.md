# Alolan Ninetales Personal Bio-Link Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 100% self-owned, GitHub Pages-ready static bio-link web application cloning `https://linktr.ee/mdat.ths04` in an Alolan Ninetales *Buttercream Aurora* pastel cream-yellow theme, unlocking all 5 header layouts, all 7 link display modes, all content/web/file block types with unlimited items, and a hidden PBKDF2-password-gated Studio with local draft preview and `profile.config.json` export.

**Architecture:** A single-page React + TypeScript + Vite application driven entirely by `src/data/profile.config.json`. Public visitors see the clean Buttercream Aurora bio-link with all 16 seeded items, 5 interactive modals, and zero Linktree branding; the owner unlocks a hidden Studio via a discreet padlock inside the top-left Alolan Ninetales modal using Web Crypto PBKDF2-SHA256, edits live against an auth-gated `localStorage` draft, and exports `profile.config.json` for GitHub Pages deployment via GitHub Actions.

**Tech Stack:** React 19, TypeScript 5, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, `qrcode`, Vitest, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`.

**Spec:** [2026-12-17-alolan-ninetales-biolink-design.md](file:///d:/4_Projects/AlolanNinetales/docs/superpowers/specs/2026-12-17-alolan-ninetales-biolink-design.md)

## Global Constraints

- **Zero Linktree branding or paywalls:** Never render Linktree logos, `"Get your free Linktree"`, `"Join ... on Linktree"`, or Linktree legal links anywhere in the app or modals.
- **Buttercream Aurora visual palette:** Card surface `linear-gradient(180deg, #FFF8E0 0%, #FFFDF4 52%, #F6FAFD 100%)`, desktop backdrop `#EAE0C5` with soft butter (`rgba(255, 235, 175, 0.65)`) and frost (`rgba(214, 238, 252, 0.65)`) glows, borders `rgba(216, 198, 152, 0.85)`, warm ink `#211B14`, secondary `#665B4C`, `IBM Plex Sans` typography.
- **Exact responsive geometry:** Desktop (`>= 576px`) centered card `max-width: 580px`, top offset `40px`, `28px` horizontal padding, `28px` top corner radius, fixed bottom-right `"View on mobile"` live SVG QR widget; Mobile (`< 576px`) full-bleed card, `14px` padding, QR hidden; link stack `gap: 14px`, pill `min-height: 64px`, `border-radius: 28px`, inset media `border-radius: 20px`.
- **Subtle Alolan Ninetales aesthetic:** Low-opacity (`~0.18`) nine-tail SVG filigree in outer desktop space only, avatar buttercream-aurora halo, minimalist crest top-left button, sparse toggleable snow motes disabled under `prefers-reduced-motion: reduce`.
- **Zero plaintext credentials:** Studio password verified strictly via PBKDF2-SHA256 (`100,000` iterations, random salt) via `crypto.subtle`; no plaintext password stored in source, config, or build artifacts.
- **Static GitHub Pages subpath compatibility:** Vite `base: process.env.BASE_PATH || './'`; all 17 initial media assets vendored in `public/assets/media/` and referenced via relative `./assets/media/...` paths.
- **Auth-gated drafts:** Locked sessions render strictly the deployed `profile.config.json` with zero draft UI or Studio hints; unlocked `sessionStorage` sessions activate `localStorage` drafts and surface conflict reconciliation if deployed config changed.

## Review Focus

1. **Unsafe or malformed URLs (`javascript:`, `data:text/html`, invalid strings):** `sanitizeExternalUrl` rejects unsafe schemes so user-imported/Studio links and embeds never produce executable `href` or `iframe src` attributes (pinned in Task 2).
2. **Corrupted `localStorage` draft or invalid JSON import:** Malformed/incompatible draft payloads never crash page load (fallback cleanly to deployed config), and Studio Import reports an inline error without mutating active state (pinned in Tasks 3 & 9).
3. **Sparse media in multi-media display modes & broken image URLs:** Switching a single-thumbnail link to `cards`, `grid`, `carousel`, `profile`, or `single` — or encountering an image load error — renders graceful Buttercream Aurora fallback frames with no broken icons or layout collapse (pinned in Tasks 5 & 6).
4. **Locked-session draft isolation & stale draft conflict after deploy:** Locking Studio immediately restores the clean public view without leaking `"Studio Draft"` controls, and re-unlocking after a newer `profile.config.json` deployment prompts the owner to keep draft or load live config (pinned in Tasks 3 & 10).
5. **Non-root GitHub Pages subpath assets & Vietnamese UTF-8 escaping in `.vcf` / `.ics`:** Relative `./assets/...` paths resolve accurately against arbitrary `BASE_URL` prefixes, and vCard/ICS exports properly escape commas, semicolons, newlines, and Vietnamese diacritics (pinned in Tasks 2 & 4).

---

## File Structure Overview

- **Tooling & Deployment:** `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/test/setup.ts`, `scripts/hash-password.ts`, `.github/workflows/deploy.yml`, `README.md`
- **Vendored Media:** `public/assets/media/` (17 files: `avatar.gif`, `instagram-featured.jpeg`, `facebook.jpeg`, `tiktok.jpeg`, `locket.jpeg`, `threads.jpeg`, `youtube.jpeg`, `telegram.jpeg`, `reddit.jpeg`, `x.jpeg`, `biere-front.jpg`, `biere-left.jpg`, `biere-right.jpg`, `spotify-1.jpeg`, `spotify-2.jpeg`, `spotify-3.jpeg`, `yt-playlist-2.jpeg`), `public/assets/files/.gitkeep`
- **Core Domain & Persistence:** `src/types/config.ts`, `src/data/profile.config.json`, `src/lib/configValidation.ts`, `src/lib/studioCrypto.ts`, `src/lib/draftStorage.ts`, `src/lib/contentUtils.ts`
- **Theme & Shared UI:** `src/styles/theme.css`, `src/components/theme/AlolanAtmosphere.tsx`, `src/components/icons/BrandIcons.tsx`, `src/components/common/SafeImage.tsx`, `src/components/common/ModalShell.tsx`, `src/components/common/QrCodeSvg.tsx`
- **Header & Layout:** `src/components/header/TopBar.tsx`, `src/components/header/ProfileHeader.tsx`, `src/components/layout/ProfileFooter.tsx`, `src/components/layout/DesktopQrWidget.tsx`
- **7 Display Modes & Universal Content Blocks:** `src/components/cards/ClassicCard.tsx`, `src/components/cards/FeaturedCard.tsx`, `src/components/cards/CardsFanCard.tsx`, `src/components/cards/GridBentoCard.tsx`, `src/components/cards/CarouselCard.tsx`, `src/components/cards/ProfileHighlightCard.tsx`, `src/components/cards/SingleSpotlightCard.tsx`, `src/components/cards/UniversalBlockCard.tsx`, `src/components/cards/ContentItemRenderer.tsx`
- **Interactive Modals:** `src/components/modals/ShareModal.tsx`, `src/components/modals/FollowersModal.tsx`, `src/components/modals/MediaEmbedModal.tsx`, `src/components/modals/AlolanAboutModal.tsx`
- **Hidden Studio:** `src/components/studio/StudioDraftBar.tsx`, `src/components/studio/HeaderStylePicker.tsx`, `src/components/studio/DisplayModePicker.tsx`, `src/components/studio/AddContentCatalogModal.tsx`, `src/components/studio/StudioItemEditor.tsx`, `src/components/studio/StudioDrawer.tsx`
- **App Entry:** `src/App.tsx`, `src/main.tsx`

---

### Task 1: Project Scaffolding, Vendored Media Assets, Buttercream Aurora Styles & GitHub Pages Workflow

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/test/setup.ts`, `src/styles/theme.css`, `src/main.tsx`, `.github/workflows/deploy.yml`, `public/assets/files/.gitkeep`, `public/favicon.svg`
- Create (vendored media in `public/assets/media/`): all 17 verified images/GIF from Spec §5.2
- Test: `src/test/smoke.test.ts`

**Interfaces:**
- Consumes: Spec §5.1 palette tokens and Spec §5.2 source asset URLs.
- Produces: Working Vite + React + TypeScript + Tailwind v4 + Vitest harness (`npm run test:run`, `npm run typecheck`, `npm run build`), CSS custom properties in `src/styles/theme.css`, and all 17 static assets in `public/assets/media/`.

- [ ] **Step 1: Initialize `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, and `src/test/setup.ts`**

Configure:
- `package.json`: scripts `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `test` (`vitest`), `test:run` (`vitest run`), `typecheck` (`tsc --noEmit`), `studio:hash-password` (`tsx scripts/hash-password.ts`). Dependencies: `react`, `react-dom`, `lucide-react`, `qrcode`. DevDependencies: `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite`, `tailwindcss`, `typescript`, `@types/react`, `@types/react-dom`, `@types/qrcode`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, `tsx`.
- `vite.config.ts`: `base: process.env.BASE_PATH || './'`, plugins `[react(), tailwindcss()]`, Vitest config with `environment: 'jsdom'`, `setupFiles: './src/test/setup.ts'`, `css: true`.
- `index.html`: `<title>Minh Đạt (@mdat.ths04) · Alolan Ninetales Bio-Link</title>`, Google Fonts link for `IBM Plex Sans` (`400;500;600;700`), relative `./favicon.svg` (pastel buttercream-aurora nine-tail crest SVG).
- `src/test/setup.ts`: imports `@testing-library/jest-dom`, mocks `window.matchMedia` and `navigator.clipboard` cleanly for jsdom tests.

- [ ] **Step 2: Install dependencies and verify toolchain**

Run: `npm install`
Expected: `node_modules` installed cleanly with zero peer errors.

- [ ] **Step 3: Vendor all 17 verified media files from Spec §5.2 into `public/assets/media/`**

Download every URL listed in Spec §5.2 (`avatar.gif`, `instagram-featured.jpeg`, `facebook.jpeg`, `tiktok.jpeg`, `locket.jpeg`, `threads.jpeg`, `youtube.jpeg`, `telegram.jpeg`, `reddit.jpeg`, `x.jpeg`, `biere-front.jpg`, `biere-left.jpg`, `biere-right.jpg`, `spotify-1.jpeg`, `spotify-2.jpeg`, `spotify-3.jpeg`, `yt-playlist-2.jpeg`) into `public/assets/media/` and create `public/assets/files/.gitkeep`. Verify every downloaded file exists and is non-empty (`> 0` bytes).

- [ ] **Step 4: Write `src/styles/theme.css` and `.github/workflows/deploy.yml`**

In `src/styles/theme.css`, import Tailwind v4 (`@import "tailwindcss";`) and define:
- All exact Buttercream Aurora CSS custom properties from Spec §5.1 (`--backdrop-base: #EAE0C5`, `--card-surface`, `--item-bg`, `--item-border`, `--ink-primary: #211B14`, `--ink-secondary: #665B4C`, etc.).
- Fanned-card hover spring CSS rules (`.an-fan-stage`, `.an-fan-front`, `.an-fan-left`, `.an-fan-right` matching `-7deg` / `7deg` rest and spread on hover).
- Header `shape` SVG/CSS clip utilities (`lobe`, `squircle`, `arch`, `flower`, `hexagon`, `star`) and `hero`/`cutout` gradient feather mask classes.
- Subtle `@keyframes an-snow-drift` animation and `@media (prefers-reduced-motion: reduce)` rule disabling ambient snowfall and non-essential motion.

In `.github/workflows/deploy.yml`, configure standard GitHub Pages static deployment (`actions/checkout@v4`, `actions/setup-node@v4`, `npm ci`, `npm run test:run`, `BASE_PATH="./" npm run build`, `actions/upload-pages-artifact@v3`, `actions/deploy-pages@v4`).

- [ ] **Step 5: Write and run smoke test verifying Vitest + vendored media inventory**

Create `src/test/smoke.test.ts` asserting all 17 expected files exist in `public/assets/media/` and are non-empty, and `src/styles/theme.css` defines `--backdrop-base` and `prefers-reduced-motion`.

Run: `npm run test:run`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts index.html public/ src/styles/theme.css src/test/ .github/workflows/deploy.yml
git commit -m "chore: scaffold Vite React TS app, Buttercream Aurora theme, and vendored media assets"
```

---

### Task 2: Config Schema, 100% Cloned Seed `profile.config.json`, Validation & URL/Asset Safety

**Files:**
- Create: `src/types/config.ts`, `src/data/profile.config.json`, `src/lib/configValidation.ts`
- Test: `src/lib/configValidation.test.ts`

**Interfaces:**
- Consumes: Vendored asset filenames from Task 1.
- Produces:
  - `src/types/config.ts`: `HeaderStyle`, `HeaderShape`, `DisplayMode`, `ContentType`, `MediaItem`, `CommerceMeta`, `ContactMeta`, `EventMeta`, `FileMeta`, `ProfileCardMeta`, `LinkItem`, `Section`, `SocialLink`, `FollowerAccount`, `StudioAuth`, `ThemeSettings`, `ProfileConfig`.
  - `src/data/profile.config.json`: Complete 100% cloned `mdat.ths04` seed config matching Spec §5.2 verbatim.
  - `src/lib/configValidation.ts`:
    - `sanitizeExternalUrl(raw: string): string | null`
    - `resolveAssetUrl(assetPath: string, baseUrl?: string): string`
    - `computeTotalFollowers(config: ProfileConfig): number`
    - `computeConfigFingerprint(config: ProfileConfig): string`
    - `validateProfileConfig(input: unknown): { ok: true; value: ProfileConfig } | { ok: false; errors: string[] }`

- [ ] **Step 1: Write failing tests in `src/lib/configValidation.test.ts`**

Test assertions to pin (including Review Focus #1 and #5):
- `validateProfileConfig(seedConfig)` returns `ok: true` with `displayName === 'Minh Đạt'`, `bio === "bạc 'hà' xỉu"`, 5 socials, 3 sections (`🩵ˇsoziale Medien`, `💛ˇMusik`, `🩷ˇArbeitszimmer`), exactly 16 items, `Instagram` mode `'featured'`, `bière` mode `'cards'` with 3 media items (`biere-front.jpg`, `biere-left.jpg`, `biere-right.jpg`), items #11–#14 keeping literal trailing `...`, and `computeTotalFollowers(seedConfig) === 283`.
- `sanitizeExternalUrl` rejects `'javascript:alert(1)'`, `'JAVASCRIPT:void(0)'`, `'data:text/html,<script>alert(1)</script>'`, `'data:image/svg+xml,<svg onload=alert(1)>'`, `'vbscript:msgbox(1)'` (returns `null`); accepts `'https://instagram.com/ths04.mdat__'`, `'mailto:test@example.com'`, `'tel:+84901234567'`, `'./assets/files/cv.pdf'`, and raster `'data:image/png;base64,...'` / `'blob:...'` previews for Studio local uploads.
- `resolveAssetUrl('./assets/media/avatar.gif', '/AlolanNinetales/')` returns `'/AlolanNinetales/assets/media/avatar.gif'`; `resolveAssetUrl('./assets/media/avatar.gif', './')` returns `'./assets/media/avatar.gif'`; external `https://...` URLs pass through unchanged.
- `validateProfileConfig` rejects missing `profile`, invalid `headerStyle`, invalid `displayMode`, or non-array `sections` with descriptive `errors[]`.
- `computeConfigFingerprint` returns deterministic string that changes when any section/link/profile value changes.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/configValidation.test.ts`
Expected: FAIL (modules do not exist yet).

- [ ] **Step 3: Implement `src/types/config.ts`, `src/data/profile.config.json`, and `src/lib/configValidation.ts`**

- Define strict TypeScript unions covering all 5 `HeaderStyle` values (`classic | hero | banner | cutout | shape`), 6 `HeaderShape` values (`lobe | squircle | arch | flower | hexagon | star`), all 7 `DisplayMode` values (`classic | featured | cards | grid | carousel | profile | single`), and all 9 `ContentType` values (`social | link | media | file | commerce | contact | event | text | divider`).
- Populate `src/data/profile.config.json` with every exact field, title, URL, Spotify embed URL, follower entry, and vendored `./assets/media/...` path from Spec §5.2. Set `studioAuth` to a real PBKDF2-SHA256 (`100,000` iterations) salted hash for the documented initial setup passphrase (`alolan-ninetales-038`, clearly documented in `README.md` to change before public deploy — zero plaintext stored in source or JSON).
- Implement `sanitizeExternalUrl`, `resolveAssetUrl`, `computeTotalFollowers`, `computeConfigFingerprint`, and `validateProfileConfig`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/configValidation.test.ts`
Expected: PASS (all assertions green).

- [ ] **Step 5: Commit**

```bash
git add src/types/config.ts src/data/profile.config.json src/lib/configValidation.ts src/lib/configValidation.test.ts
git commit -m "feat: add ProfileConfig schema, cloned mdat.ths04 seed data, and validation helpers"
```

---

### Task 3: PBKDF2-SHA256 Studio Auth, CLI Password Hasher & Auth-Gated Draft Persistence

**Files:**
- Create: `src/lib/studioCrypto.ts`, `src/lib/draftStorage.ts`, `scripts/hash-password.ts`
- Test: `src/lib/studioCrypto.test.ts`, `src/lib/draftStorage.test.ts`

**Interfaces:**
- Consumes: `ProfileConfig`, `StudioAuth` (Task 2), `validateProfileConfig`, `computeConfigFingerprint` (Task 2).
- Produces:
  - `src/lib/studioCrypto.ts`:
    - `hashStudioPassword(password: string, iterations?: number): Promise<StudioAuth>`
    - `verifyStudioPassword(password: string, auth: StudioAuth): Promise<boolean>`
  - `src/lib/draftStorage.ts`:
    - `isStudioUnlocked(storage?: Storage): boolean`
    - `setStudioUnlocked(unlocked: boolean, storage?: Storage): void`
    - `saveDraft(config: ProfileConfig, baseFingerprint: string, storage?: Storage): void`
    - `readDraft(storage?: Storage): { config: ProfileConfig; baseFingerprint: string; updatedAt: string } | null`
    - `clearDraft(storage?: Storage): void`
    - `resolveActiveConfig(deployedConfig: ProfileConfig, options?: { session?: Storage; local?: Storage }): { activeConfig: ProfileConfig; hasDraft: boolean; hasConflict: boolean; isUnlocked: boolean }`
  - `scripts/hash-password.ts`: CLI utility invoked via `npm run studio:hash-password -- "<passphrase>"` printing ready-to-paste `studioAuth` JSON.

- [ ] **Step 1: Write failing tests in `src/lib/studioCrypto.test.ts` and `src/lib/draftStorage.test.ts`**

Test assertions to pin (including Review Focus #2 and #4):
- `studioCrypto.test.ts`:
  - `hashStudioPassword('secret-frost-038')` returns `{ algorithm: 'PBKDF2-SHA256', iterations: 100000, salt, hash }` with non-empty hex salt & hash, never containing plaintext.
  - Calling `hashStudioPassword` twice with the same password produces distinct random salts and hashes.
  - `verifyStudioPassword('secret-frost-038', auth)` returns `true`; wrong password or empty password returns `false`.
  - Default `seedConfig.studioAuth` verifies `'alolan-ninetales-038'` as `true` and rejects `'wrong-pass'` as `false`.
- `draftStorage.test.ts`:
  - When Studio is **locked**, `resolveActiveConfig(deployed)` returns `{ activeConfig: deployed, hasDraft: false, hasConflict: false, isUnlocked: false }` even when a valid draft exists in `localStorage`.
  - When Studio is **unlocked** and a draft exists matching `deployed` fingerprint, `resolveActiveConfig` returns the draft with `hasDraft: true, hasConflict: false`.
  - When Studio is **unlocked** and `deployed` config changed since draft was saved (`baseFingerprint !== currentFingerprint`), `resolveActiveConfig` returns `hasConflict: true` alongside the draft.
  - Corrupted JSON (`'{bad-json'`) or schema-invalid JSON in `localStorage` never throws; `readDraft()` returns `null` and `resolveActiveConfig` falls back cleanly to `deployed`.
  - Setting `setStudioUnlocked(false)` leaves the `localStorage` draft intact while immediately making `resolveActiveConfig` return `deployed`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/studioCrypto.test.ts src/lib/draftStorage.test.ts`
Expected: FAIL (modules missing).

- [ ] **Step 3: Implement `src/lib/studioCrypto.ts`, `src/lib/draftStorage.ts`, and `scripts/hash-password.ts`**

- Use `globalThis.crypto.subtle` (`importKey`, `deriveBits`, `PBKDF2`, `SHA-256`, `256` bits) and constant-time XOR byte comparison in `verifyStudioPassword`.
- Update `seedConfig.studioAuth` in `src/data/profile.config.json` if needed so it is generated via the exact same `hashStudioPassword` implementation (ensure tests pass with real PBKDF2 derivation!).
- Implement `draftStorage.ts` using dedicated keys (`alolan_studio_unlocked_v1` in `sessionStorage`, `alolan_studio_draft_v1` in `localStorage`).
- Implement `scripts/hash-password.ts` calling `hashStudioPassword` and printing formatted JSON.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/studioCrypto.test.ts src/lib/draftStorage.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/studioCrypto.ts src/lib/studioCrypto.test.ts src/lib/draftStorage.ts src/lib/draftStorage.test.ts scripts/hash-password.ts src/data/profile.config.json
git commit -m "feat: add PBKDF2-SHA256 studio auth, CLI password hasher, and auth-gated draft storage"
```

---

### Task 4: Universal Content, Web Embed, File, vCard & Calendar Utilities

**Files:**
- Create: `src/lib/contentUtils.ts`
- Test: `src/lib/contentUtils.test.ts`

**Interfaces:**
- Consumes: `ContactMeta`, `EventMeta`, `FileMeta` (Task 2), `sanitizeExternalUrl` (Task 2).
- Produces (`src/lib/contentUtils.ts`):
  - `detectSmartEmbed(url: string): { provider: 'spotify' | 'youtube' | 'soundcloud' | 'vimeo' | 'apple-music' | 'figma' | 'google-maps' | 'codepen' | 'web'; embedUrl: string; providerLabel: string } | null`
  - `inspectFileUrl(url: string, explicitMeta?: FileMeta): { extension: string; badge: string; previewKind: 'pdf' | 'audio' | 'video' | 'image' | 'text' | 'download'; fileName: string }`
  - `generateVCard(contact: ContactMeta, fallbackName: string): string`
  - `generateIcsCalendar(event: EventMeta, title: string): string`
  - `buildShareTargets(url: string, title: string): Array<{ id: string; label: string; href: string | null; action: 'copy' | 'messenger' | 'link' }>`
  - `formatCountdown(isoDate: string, now?: Date): { isPast: boolean; label: string }`

- [ ] **Step 1: Write failing tests in `src/lib/contentUtils.test.ts`**

Test assertions to pin (including Review Focus #5):
- `detectSmartEmbed`:
  - Converts Spotify playlist `https://open.spotify.com/playlist/4gSAd0Lt6ik2UMDIPPhxOR?si=abc` → `{ provider: 'spotify', embedUrl: 'https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR', providerLabel: 'Spotify' }`.
  - Converts YouTube watch `https://youtu.be/VQatEI8ZiW8` and playlist `https://youtube.com/playlist?list=PL123` → proper `youtube.com/embed/...` URLs.
  - Converts Vimeo, SoundCloud, Figma, CodePen URLs; returns `null` for unsafe `javascript:` URLs.
- `inspectFileUrl`:
  - `.pdf` → `{ extension: 'pdf', badge: 'PDF', previewKind: 'pdf' }`.
  - `.mp3` → `previewKind: 'audio'`; `.mp4` → `'video'`; `.webp` → `'image'`; `.md`/`.txt` → `'text'`; `.docx`/`.zip` → `'download'` with uppercase badge (`DOCX`, `ZIP`).
- `generateVCard`:
  - Produces valid `BEGIN:VCARD` / `VERSION:3.0` / `END:VCARD` preserving Vietnamese UTF-8 (`Minh Đạt`), escaping commas/semicolons/newlines (`\,`, `\;`, `\n`) in `NOTE` and `ORG`.
- `generateIcsCalendar`:
  - Produces valid `BEGIN:VCALENDAR` / `BEGIN:VEVENT` / `DTSTART` / `DTEND` / `SUMMARY` / `LOCATION` / `END:VCALENDAR` with RFC 5545 escaping for Vietnamese titles and commas/newlines.
- `buildShareTargets`:
  - Returns `Copy link`, `X`, `Facebook`, `WhatsApp`, `LinkedIn`, `Messenger` (`action: 'messenger'`, `href: null` so desktop never uses broken `dialog/send`), `Telegram`, `Email` with properly URL-encoded parameters.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/contentUtils.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/contentUtils.ts`**

Implement all pure functions cleanly with strict URL validation and RFC-compliant escaping.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/contentUtils.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/contentUtils.ts src/lib/contentUtils.test.ts
git commit -m "feat: add universal embed detection, file inspection, vCard, ICS, and share utilities"
```

---

### Task 5: Shared UI Primitives, Subtle Alolan Ninetales Atmosphere, TopBar & All 5 Unlocked Header Styles

**Files:**
- Create: `src/components/icons/BrandIcons.tsx`, `src/components/common/SafeImage.tsx`, `src/components/common/ModalShell.tsx`, `src/components/common/QrCodeSvg.tsx`, `src/components/theme/AlolanAtmosphere.tsx`, `src/components/header/TopBar.tsx`, `src/components/header/ProfileHeader.tsx`
- Test: `src/components/header/ProfileHeader.test.tsx`, `src/components/common/SafeImage.test.tsx`

**Interfaces:**
- Consumes: `ProfileConfig`, `HeaderStyle`, `HeaderShape`, `SocialLink` (Task 2), `resolveAssetUrl`, `sanitizeExternalUrl` (Task 2).
- Produces:
  - `AlolanCrestIcon`, `PlatformIcon({ name, className })` (`src/components/icons/BrandIcons.tsx`)
  - `SafeImage({ src, alt, className, fallbackLabel, fallbackIcon })` (`src/components/common/SafeImage.tsx`)
  - `ModalShell({ isOpen, onClose, title, hideHeader?, maxWidthClass?, children })` (`src/components/common/ModalShell.tsx`)
  - `QrCodeSvg({ value, size?, ariaLabel? })` (`src/components/common/QrCodeSvg.tsx`)
  - `AlolanAtmosphere({ snowEnabled })` (`src/components/theme/AlolanAtmosphere.tsx`)
  - `TopBar({ onOpenAbout, onOpenShare })` (`src/components/header/TopBar.tsx`)
  - `ProfileHeader({ profile, socials, totalFollowers, onOpenFollowers })` (`src/components/header/ProfileHeader.tsx`)

- [ ] **Step 1: Write failing tests in `src/components/common/SafeImage.test.tsx` and `src/components/header/ProfileHeader.test.tsx`**

Test assertions to pin (including Review Focus #3):
- `SafeImage.test.tsx`: renders `<img>` with resolved URL; when `fireEvent.error(img)` fires, replaces broken image with accessible pastel fallback monogram/icon (never shows broken `<img>`).
- `ProfileHeader.test.tsx`:
  - Renders `h1` `"Minh Đạt"`, `h2` `"bạc 'hà' xỉu"`, all 5 social links with `target="_blank" rel="noopener noreferrer"`, and clickable `"283 followers"` button calling `onOpenFollowers`.
  - Renders each of the 5 unlocked `headerStyle` variants (`classic`, `hero`, `banner`, `cutout`, `shape`) with its distinct structural marker (`data-header-style="classic|hero|banner|cutout|shape"`), and `shape` applies the chosen `headerShape` (`lobe`, `squircle`, `arch`, `flower`, `hexagon`, `star`).
  - `banner` renders gracefully even when `bannerUrl` is undefined (Buttercream Aurora fallback cover).

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/common/SafeImage.test.tsx src/components/header/ProfileHeader.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement shared UI primitives, `AlolanAtmosphere`, `TopBar`, and `ProfileHeader`**

- `BrandIcons.tsx`: custom minimalist Alolan Ninetales nine-tail frost crest SVG + crisp monochrome icons for all platforms listed in Spec §5.3B (using custom SVGs for Instagram, Facebook, TikTok, YouTube, Threads, X, GitHub, Reddit, Telegram, Spotify, Locket, Discord, Zalo, etc., plus `lucide-react` for UI glyphs).
- `AlolanAtmosphere.tsx`: delicate low-opacity (`~0.18`) nine-tail SVG filigree in desktop outer margins (`hidden sm:block pointer-events-none`) + 16 lightweight CSS-drifting pastel frost/sunlight motes rendered only when `snowEnabled` is true (`aria-hidden="true"`).
- `QrCodeSvg.tsx`: generates crisp inline SVG using `qrcode.toString(value, { type: 'svg', margin: 1, color: { dark: '#211B14', light: '#00000000' } })` via `useEffect` with clean fallback skeleton.
- `TopBar.tsx`: left `40x40px` (`rounded-[16px]`) glassmorphic Alolan crest button (`aria-label="About & Theme"`) + right `40x40px` Share button (`aria-label="Share profile"`).
- `ProfileHeader.tsx`: implements all 5 unlocked header layouts (`classic`, `hero`, `banner`, `cutout`, `shape` with inline `<clipPath>` / CSS mask for the signature double-lobe and 5 preset shapes), avatar buttercream-aurora halo, unlimited social links row, and followers pill.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/common/SafeImage.test.tsx src/components/header/ProfileHeader.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/icons/ src/components/common/ src/components/theme/ src/components/header/
git commit -m "feat: add shared primitives, Alolan Ninetales atmosphere, TopBar, and all 5 unlocked header styles"
```

---

### Task 6: All 7 Unlocked Display Mode Cards

**Files:**
- Create: `src/components/cards/ClassicCard.tsx`, `src/components/cards/FeaturedCard.tsx`, `src/components/cards/CardsFanCard.tsx`, `src/components/cards/GridBentoCard.tsx`, `src/components/cards/CarouselCard.tsx`, `src/components/cards/ProfileHighlightCard.tsx`, `src/components/cards/SingleSpotlightCard.tsx`
- Test: `src/components/cards/DisplayModes.test.tsx`

**Interfaces:**
- Consumes: `LinkItem`, `MediaItem` (Task 2), `SafeImage`, `PlatformIcon` (Task 5), `sanitizeExternalUrl` (Task 2).
- Produces:
  - Shared prop contract `DisplayCardProps`: `{ item: LinkItem; onActivate: (item: LinkItem, subUrl?: string) => void; onShare: (item: LinkItem) => void; badgeText?: string; footerMeta?: React.ReactNode }`
  - All 7 display components (`ClassicCard`, `FeaturedCard`, `CardsFanCard`, `GridBentoCard`, `CarouselCard`, `ProfileHighlightCard`, `SingleSpotlightCard`).

- [ ] **Step 1: Write failing tests in `src/components/cards/DisplayModes.test.tsx`**

Test assertions to pin (including Review Focus #3):
- `ClassicCard`: renders circular thumbnail (or monochrome icon when `icon` is set and `thumbnailUrl` absent), centered title, optional badge, triggers `onActivate(item)` on main click and `onShare(item)` on 3-dot Share click without bubbling to `onActivate`.
- `FeaturedCard`: renders 16:9 inset media + bottom chin title + 3-dot Share button.
- `CardsFanCard`: renders fanned 3-layer media stack (`bière` with front/left/right images + subtitle `YouTube · Bùi Công Nam - Topic`); also renders gracefully with only 1 thumbnail (no crash, shows fallback side cards).
- `GridBentoCard`: renders 3-item bento (`1 large + 2 stacked`) AND renders 6 items without dropping or truncating any tile (zero item cap).
- `CarouselCard`: renders all slides (test with 5 slides), clicking Next/Prev buttons and pagination dots updates the active slide index (`aria-current="true"`), clicking a slide passes its individual `url` to `onActivate`.
- `ProfileHighlightCard`: renders 3-tile banner strip (or Buttercream Aurora fallback when `mediaItems` empty), overlapping circular avatar, handle/bio/stats, and Follow/Visit CTA pill.
- `SingleSpotlightCard`: renders centered 1:1 media spotlight; when 4 posts exist, clicking pagination dots switches the visible caption/image across all 4 posts cleanly.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/cards/DisplayModes.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement all 7 display mode components**

Ensure every card uses exact Buttercream Aurora styling (`rounded-[28px]`, `border-[var(--item-border)]`, `bg-[var(--item-bg)]`, hover wash), consistent right-aligned vertical 3-dot `Share` button (`aria-label="Share <title>"`, `e.stopPropagation()`), and graceful sparse-media fallbacks.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/cards/DisplayModes.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/cards/ClassicCard.tsx src/components/cards/FeaturedCard.tsx src/components/cards/CardsFanCard.tsx src/components/cards/GridBentoCard.tsx src/components/cards/CarouselCard.tsx src/components/cards/ProfileHighlightCard.tsx src/components/cards/SingleSpotlightCard.tsx src/components/cards/DisplayModes.test.tsx
git commit -m "feat: implement all 7 unlocked Linktree display mode cards"
```

---

### Task 7: Universal Content Blocks & Unified `ContentItemRenderer`

**Files:**
- Create: `src/components/cards/UniversalBlockCard.tsx`, `src/components/cards/ContentItemRenderer.tsx`
- Test: `src/components/cards/ContentItemRenderer.test.tsx`

**Interfaces:**
- Consumes: All 7 display mode cards (Task 6), `inspectFileUrl`, `generateVCard`, `generateIcsCalendar`, `formatCountdown`, `detectSmartEmbed` (Task 4), `sanitizeExternalUrl` (Task 2).
- Produces:
  - `ContentItemRenderer({ item, fallbackOwnerName, onOpenEmbed, onOpenFilePreview, onShare, onCopyToast })`
  - `UniversalBlockCard` (handles `text`, `divider`, `event`, `contact`, and enriches `commerce` & `file` metadata overlays).

- [ ] **Step 1: Write failing tests in `src/components/cards/ContentItemRenderer.test.tsx`**

Test assertions to pin:
- Routes `displayMode: 'classic' | 'featured' | 'cards' | 'grid' | 'carousel' | 'profile' | 'single'` to the corresponding card component.
- Spotify embed item (`actionType: 'embed'`) calls `onOpenEmbed(item)` on click instead of navigating away.
- `file` block displays uppercase extension badge (`PDF`, `ZIP`, `MP3`) and opens `onOpenFilePreview(item)` for previewable files (`pdf`, `audio`, `video`, `image`, `text`) or triggers safe download for archive/doc files.
- `commerce` block displays formatted price tag (`199.000₫`), optional discount/badge (`Sale`), and works across `classic`, `featured`, and `carousel` display modes.
- `contact` block supports Copy-to-clipboard (calling `onCopyToast`) and Save vCard `.vcf` download trigger.
- `event` block displays date, venue, countdown badge, RSVP link, and `"Add to Calendar (.ics)"` download button.
- `text` block renders title + multi-line note in soft Buttercream/Aurora tint box; `divider` renders decorative frost hairline without link chrome.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/cards/ContentItemRenderer.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `src/components/cards/UniversalBlockCard.tsx` and `src/components/cards/ContentItemRenderer.tsx`**

Provide clean browser blob download helper (`triggerFileDownload(filename, mimeType, content)`) for `.vcf` and `.ics` files, safe `window.open(..., '_blank', 'noopener,noreferrer')` for external links, and full support for combining `commerce` / `media` / `file` / `social` with all 7 display modes.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/cards/ContentItemRenderer.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/cards/UniversalBlockCard.tsx src/components/cards/ContentItemRenderer.tsx src/components/cards/ContentItemRenderer.test.tsx
git commit -m "feat: add universal commerce, contact, event, file, text, and divider content blocks"
```

---

### Task 8: Interactive Modals, Password Gate, Personalized Footer & Desktop QR Widget

**Files:**
- Create: `src/components/modals/ShareModal.tsx`, `src/components/modals/FollowersModal.tsx`, `src/components/modals/MediaEmbedModal.tsx`, `src/components/modals/AlolanAboutModal.tsx`, `src/components/layout/ProfileFooter.tsx`, `src/components/layout/DesktopQrWidget.tsx`
- Test: `src/components/modals/Modals.test.tsx`

**Interfaces:**
- Consumes: `ModalShell`, `QrCodeSvg`, `SafeImage`, `BrandIcons` (Task 5), `buildShareTargets`, `inspectFileUrl`, `detectSmartEmbed` (Task 4), `verifyStudioPassword` (Task 3).
- Produces:
  - `ShareModal({ isOpen, mode: 'profile' | 'link', profile, item?, pageUrl, initialTab?: 'share' | 'qr', onClose, onToast })`
  - `FollowersModal({ isOpen, profile, followers, totalFollowers, onClose })`
  - `MediaEmbedModal({ isOpen, item, onClose, onShare })`
  - `AlolanAboutModal({ isOpen, profile, studioAuth, snowEnabled, isUnlocked, onToggleSnow, onUnlockSuccess, onOpenStudio, onClose })`
  - `ProfileFooter({ displayName, snowEnabled, onOpenShare, onOpenQr, onToggleSnow, onOpenAbout })`
  - `DesktopQrWidget({ url })`

- [ ] **Step 1: Write failing tests in `src/components/modals/Modals.test.tsx`**

Test assertions to pin:
- `ShareModal` (`mode="profile"`): shows warm obsidian preview card with `"Minh Đạt"` & `"@mdat.ths04"`, zero `"Linktree"` text, clicking `Copy link` writes `pageUrl` to clipboard and triggers toast, clicking `Messenger` on desktop copies link and calls toast `"Link copied — paste in Messenger"`, switching to `QR Code` tab renders `<svg>` QR.
- `ShareModal` (`mode="link"`): displays item thumbnail, title, URL, Copy link, and `"Open link"` anchor.
- `FollowersModal`: lists all 3 seeded follower accounts (`168`, `113`, `2`), total `283 followers`, and `Follow`/`Subscribe` links.
- `MediaEmbedModal`: renders Spotify `<iframe>` with loading state + `"Open in Spotify"` CTA + Share & Close buttons; for `.mp3` renders `<audio controls>`, for `.mp4` renders `<video controls>`, for `.pdf` renders PDF embed + Download button, and for generic web iframe renders `"Open in new tab"` fallback.
- `AlolanAboutModal`: shows `"Alolan Ninetales · #038"` and Snowfall toggle by default WITHOUT showing password input; clicking the discreet padlock button (`aria-label="Unlock Studio"`) reveals the password input; submitting wrong password displays inline error; submitting correct password calls `onUnlockSuccess()`.
- `ProfileFooter`: zero `"Linktree"` strings; renders `"Share Minh Đạt's Page"` CTA and `QR Code`, `Snowfall`, `About` controls.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/modals/Modals.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement all 4 modal components, `ProfileFooter`, and `DesktopQrWidget`**

Include progressive failure cooldown (e.g., 1s → 2s → 4s after 3 wrong guesses) inside `AlolanAboutModal` password form, Escape key closing via `ModalShell`, and zero Linktree branding everywhere.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/modals/Modals.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/modals/ src/components/layout/
git commit -m "feat: add interactive modals, password gate, personal footer, and desktop QR widget"
```

---

### Task 9: Hidden Password-Protected Studio Workspace

**Files:**
- Create: `src/components/studio/HeaderStylePicker.tsx`, `src/components/studio/DisplayModePicker.tsx`, `src/components/studio/AddContentCatalogModal.tsx`, `src/components/studio/StudioItemEditor.tsx`, `src/components/studio/StudioDraftBar.tsx`, `src/components/studio/StudioDrawer.tsx`
- Test: `src/components/studio/StudioDrawer.test.tsx`

**Interfaces:**
- Consumes: All config types & `validateProfileConfig` (Task 2), `hashStudioPassword` (Task 3), `detectSmartEmbed`, `inspectFileUrl` (Task 4), `ModalShell`, `BrandIcons` (Task 5).
- Produces:
  - `StudioDraftBar({ hasDraft, hasConflict, onOpenStudio, onExportJson, onDiscardDraft, onKeepDraftOnConflict, onLoadLiveOnConflict, onLockStudio })`
  - `StudioDrawer({ isOpen, config, onChangeConfig, onExportJson, onCopyJson, onImportConfig, onDiscardDraft, onLockStudio, onClose, onToast })`

- [ ] **Step 1: Write failing tests in `src/components/studio/StudioDrawer.test.tsx`**

Test assertions to pin (including Review Focus #2):
- **Links & Content tab:**
  - Can add a new section and add an unlimited number of links/blocks via `AddContentCatalogModal` across categories (`Suggested`, `Commerce`, `Social`, `Media`, `Contact`, `Events`, `Text`, `View all`).
  - `DisplayModePicker` displays all 7 modes (`Classic`, `Featured`, `Cards`, `Grid`, `Carousel`, `Profile`, `Single`) with zero Pro lock; selecting `Carousel` updates the item's `displayMode` to `'carousel'` and allows adding unlimited `mediaItems`.
  - Can reorder sections/items up & down, duplicate an item, and delete an item.
- **Profile & Header tab:**
  - `HeaderStylePicker` displays all 5 header layouts (`Classic`, `Hero`, `Banner`, `Cutout`, `Shape`) with zero Pro lock; switching to `Shape` reveals the 6 shape presets (`lobe`, `squircle`, `arch`, `flower`, `hexagon`, `star`) and updates `config.profile`.
  - Can add/edit/delete social links and follower breakdown accounts.
- **Theme & Password tab:**
  - Updating Studio password generates a fresh PBKDF2-SHA256 `studioAuth` object in `config` (never stores plaintext) and triggers confirmation toast.
- **Export & Import tab:**
  - Clicking `Download profile.config.json` / `Copy JSON` invokes callbacks; importing malformed JSON shows an inline validation error and does NOT invoke `onImportConfig`; importing valid JSON calls `onImportConfig(parsed)`.
  - Clicking `Lock Studio` calls `onLockStudio()`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/studio/StudioDrawer.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement all 6 Studio components**

- `HeaderStylePicker`: clean miniature visual previews matching the user's uploaded Header screenshot (`Classic`, `Hero`, `Banner`, `Cutout`, `Shape`).
- `DisplayModePicker`: clean miniature visual previews matching the user's uploaded Display screenshot (`Classic`, `Featured`, `Cards`, `Grid`, `Carousel`, `Profile`, `Single`).
- `AddContentCatalogModal`: category sidebar (`Suggested`, `Commerce`, `Social`, `Media`, `Contact`, `Events`, `Text`, `View all`) matching the user's uploaded screenshot + instant search + quick templates (Spotify, YouTube, Generic Web Embed, PDF/Document, Audio, Video, Product/Tip Jar, vCard Contact, Event/ICS, Rich Text, Divider, Any Social/URL).
- `StudioItemEditor`: edits all common and type-specific fields, unlimited `mediaItems` list, plus local file picker enforcing the `250 KB` safety check (small files offer direct preview/data URL or `./assets/files/<name>` repo path; larger files default to `./assets/files/<name>` with a clear reminder to copy into `public/assets/files/` before pushing to GitHub).
- `StudioDrawer` & `StudioDraftBar`: clean Buttercream Aurora drawer UI with live updates, conflict banner, JSON download/copy/import, password rotation, and Lock Studio.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/studio/StudioDrawer.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/studio/
git commit -m "feat: add hidden password-gated Studio with 5 header styles, 7 display modes, and universal content catalog"
```

---

### Task 10: Full Application Assembly, Integration Tests, Production Build & Documentation

**Files:**
- Create/Modify: `src/App.tsx`, `src/main.tsx`, `README.md`
- Test: `src/App.integration.test.tsx`

**Interfaces:**
- Consumes: All components, hooks, config, storage, and utilities from Tasks 1–9.
- Produces: Complete production-ready application (`dist/`), comprehensive end-to-end integration test suite, and owner deployment & Studio password guide in `README.md`.

- [ ] **Step 1: Write failing end-to-end integration tests in `src/App.integration.test.tsx`**

Test assertions to pin (including Review Focus #4):
- Public first load renders `"Minh Đạt"`, `"bạc 'hà' xỉu"`, `"283 followers"`, all 3 section headers (`🩵ˇsoziale Medien`, `💛ˇMusik`, `🩷ˇArbeitszimmer`), all 16 cloned items, `"View on mobile"` QR widget, zero `"Linktree"` strings, and zero `"Studio Draft"` controls.
- Clicking a Spotify item (`Dành hết xuân thì để chờ em...`) opens `MediaEmbedModal` with Spotify iframe (`4gSAd0Lt6ik2UMDIPPhxOR`).
- Clicking `"283 followers"` opens `FollowersModal`; clicking top-right Share opens `ShareModal`; clicking a link's 3-dot button opens per-link `ShareModal`.
- Full hidden Studio lifecycle:
  1. Click top-left Alolan crest → shows public Alolan Ninetales card (no password field yet).
  2. Click discreet padlock → enter wrong password → rejected; enter initial setup password → Studio opens.
  3. Switch Header Style from `Classic` to `Banner`, add a new `Commerce` item in `Carousel` mode, verify the live page behind Studio updates immediately and `"Studio Draft"` bar appears.
  4. Click `Lock Studio` → Studio closes, `"Studio Draft"` bar disappears, and the page immediately reverts to the clean public deployed config (`headerStyle: 'classic'`, original 16 items).
  5. Re-unlock Studio → saved `localStorage` draft automatically re-activates with the new item intact.
  6. Simulate newer deployed config fingerprint mismatch → conflict banner appears offering `"Keep Draft"` or `"Load Live Config"`.

- [ ] **Step 2: Run integration test to verify it fails**

Run: `npx vitest run src/App.integration.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `src/App.tsx`, `src/main.tsx`, and `README.md`**

- `src/App.tsx`: wires `seedConfig`, `resolveActiveConfig` (auth-gated draft + conflict state), `snowEnabled` preference (respecting `prefers-reduced-motion`), `document.title` sync, toast notifications, all 4 modals, `StudioDrawer`, `StudioDraftBar`, `AlolanAtmosphere`, `TopBar`, `ProfileHeader`, section & item list (`ContentItemRenderer`), `ProfileFooter`, and `DesktopQrWidget`.
- `README.md`: concise owner handbook in Vietnamese + English commands covering local dev (`npm run dev`), running tests (`npm run test:run`), deploying to GitHub Pages (enabling Pages → Source: GitHub Actions), initial Studio unlock password (`alolan-ninetales-038`) with step-by-step instructions to change it immediately (via Studio Theme & Password tab or `npm run studio:hash-password`), and adding local files into `public/assets/files/`.

- [ ] **Step 4: Run full test suite, typecheck, and production build**

Run: `npm run test:run; npm run typecheck; npm run build`
Expected: All unit & integration tests PASS, zero TypeScript errors, clean static bundle in `dist/` with relative `./assets/...` paths ready for GitHub Pages.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/main.tsx src/App.integration.test.tsx README.md
git commit -m "feat: assemble Alolan Ninetales bio-link app with full integration tests and deployment docs"
```
