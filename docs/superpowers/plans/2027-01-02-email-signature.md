# Email Signature (`contact@ths04.id.vn`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a zero-dependency Node generator (`email-signature/build.mjs`) that compiles two pure-HTML, zero-image Pastel Chalk × Minecraft email signatures (`overworld.html`, `work.html`) plus an interactive Light/Dark/Mobile preview & 1-click copy workbench (`workbench.html`) verified against Gmail and OxMail constraints.

**Architecture:** `email-signature/build.mjs` stores the `DESIGN.md` Pastel Chalk v2 palette, readable ASCII pixel-art matrices for the **Soul Lantern** and **Crafting Table + Emerald**, and template builders that run horizontal `colspan` RLE compression and strict HTML minification. Running `node email-signature/build.mjs` generates `overworld.html`, `work.html`, and embeds both exact compiled payloads into `workbench.html` alongside a Light/Dark/360px simulator and Gmail/OxMail copy buttons. `tests/emailSignature.test.ts` runs under the existing Vitest `unit` project (`tests/**/*.test.ts`) to assert every constraint automatically.

**Tech Stack:** Node.js ESM (`>= 22`), Pure Inline HTML4/CSS Tables, Vitest + JSDOM (existing repo harness). Zero new dependencies, `0 kB` added to public site bundle.

**Spec:** [2027-01-02-email-signature-design.md](file:///d:/4_Projects/HowDidWeGetHere/docs/superpowers/specs/2027-01-02-email-signature-design.md)

## Global Constraints

- Overworld compiled HTML `<= 8,800` chars; Work compiled HTML `<= 5,500` chars (strict buffer under Gmail's `10,000`-char limit).
- Zero forbidden tags/patterns in both compiled signatures: `<style`, `<script`, `<svg`, `<img`, `<link`, `var(`, `calc(`, `url(`, `background-image`, `linear-gradient`, `position:`, `display:flex`, `display:grid`, `data:`.
- Every `<table>` uses `cellpadding="0" cellspacing="0" border="0" role="presentation"`.
- Every external `<a>` uses `https://` with `target="_blank" rel="noopener noreferrer"`, explicit inline `color` and `text-decoration:none`; email link uses `mailto:contact@ths04.id.vn`.
- Max width `480px` (`width:100%;max-width:480px`) with zero horizontal overflow at `360px`.
- English UI copy with Vietnamese diacritics preserved on `Minh Đạt`; zero phone number; zero changes to `src/` or `worker/`.

## Review Focus

- **Collapsed empty pixel `<td>` cells in Gmail/OxMail:** Email engines collapse `<td></td>` to `0px`; every RLE pixel cell MUST contain `&nbsp;` with `width`, `height`, `bgcolor`, and inherited `font-size:1px;line-height:<px>px`.
- **RLE grid width drift:** A malformed pixel row or wrong `colspan` sum breaks the entire emblem silhouette; assert every row's `colspan` sum equals the exact matrix width.
- **Auto-linkified blue text in Gmail / Apple Mail:** Bare `contact@ths04.id.vn` or `ths04.id.vn` inside `<a>` can turn default link blue unless wrapped with explicit inline `color` and `text-decoration:none` on both `<a>` and inner `<span>`.
- **Gmail Rich Paste vs OxMail Raw HTML mismatch:** `workbench.html` must copy the exact unmutated signature HTML (not extra workbench wrapper divs) via `ClipboardItem({ 'text/html', 'text/plain' })` with a `Selection` + `execCommand('copy')` fallback for `file://` origins where `navigator.clipboard.write` may be restricted.
- **Overworld 9-slot Hotbar alignment & empty-slot distinction:** Slots `1..5` must be clickable links to the 5 specified URLs (`ths04.id.vn`, `/work`, GitHub, Chronicles, Telegram) and slots `6..9` must render as non-link recessed empty slots displaying `6`, `7`, `8`, `9` inside a fixed 9-column table (`table-layout:fixed`).

---

### Task 1: Pixel-Art RLE Engine, Signature Builders & Compliance Tests

**Files:**
- Create: `email-signature/build.mjs`
- Create (generated): `email-signature/overworld.html`
- Create (generated): `email-signature/work.html`
- Test: `tests/emailSignature.test.ts`

**Interfaces:**
- Produces (exported from `email-signature/build.mjs`):
  - `PALETTE`: frozen object of Pastel Chalk v2 hex tokens from `DESIGN.md`
  - `OVERWORLD_SLOTS`: array of 9 slot descriptors (`1..5` active with `{ slot, code, label, url, accent, bg, ink, selected? }`; `6..9` empty `{ slot, empty: true }`)
  - `WORK_LINKS`: array of 3 link descriptors (`ths04.id.vn/work`, `github.com/ths04mdat`, `contact@ths04.id.vn`)
  - `compressPixelGrid(rows: string[], colorMap: Record<string, string>, pixelSize: number): { html: string; width: number; height: number; cellCount: number; rowColSums: number[] }`
  - `buildOverworldSignature(): string`
  - `buildWorkSignature(): string`
  - `buildAll(options?: { write?: boolean }): { overworld: string; work: string; workbench: string }`

- [ ] **Step 1: Write the failing Vitest compliance suite in `tests/emailSignature.test.ts`**

Create `tests/emailSignature.test.ts` importing `compressPixelGrid`, `buildOverworldSignature`, `buildWorkSignature`, `OVERWORLD_SLOTS`, `WORK_LINKS` from `../email-signature/build.mjs` and asserting:
1. `compressPixelGrid` compresses consecutive identical colors via `colspan`, preserves transparent/empty cells using `bgcolor` omitted or transparent background, ensures every cell contains `&nbsp;`, and returns `rowColSums` all equal to matrix width (throws if jagged rows are passed).
2. `buildOverworldSignature()` returns minified pure HTML:
   - `length <= 8800` (Gmail `< 10,000` safety budget)
   - Contains zero forbidden tags/CSS (`<style`, `<script`, `<svg`, `<img`, `<link`, `var(`, `calc(`, `url(`, `background-image`, `linear-gradient`, `position:`, `display:flex`, `display:grid`, `data:`)
   - Contains Pale Birch card fill `#FAF7F3`, Oak Item Frame colors (`#CBB08B`, `#9D6046`), Soul Lantern cyan `#6CE4F2` + core `#F3FEFF`, `ADVANCEMENT`, `Minh Đạt`, `@mdat.ths04`, `contact@ths04.id.vn`, `Vietnam (UTC+7)`, XP level `04` + `#A3DE7E`
   - Parses cleanly in JSDOM: contains a 9-column Hotbar row (`9` `<td>` slots in the hotbar row) where slots `1..5` hold clickable `<a>` links to `https://ths04.id.vn`, `https://ths04.id.vn/work`, `https://github.com/ths04mdat`, `https://chronicles.ths04.id.vn`, `https://t.me/ths04mdat`, and slots `6..9` contain NO `<a>` tags while showing `6`, `7`, `8`, `9`.
   - Every `<a>` has explicit inline `color:` and `text-decoration:none`, and external links have `target="_blank"` and `rel="noopener noreferrer"`.
3. `buildWorkSignature()` returns minified pure HTML:
   - `length <= 5500`
   - Zero forbidden tags/CSS
   - Outer card wrapper does NOT set an opaque background color (`transparent` / no `bgcolor` on main card table)
   - Contains Crafting Table + Emerald colors (`#E4CBA9`, `#82D8AA`, `#155E3B`), `CRAFTING BENCH`, `Minh Đạt`, `Computer Science Student`, `Vietnam (UTC+7)`, and exact links `https://ths04.id.vn/work`, `https://github.com/ths04mdat`, `mailto:contact@ths04.id.vn`.
   - Every `<a>` has explicit inline `color:` and `text-decoration:none`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run --project unit tests/emailSignature.test.ts`
Expected: FAIL because `email-signature/build.mjs` does not exist yet.

- [ ] **Step 3: Implement `compressPixelGrid`, pixel matrices, `buildOverworldSignature`, `buildWorkSignature`, and CLI emitter in `email-signature/build.mjs`**

Implement in `email-signature/build.mjs`:
- `PALETTE` with exact `DESIGN.md` hex values.
- `SOUL_LANTERN_MATRIX` (`9×10` crisp pixel matrix modeled after `public/favicon-64x64.png`: hanging ring, slate cap `#69636E`/`#332E38`, vertical iron bars, `#3EB4C9`/`#6CE4F2` soul flame with `#F3FEFF` white teardrop core, base pedestal, and floating `#6CE4F2` left sparkle + `#F7B963` right sparkle) rendered at `5px` per voxel inside a pure-HTML **Oak Item Frame** (`#5D412C` outer border, `#CBB08B` oak frame, `#9D6046` leather recess).
- `CRAFTING_EMERALD_MATRIX` (`9×9` crisp pixel matrix modeled after `crafting-bench.webp` + `emerald-gem.webp`: warm oak `3×3` grid top `#E4CBA9`/`#C4A07A` with `#5D412C` lines, `#F7B963` warm center square, and a faceted Emerald gem `#82D8AA`/`#4BB881`/`#155E3B` with `#FFFDF9` glint anchored in the bottom-right corner) rendered at `5px` per voxel inside a subtle dashed chalk border.
- `compressPixelGrid(rows, colorMap, pixelSize)`: validates non-empty rectangular rows, run-length encodes each row horizontally into `colspan` `<td>`s with `width`, `height`, `bgcolor` (when non-transparent), inline `background-color`, and `&nbsp;` so cells never collapse, wrapped in `<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;font-size:1px;line-height:${pixelSize}px">`.
- `buildOverworldSignature()`: builds the Pale Birch `#FAF7F3` card with 4 corner gem cells (`#F7B963` & `#6CE4F2`), dashed chalk inner border, two-column header (Oak Item Frame Soul Lantern left, Advancement pill + `Minh Đạt` + handle/role + email/location right), full-width clickable Hotbar legend strip, segmented XP bar (`04` in `#265D28` + `#A3DE7E` lime segments), and fixed 9-column Hotbar (`[1]` selected Creaking Amber frame, `[2..5]` biome-tinted clickable slots, `[6..9]` recessed empty inventory bevels). Strips inter-tag whitespace cleanly.
- `buildWorkSignature()`: builds the `transparent`-surface Crafting Bench card with 4 tiny Emerald/Amber corner accents, dashed chalk top/bottom rules, two-column header (Crafting Table + Emerald pixel emblem left, `CRAFTING BENCH · PORTFOLIO` + `Minh Đạt` + `Computer Science Student · Android & Full-Stack Builder` + `Vietnam (UTC+7)` right), clean 3-link action row (`ths04.id.vn/work` · `github.com/ths04mdat` · `contact@ths04.id.vn`), and a thin segmented Emerald/Amber footer accent bar.
- Stub `buildWorkbenchHtml` returning empty string temporarily until Task 2, and wire CLI entry (`if (process.argv[1] && ...)` -> `buildAll({ write: true })`).

- [ ] **Step 4: Run generator and unit tests to verify Task 1 passes**

Run: `node email-signature/build.mjs; npx vitest run --project unit tests/emailSignature.test.ts`
Expected: PASS — all Task 1 assertions pass, printed char counts strictly below `8,800` (Overworld) and `5,500` (Work).

- [ ] **Step 5: Commit Task 1**

```bash
git add email-signature/build.mjs email-signature/overworld.html email-signature/work.html tests/emailSignature.test.ts
git commit -m "feat(email-signature): add pure-HTML Overworld & Work signature generator and compliance tests"
```

---

### Task 2: Interactive Preview & 1-Click Copy Workbench (`workbench.html`) + Visual Verification

**Files:**
- Modify: `email-signature/build.mjs`
- Create (generated): `email-signature/workbench.html`
- Modify: `tests/emailSignature.test.ts`

**Interfaces:**
- Consumes: `buildOverworldSignature()`, `buildWorkSignature()`, `PALETTE` from `email-signature/build.mjs`
- Produces: `buildWorkbenchHtml({ overworld: string, work: string }): string` and compiled `email-signature/workbench.html`

- [ ] **Step 1: Add failing workbench & generated-file tests to `tests/emailSignature.test.ts`**

Extend `tests/emailSignature.test.ts` to assert:
1. `buildWorkbenchHtml({ overworld, work })` outputs a standalone HTML5 document containing:
   - Both exact compiled signature payloads embedded cleanly for rendering and raw-HTML copy
   - Light Mode / Simulated Dark Mode toggle (`#FFFFFF` vs `#1B1A1F` inbox canvas) and Desktop (`600px`) / Mobile (`360px`) viewport toggle
   - Live Gmail `10,000`-character count indicator for both Overworld and Work
   - Dedicated **Copy for Gmail (Rich HTML)** button (using `ClipboardItem` + `Selection`/`execCommand('copy')` `file://`-safe fallback) and **Copy Raw HTML for OxMail** button + step-by-step install guide for Gmail & OxMail.
2. On-disk files `email-signature/overworld.html`, `email-signature/work.html`, and `email-signature/workbench.html` exist and match `buildAll({ write: false })` byte-for-byte (no drift!).

- [ ] **Step 2: Run test to verify new tests fail**

Run: `npx vitest run --project unit tests/emailSignature.test.ts`
Expected: FAIL on workbench assertions.

- [ ] **Step 3: Implement `buildWorkbenchHtml` in `email-signature/build.mjs` and regenerate all files**

Implement a Pastel Chalk v2 themed, self-contained `workbench.html` (zero external CDN requests required to operate offline, graceful system font fallback, Firefox 60fps compliant — zero `background-position`/`box-shadow`/`filter` animations):
- Side-by-side / tabbed showcase of **Overworld** and **Work** inside a realistic mock email message frame (`From: Minh Đạt <contact@ths04.id.vn>`).
- Interactive toolbar:
  - Canvas switcher: **Light Inbox** (`#FFFFFF`), **Gmail/Apple Dark Inbox** (simulated dark canvas `#1E1D23` with realistic color-scheme inversion preview toggle), **Warm Paper** (`#F4F0EC`).
  - Viewport switcher: **Desktop (`560px`)** vs **Mobile (`360px`)** to visually verify zero horizontal overflow on the 9-slot Hotbar.
  - Per-variant live metrics pill: exact character count vs `10,000` Gmail limit, `0` external images badge, `OxMail Safe` badge.
  - **Copy for Gmail (Rich HTML)** button: writes `text/html` + `text/plain` via `navigator.clipboard.write([new ClipboardItem(...)])` and falls back automatically to selecting a hidden live-rendered DOM node + `document.execCommand('copy')` so it works identically whether opened via `file://` or `http://`.
  - **Copy Raw HTML (OxMail)** button: copies exact minified HTML string + collapsible raw source `<textarea>` for manual copy fallback.
  - Concise collapsible setup instructions for **Gmail** (Settings → Signature → Paste `Ctrl+V`) and **OxMail** (Settings → Mail → Signatures → Source Code `<>` → Paste Raw HTML).

- [ ] **Step 4: Run full build, full unit test suite, and visual verification**

Run:
```powershell
node email-signature/build.mjs; npx vitest run --project unit tests/emailSignature.test.ts; npm run typecheck
```
Expected: All tests PASS (0 failures), `typecheck` exits 0, `overworld.html` <= `8,800` chars, `work.html` <= `5,500` chars, and `workbench.html` matches generated output byte-for-byte.

- [ ] **Step 5: Visually inspect `email-signature/workbench.html` in Desktop Light, Simulated Dark, and Mobile `360px` modes**

Verify both pixel-art emblems (Soul Lantern in Oak Item Frame + Crafting Table/Emerald), 9-slot Hotbar proportions (5 active + 4 empty recessed), Work transparent surface contrast, and zero horizontal overflow at `360px`. Fix any visual rough edges via `build.mjs`, re-run tests, and confirm clean diff.

- [ ] **Step 6: Commit Task 2**

```bash
git add email-signature/build.mjs email-signature/overworld.html email-signature/work.html email-signature/workbench.html tests/emailSignature.test.ts
git commit -m "feat(email-signature): add interactive workbench preview and copy tool for Gmail & OxMail"
```
