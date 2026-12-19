# ToQGer Rainbow Line — Pastel Express Bio-Link Design Specification

- **Date:** 2026-12-19
- **Owner:** Minh Đạt (`mdat.ths04`)
- **Theme Concept:** *Rainbow Line · Pastel Express* (Super Sentai #38 — *Ressha Sentai ToQGer* & Super Sentai Railway Fleet)
- **Selected Visual Scope:** Direction 1 + Selectable Ressha Fleet Hybrid (preserve real personal links, avatar, and real social/music thumbnails; auto-assign & allow choosing pastel Sentai train illustrations for links without thumbnails)
- **Selected Implementation Approach:** Approach A — Bespoke Canva/Freepik-Style Pastel Vector Illustration Suite + Formal 3-Layer Design System (`/design-system`) + Built-in Studio Ressha Picker
- **Work Size:** Project (full visual re-architecture, design token system, bespoke illustration suite, content/UX refresh, Studio Ressha Picker, and full test suite update)

---

## 1. Intent & Why

Minh Đạt's self-owned static GitHub Pages bio-link currently uses a Pokémon *Alolan Ninetales* concept built with crude hand-coded inline SVGs (`AlolanNinetalesArt.tsx`, `public/favicon.svg`) and flat CSS variables paired with icy frost-blue accents. That Pokémon motif proved difficult to style tastefully and the hand-coded SVG illustrations looked rigid and amateurish.

This redesign replaces the entire visual identity, copy, token architecture, icons, favicon, OG thumbnail, and ambient experience around **Super Sentai ToQGer** — centered on **steam locomotives, high-speed electric/Shinkansen trains, urban commuter trains, and Sentai support/utility trains** — while keeping the website's signature **warm pastel cream-yellow (`pastel kem-vàng`)** base and soft, welcoming aesthetic.

All decorative illustrations shift away from hand-coded inline SVGs to a cohesive suite of **Canva/Freepik-style flat-pastel vector illustrations** (soft rounded forms, warm cream-harmonized tones, crisp WebP/PNG assets with clean alpha transparency), organized underneath a formal **3-layer Design System** (`Primitive → Semantic → Component`).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Complete Rebrand to ToQGer (*Rainbow Line · Pastel Express*):**
  - Remove 100% of Pokémon / Alolan Ninetales visuals, copy, filenames, CSS classes (`an-*` → `tq-*`), Pokédex `#038` labels, fox SVGs, icy aurora accents, and snowfall copy.
  - Celebrate ToQGer's railway spirit (*Super Sentai #38*, *Rainbow Line*, *Imagination*, steam + electric + support Ressha) softly and tastefully so personal links remain the star.
- **Formal 3-Layer Design System (`/design-system`):**
  - Define a W3C DTCG single source of truth (`src/styles/design-tokens.json`) covering **Primitive**, **Semantic**, and **Component** token layers.
  - Generate `src/styles/design-tokens.css` via `.agents/skills/design-system/scripts/generate-tokens.cjs` and consume semantic/component CSS variables across `src/styles/theme.css` and React components.
  - Maintain the warm **pastel cream-yellow** primary palette (`>= 85%` visual area) accented gently by desaturated **Pastel Rainbow Line** colors (`red`, `blue`, `yellow`, `green`, `pink`, `orange`, `gold`, `diesel`).
- **Zero Hand-Coded Decorative SVGs:**
  - Replace all decorative SVG art (desktop companion, header watermark, footer medallion, About portrait, crest icon, favicon) with bespoke, palette-locked **Canva/Freepik-style flat-pastel vector illustrations** stored locally under `public/assets/toqger/`.
  - Keep crisp monochrome brand logos (`Instagram`, `Facebook`, `TikTok`, `YouTube`, `Threads`, `GitHub`, etc.) and Lucide UI icons where functional icons belong.
- **Direction 1 + Selectable Ressha Fleet Hybrid:**
  - Preserve Minh Đạt's real identity (`Minh Đạt`, `@mdat.ths04`, `bạc 'hà' xỉu`, animated `avatar.gif`), real follower accounts & live-sync behavior, all 16 real URLs, and all existing real social/playlist photo thumbnails.
  - Links **without** a custom photo thumbnail (initially `GitHub` and `My best Achievement`, plus any newly added thumbnail-less link or sparse multi-media fallback slot) render a cohesive pastel **Ressha train illustration**.
  - Add a **10-train Super Sentai Ressha Catalog** (`steam`, `electric`, and `support` trains) and a visual **Ressha Picker** inside Studio (`StudioItemEditor`) so the owner can attach any train type (or opt for monochrome icon only via `'none'`) to any thumbnail-less link.
- **Complete Feature Parity & Polish:**
  - Preserve all 5 header layouts (`classic`, `hero`, `banner`, `cutout`, `shape`), all 7 display modes (`classic`, `featured`, `cards`, `grid`, `carousel`, `profile`, `single`), all 4 collection layouts (`list`, `grid`, `carousel`, `showcase`), all 5 modals, live sync, and the hidden PBKDF2-SHA256 Studio (keeping the existing password hash/salt untouched).
  - Add proper multi-size PNG favicons (`favicon-32x32.png`, `favicon-64x64.png`, `apple-touch-icon.png`) and a `1200×630` Open Graph / Twitter social preview thumbnail (`og-thumbnail.png`).

### Non-Goals
- No backend server, CMS database, or third-party Canva/Freepik runtime API calls.
- No replacing Minh Đạt's real personal avatar or real social/playlist photo thumbnails by default.
- No dark mode toggle in this release (though the 3-layer token architecture makes future theme variants trivial).
- No renaming the git repository or changing GitHub Pages deployment architecture.

### Anti-Goals (Failure Conditions)
- Any lingering Alolan Ninetales / Pokémon text, fox silhouettes, `#038` Pokédex branding, or icy blue frost styling.
- Any hand-coded multi-path decorative SVG illustrations for trains, tracks, or stations.
- Generated artwork with harsh rectangular edges, mismatched white backgrounds against cream surfaces, watermarks, or garish saturated primary Sentai colors that clash with the soft cream-yellow palette.
- Breaking existing Studio PBKDF2 unlock credentials, GitHub Pages relative subpath (`./`) asset loading, reduced-motion accessibility, or WCAG AA contrast (`>= 4.5:1` for normal text).

---

## 3. Constraints

- **Static GitHub Pages Hosting & Canonical OG URL:**
  - `vite.config.ts` keeps `base: process.env.BASE_PATH || './'`. Every generated illustration, favicon, and Ressha thumbnail lives inside `public/` and resolves through `resolveAssetUrl('./assets/toqger/...')` (and relative `./` paths in `index.html` for favicons and scripts).
  - Because Open Graph and Twitter Card crawlers require absolute `https://` URLs, `vite.config.ts` injects the canonical `SITE_URL` into `index.html` (`og:url`, `og:image`, `twitter:image`) via a `transformIndexHtml` plugin, defaulting to `https://ths04mdat.github.io/AlolanNinetales/` locally.
  - In `.github/workflows/deploy.yml`, `SITE_URL` is automatically derived from `${{ vars.SITE_URL || format('https://{0}.github.io/{1}/', github.repository_owner, github.event.repository.name) }}` so when the owner renames the GitHub repository later (or adds a custom domain `SITE_URL` variable), social preview cards keep working automatically with zero code edits.
- **Asset Quality & Performance Budget:**
  - Decorative PNG/WebP overlays (`flank-*`, `header-*`, `footer-*`, `crest-*`) must have clean alpha transparency (no boxy halos) and be optimized to WebP (with PNG only for favicons, Apple touch icon, and OG social thumbnail where standards require PNG).
  - Target total asset footprint for `public/assets/toqger/` under ~2.0 MB, with `loading="lazy"` on below-the-fold / desktop-only flanking art and `loading="eager"` on header/crest visuals.
- **Backward Compatibility & Security:**
  - Preserve the exact existing `studioAuth` PBKDF2-SHA256 `salt` and `hash` in `src/data/profile.config.json`.
  - Preserve URL sanitization (`sanitizeExternalUrl`, `sanitizeImageUrl`) rejecting `javascript:`, `data:image/svg+xml`, etc.
  - Accept legacy `theme.snowEnabled` / `theme.snowIntensity` fields gracefully if an older exported `profile.config.json` is imported into Studio, normalizing them seamlessly to the new `theme.atmosphereEnabled` / `theme.atmosphereIntensity` fields (builder/architect call — see Section 6).
- **Accessibility & Motion:**
  - Keep WCAG AA contrast on all buttercream surfaces (`#241C14` primary ink, `#6B5D4D` secondary ink).
  - All decorative train art and drifting steam/sparkle motes use `aria-hidden="true"` and `pointer-events-none`.
  - Honor `prefers-reduced-motion: reduce` by disabling ambient steam/sparkle animation and hover motion transitions.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **A. Bespoke Pastel Vector Asset Suite + 3-Layer Design System + Full Ressha Picker** | Formal 3-layer W3C DTCG design tokens (`design-tokens.json` → `design-tokens.css`). Replace all decorative SVGs with ~16 bespoke Canva/Freepik-style flat-pastel vector illustrations (scenes, crest, favicons, OG thumbnail, and 10 individual selectable Ressha train illustrations for thumbnail-less links). | Requires careful multi-asset generation, transparency cleanup, and visual QA (~1.5–2 MB WebP/PNG assets), but delivers genuine storybook Canva/Freepik softness and 100% palette harmony. | **Selected** (user choice & recommendation) |
| **B. Hybrid Hero Scenes + Ticket-Stamp Badges** | Generate only 4–5 large illustrations while using CSS/icon boarding-pass badges for the 10 selectable Ressha train options. | Lighter asset budget (~400 KB) and faster to build, but link thumbnails look like geometric tags rather than illustrated pastel trains. | Rejected |
| **C. Tokenized Shell + User-Supplied Canva/Freepik Downloads** | Build token/UI scaffolding and wait for the user to hunt, license, recolor, and drop external Canva/Freepik elements manually. | Gives user direct pick from external packs, but blocks completion and risks inconsistent line weights and mismatched cream tones. | Rejected (note: Approach A keeps clean folder paths so any asset can still be swapped later) |

---

## 5. Detailed Design Specification

### 5.1 Three-Layer Design Token Architecture (`/design-system`)

Single source of truth: `src/styles/design-tokens.json` → generated via `node .agents/skills/design-system/scripts/generate-tokens.cjs --config src/styles/design-tokens.json -o src/styles/design-tokens.css`.

#### Layer 1 — Primitive Tokens (`--primitive-*`)
- **Cream-Yellow Scale (Primary Brand Canvas):**
  - `color.cream.50`: `#FFFDF6` (Vanilla Porcelain — card center & bright pills)
  - `color.cream.100`: `#FFF8E2` (Buttercream Silk — card upper wash)
  - `color.cream.200`: `#FAEDC8` (Soft Custard — pill hover & soft tint)
  - `color.cream.300`: `#F4E1AB` (Honey Butter — active pills & tags)
  - `color.cream.400`: `#EBDCB8` (Sunlit Parchment — desktop outer surround)
  - `color.cream.500`: `#D9C596` (Warm Brass Sand — standard borders)
  - `color.cream.600`: `#B89F6A` (Antique Ticket Brass — emphasis borders)
- **Warm Ink Neutrals:**
  - `color.ink.900`: `#241C14` (Primary Espresso Ink — ~14.5:1 on `#FFFDF6`)
  - `color.ink.700`: `#4A3D2F` (Strong Warm Umber)
  - `color.ink.500`: `#6B5D4D` (Secondary Muted Ink — ~5.9:1 on `#FFFDF6`)
  - `color.ink.300`: `#9B8C79` (Subtle Caption / Placeholder)
- **Pastel ToQGer Rainbow Line Accents (Muted & Cream-Harmonized):**
  - `red`: soft `#F9D6D0`, mid `#E69288`, deep `#A64B42` *(ToQ 1 · Steam)*
  - `blue`: soft `#D6EAFA`, mid `#8ABAE3`, deep `#3A6992` *(ToQ 2 · Shinkansen)*
  - `yellow`: soft `#FCECB9`, mid `#E7C466`, deep `#8C691C` *(ToQ 3 · Commuter)*
  - `green`: soft `#D6EFE0`, mid `#85C4A1`, deep `#357253` *(ToQ 4 · Bullet)*
  - `pink`: soft `#FADCE7`, mid `#E499B5`, deep `#9A4967` *(ToQ 5 · Local)*
  - `orange`: soft `#FDE0C8`, mid `#E8A674`, deep `#9A5829` *(ToQ 6 · Build)*
  - `gold`: soft `#FBF0C9`, mid `#DFBE63`, deep `#7E621A` *(Hyper Ressha)*
  - `diesel`: soft `#E7E0D3`, mid `#ABA08C`, deep `#5D5241` *(Diesel / Support)*
- **Typography Scale:**
  - `font.display`: `'Plus Jakarta Sans', 'IBM Plex Sans', -apple-system, sans-serif` (friendly rounded geometric display headings for names, section stations, and modal titles)
  - `font.sans`: `'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` (crisp Vietnamese diacritic rendering for body/labels)
  - `font.mono`: `'JetBrains Mono', ui-monospace, SFMono-Regular, monospace` (subtle station badges `LINE 01`, `#38`)
- **Spacing (`4px` grid), Radii & Shadows:**
  - `radius.sm`: `12px`, `radius.md`: `18px`, `radius.lg`: `24px`, `radius.xl`: `28px`, `radius.pill`: `9999px`
  - `shadow.card`: `0 20px 56px rgba(92, 70, 36, 0.13)`
  - `shadow.itemHover`: `0 8px 22px rgba(140, 105, 28, 0.14)`
  - `shadow.glass`: `0 2px 10px rgba(92, 70, 36, 0.09)`

#### Layer 2 — Semantic Tokens
- `--color-backdrop-base`: `{primitive.color.cream.400}`
- `--color-surface-card-top`: `{primitive.color.cream.100}`
- `--color-surface-card-mid`: `{primitive.color.cream.50}`
- `--color-surface-card-bottom`: `#FDF4DD`
- `--color-surface-elevated`: `rgba(255, 253, 246, 0.78)`
- `--color-border-default`: `rgba(217, 197, 150, 0.84)`
- `--color-border-hover`: `rgba(223, 190, 99, 0.95)`
- `--color-ink-primary`: `{primitive.color.ink.900}`
- `--color-ink-secondary`: `{primitive.color.ink.500}`
- `--color-focus-ring`: `{primitive.color.ressha.blue.deep}`
- `--color-accent-butter`: `{primitive.color.cream.300}`
- `--color-accent-sky`: `{primitive.color.ressha.blue.soft}`
- `--color-accent-coral`: `{primitive.color.ressha.red.soft}`
- `--color-accent-mint`: `{primitive.color.ressha.green.soft}`
- `--color-accent-sakura`: `{primitive.color.ressha.pink.soft}`
- `--color-accent-apricot`: `{primitive.color.ressha.orange.soft}`
- `--gradient-rainbow-line`: `linear-gradient(90deg, #F4B8B1 0%, #FAD1AE 20%, #FCE6A6 40%, #BBE3CC 60%, #BADBF6 80%, #F5C2D5 100%)`

#### Layer 3 — Component Tokens
- `--shell-bg`: `linear-gradient(180deg, var(--color-surface-card-top) 0%, var(--color-surface-card-mid) 52%, var(--color-surface-card-bottom) 100%)`
- `--shell-border`: `rgba(217, 197, 150, 0.76)`
- `--item-bg`: `rgba(255, 253, 246, 0.74)`
- `--item-border`: `var(--color-border-default)`
- `--item-hover-bg`: `linear-gradient(90deg, rgba(252, 236, 185, 0.52) 0%, rgba(255, 253, 246, 0.82) 55%, rgba(250, 220, 231, 0.34) 100%)`
- `--item-hover-border`: `var(--color-border-hover)`
- `--glass-btn-bg`: `rgba(255, 253, 246, 0.80)`
- `--glass-btn-border`: `rgba(255, 255, 255, 0.90)`
- `--crest-btn-bg`: `rgba(252, 236, 185, 0.84)`
- `--avatar-halo`: `0 0 0 3px rgba(255, 248, 226, 0.96), 0 0 0 6px rgba(244, 225, 171, 0.42), 0 8px 22px rgba(140, 105, 28, 0.16)`
- `--station-pill-bg`: `rgba(255, 253, 246, 0.86)`
- `--station-pill-border`: `rgba(217, 197, 150, 0.85)`

*(Note: Keep legacy semantic alias variables `--ink-primary`, `--ink-secondary`, `--card-surface`, `--item-bg`, `--item-border`, `--item-hover-bg`, `--item-hover-border`, `--glass-btn-bg`, `--glass-btn-border`, `--avatar-halo` pointing to the new tokens so any Tailwind arbitrary values resolve cleanly without broken styles.)*

---

### 5.2 Bespoke Pastel Vector Illustration Suite (`public/assets/toqger/`)

All illustrations share one cohesive **Canva / Freepik flat-pastel vector art direction**:
- Soft rounded silhouettes, subtle warm-brown vector contours (`#5C4938`) or clean layered flat-pastel planes, zero harsh black outlines, zero 3D render gloss, zero text inside illustrations (except clean minimal typography on the OG social card).
- Every decorative overlay asset is post-processed for clean transparency (alpha channel verified visually) and converted to optimized `.webp` (or `.png` for favicons/OG).

| Asset Path | Role & Placement | Target Dimensions | Visual Description |
|---|---|---|---|
| `public/assets/toqger/flank-steam-express.webp` | Left desktop outer margin (`>= 960px`, fixed bottom-left) | `640×820` transparent | Pastel **Red Steam Locomotive + Golden Hyper Ressha** gliding gently upward along a curving cream-gold & pastel Rainbow Line track through soft buttercream clouds and warm vanilla steam puffs. |
| `public/assets/toqger/flank-shinkansen-convoy.webp` | Right desktop outer margin (`>= 960px`, fixed top-right) | `640×820` transparent | Pastel **Blue & Green Shinkansen Bullet Trains + Support Ressha cars** curving gracefully across a pastel sky viaduct with soft clouds, tiny station lantern, and faint rainbow trail. |
| `public/assets/toqger/header-rainbow-arch.webp` | Soft translucent backdrop behind profile avatar (`ProfileHeader` all 5 styles + `banner` fallback) | `900×360` transparent | Airy pastel Rainbow Line station arch, curving sky railway, gentle clouds, and warm sunlit sparkles framing the avatar halo without competing with avatar readability. |
| `public/assets/toqger/footer-mini-train.webp` | Centered miniature train divider above footer Share CTA (`ProfileFooter`) | `520×120` transparent | Cute flat-pastel 3-car miniature express (tiny coral steam engine + butter passenger car + sky observation car) puffing soft cream clouds along a delicate pastel rail. |
| `public/assets/toqger/about-rainbow-terminal.webp` | Hero framed artwork inside `StationPassModal` | `840×480` rounded | Storybook Canva-vector scene of **"Rainbow Line Grand Terminal"**: cream-and-gold arched station canopy, pastel steam & bullet trains docked at sunlit platforms, floating clouds and Imagination stars. |
| `public/assets/toqger/crest-express.png` | Top-left floating button, Footer CTA emblem, Divider icon, Studio header badge | `128×128` transparent | Cute, ultra-clean front-view **Pastel Cream-Gold Express Locomotive Crest** inside a soft rounded medallion with a tiny pastel rainbow ribbon bar underneath. Crisp down to `16px`. |
| `public/favicon-32x32.png` & `public/favicon-64x64.png` & `public/apple-touch-icon.png` (`180×180`) | Browser tab favicon & iOS/Android home screen icon (replaces old fox `public/favicon.svg`) | `32×32`, `64×64`, `180×180` | Derived directly from the pastel Express Crest on a soft buttercream rounded-square tile (`#FFF8E2` with warm brass rim `#D9C596`), razor-sharp at small tab sizes. |
| `public/assets/toqger/og-thumbnail.png` | Open Graph (`og:image`) & Twitter Card (`twitter:image`) preview thumbnail | `1200×630` | Clean cream-yellow **Rainbow Line Express Boarding Pass** social preview showing the pastel ToQGer Express train, rainbow rail accent, and minimal title *"Minh Đạt · @mdat.ths04 — Rainbow Line Express"*. |

#### Selectable 10-Train Super Sentai Ressha Catalog (`public/assets/toqger/ressha/*.webp`, `256×256` each)

Used automatically for links **without custom photo thumbnails** and selectable per-item inside Studio's visual **Ressha Picker**:

| `resshaId` | Display Name | Line Code | Category | Pastel Accent | Default Role / Inspiration |
|---|---|---|---|---|---|
| `red-steam` | Red Ressha (Steam) | `01` | `steam` | Coral `#F9D6D0` | ToQ 1gou classic steam locomotive — default fallback for generic/new links |
| `blue-shinkansen` | Blue Ressha (Shinkansen) | `02` | `electric` | Sky `#D6EAFA` | ToQ 2gou streamlined high-speed electric bullet train |
| `yellow-commuter` | Yellow Ressha (Commuter) | `03` | `electric` | Butter `#FCECB9` | ToQ 3gou cozy yellow city commuter train |
| `green-express` | Green Ressha (Bullet) | `04` | `electric` | Mint `#D6EFE0` | ToQ 4gou sleek mint-green rapid bullet train |
| `pink-local` | Pink Ressha (Local) | `05` | `electric` | Sakura `#FADCE7` | ToQ 5gou soft pink scenic local railcar |
| `build-orange` | Build Ressha (Crane) | `06` | `support` | Apricot `#FDE0C8` | ToQ 6gou construction crane & builder support train |
| `hyper-gold` | Hyper Ressha (Grand Steam) | `★` | `steam` | Gold `#FBF0C9` | Golden grand steam flagship — seeded default for **My best Achievement** |
| `diesel-utility` | Diesel Ressha (Workshop) | `D` | `support` | Warm Sand `#E7E0D3` | Heavy vintage diesel utility locomotive — seeded default for **GitHub** |
| `fire-rescue` | Fire Ressha (Ladder) | `F` | `support` | Peach-Coral `#FCE0D4` | Super Sentai rescue ladder fire support train |
| `shield-police` | Shield & Police Ressha | `P` | `support` | Soft Periwinkle `#DDE7FA` | Patrol & protective shield support train |

---

### 5.3 Content, Copy & Section Redesign

- **Preserved Personal Identity:**
  - `displayName`: `"Minh Đạt"`
  - `handle`: `"mdat.ths04"`
  - `bio`: `"bạc 'hà' xỉu"`
  - `avatarUrl`: `"./assets/media/avatar.gif"`
  - All 5 top social icons, all 3 follower accounts + live sync config, all 16 real URLs, and all 13 local social/music photo thumbnails remain intact!
- **Page Metadata (`index.html` & `profile.config.json`):**
  - `pageTitle`: `"Minh Đạt (@mdat.ths04) · Rainbow Line Express"`
  - `theme-color`: `#EBDCB8`
  - Open Graph & Twitter tags (`og:title`, `og:description`, `og:url: <SITE_URL>`, `og:image: <SITE_URL>assets/toqger/og-thumbnail.png`, `twitter:card: summary_large_image`, `twitter:image: <SITE_URL>assets/toqger/og-thumbnail.png`) populated cleanly at build time from `SITE_URL` (default `https://ths04mdat.github.io/AlolanNinetales/`, auto-updating on repo rename in GitHub Actions).
- **3 Railway Line Sections (Preserving Minh Đạt's German Labels with ToQGer Station Framing):**
  1. `section-social`: `lineCode: "01"`, `lineColor: "red"`, `title: "Soziale Medien"` (rendered with a soft pastel station pill `LINE 01` + `Soziale Medien`)
  2. `section-musik`: `lineCode: "02"`, `lineColor: "yellow"`, `title: "Musik Express"` (rendered with `LINE 02` + `Musik Express`)
  3. `section-arbeitszimmer`: `lineCode: "03"`, `lineColor: "gold"`, `title: "Arbeitszimmer Depot"` (rendered with `LINE 03` + `Arbeitszimmer Depot`)
     - `item-github`: no `thumbnailUrl`, `icon: "github"`, **`resshaId: "diesel-utility"`**
     - `item-achievement`: no `thumbnailUrl`, `icon: "award"`, **`resshaId: "hyper-gold"`**
- **Ambient Atmosphere (`ResshaAtmosphere` replacing `AlolanAtmosphere`):**
  - Gentle drifting **warm cream steam wisps & subtle pastel Rainbow Line starlight motes** floating softly upward/diagonally (`subtle`: 12 motes, `gentle`: 20 motes, `off`: 0).
  - Toggleable by visitors via Footer (`Steam & Stars`) and `StationPassModal` (`Imagination Steam`), and configurable by the owner in Studio (`Default atmosphere effect` + intensity).
  - Completely disabled under `prefers-reduced-motion: reduce`.
- **Top-Left Modal (`StationPassModal` replacing `AlolanAboutModal`):**
  - Header title: `"Rainbow Line · Express #38"`
  - Displays the framed `about-rainbow-terminal.webp` illustration, pill badge `"Super Sentai #38 · ToQGer"`, edition title `"Buttercream Rainbow Line"`, short bio summary for Minh Đạt (`@mdat.ths04`), toggle switch for **Imagination Steam**, and the discreet bottom-right padlock trigger opening the PBKDF2-SHA256 **Station Studio** unlock form.
- **Profile Footer (`ProfileFooter`):**
  - `footer-mini-train.webp` flanked by thin cream-gold hairline rails.
  - Primary button: `"Share Minh Đạt's Page"` with `crest-express.png`.
  - Utility bar: `QR Code • Steam • Station Pass` (or `About`).
  - Subtle whisper line: `"Rainbow Line #38 · Ressha Express"`.
- **Main Card Subtle Signature:**
  - Delicate `3px` pastel Rainbow Line top accent strip (`--gradient-rainbow-line`) along the top edge of the `580px` profile shell (`tq-card-shell`), immediately signaling ToQGer while preserving 100% clean breathing room for the profile content.

---

### 5.4 Thumbnail Priority & Studio Ressha Picker Specification

#### Thumbnail Resolution Logic (`resolveItemVisual`)
Given a `LinkItem`:
1. If `item.thumbnailUrl` (trimmed) is non-empty → render `item.thumbnailUrl` (with `fallbackThumbnailUrl` as image fallback). **Custom photos ALWAYS win** (Direction 1).
2. Else if `item.resshaId` is a valid `ResshaId` (one of the 10 trains) → render that Ressha's `./assets/toqger/ressha/<id>.webp` illustration inside the card's thumbnail slot (`48×48` rounded medallion on `classic`, soft framed showcase on `featured`/`grid`/`carousel`/`showcase`, and preview thumbnail on `ShareModal`).
3. Else if `item.resshaId === 'none'` → render monochrome `PlatformIcon` (when `item.icon` exists) or subtle pastel monogram fallback (no train illustration).
4. Else (`thumbnailUrl` empty AND `resshaId` omitted):
   - Auto-resolve a deterministic default Ressha illustration based on `item.contentType` / `item.icon` (e.g., `github`/`link` → `diesel-utility`, `award`/`file` → `hyper-gold`, `media`/`music` → `yellow-commuter`, `social` → `red-steam`, `commerce` → `build-orange`, `contact` → `pink-local`, `event` → `blue-shinkansen`, default → `red-steam`) so **every thumbnail-less link looks soft and illustrated out of the box**!
   - *(Note: `text` and `divider` blocks do not use thumbnails; they stay clean cream-pastel blocks/rail dividers.)*

#### Studio Ressha Picker (`src/components/studio/ResshaPicker.tsx`)
- Embedded in `StudioItemEditor` inside the Thumbnail & Appearance area (and available for `classic`, `featured`, `grid`, `carousel`, `single`, `profile`, `cards` items).
- Visual grid of all 10 Ressha trains grouped or filterable by **All / Steam / Electric / Support**, showing each train's miniature illustration, short name, and line code badge, plus two special tiles: **Auto (Default)** and **None (Icon only)**.
- Clicking a Ressha sets `item.resshaId = id`.
- If `item.thumbnailUrl` is currently populated, displays a helpful non-blocking banner: *"Custom photo thumbnail is active. Clear the Thumbnail URL field above to display your selected Ressha."* (with a 1-click **"Use Ressha instead"** button that clears `thumbnailUrl`!).
- Also inside `StudioDrawer` collection headers, add optional `Line Code` (`01`, `02`, `03`...) and `Line Color` (`red`, `blue`, `yellow`, `green`, `pink`, `orange`, `gold`, `diesel`) controls so the owner can style new stations effortlessly!

---

## 6. Architecture & Schema Decisions (Owner Decisions vs. Builder Calls)

### Decided by the Owner
- **Concept:** Super Sentai ToQGer — steam locomotives, electric/Shinkansen trains, commuter trains, and support/utility trains.
- **Visual Style & Palette:** Pastel cream-yellow (`pastel kem-vàng`) primary palette, soft rounded elements, Canva/Freepik-style pastel vector illustrations, zero hand-coded decorative SVGs.
- **Asset Production (Approach A):** AI-generated, palette-matched bespoke pastel vector illustrations stored locally.
- **Thumbnail Rule (Direction 1 + Hybrid Picker):** Keep existing personal photo thumbnails; assign train illustrations to links without thumbnails; provide a Studio picker to select which Sentai train type attaches to a link.
- **Canonical Share URL:** Default to the current repository GitHub Pages URL (`https://ths04mdat.github.io/AlolanNinetales/`) with automatic repo-rename awareness (`SITE_URL` build injection + GitHub Actions auto-derivation) since the repo will be renamed later.
- **Engineering Workflow:** `/design-system` 3-layer tokens + Superpowers spec → plan → TDD implementation → verification.

### Architect / Builder Calls (Documented for Owner Check)
1. **Theme Config Backward Compatibility:** Add `atmosphereEnabled?: boolean` and `atmosphereIntensity?: 'subtle' | 'gentle' | 'off'` to `ThemeSettings`, while continuing to accept legacy `snowEnabled` / `snowIntensity` inside `validateProfileConfig` (treating either `atmosphereEnabled` or `snowEnabled` as valid so previously exported `profile.config.json` files can still be imported without error, while writing clean `atmosphereEnabled` / `atmosphereIntensity` in the new seed config).
2. **Studio Storage Keys:** Rename session/draft storage keys to `toqger_studio_unlocked_v1` and `toqger_studio_draft_v1` so stale Alolan drafts in a browser don't overwrite the new ToQGer deployed config on first visit.
3. **Typography Enhancement:** Add `Plus Jakarta Sans` (for friendly rounded display headings) and `JetBrains Mono` (for `LINE 01` station tags) alongside `IBM Plex Sans` via Google Fonts — all supporting full Vietnamese diacritics cleanly.
4. **German Section Naming Preserved:** Keep Minh Đạt's charming German section vocabulary (`Soziale Medien`, `Musik Express`, `Arbeitszimmer Depot`) upgraded with ToQGer `LINE 01 / 02 / 03` badges rather than erasing his personal touch.
5. **Social Brand Icons Stay Clean Vector Glyphs:** Platform icons (`Instagram`, `Facebook`, `TikTok`, `YouTube`, `Threads`, `GitHub`, etc.) in `BrandIcons.tsx` remain crisp monochrome icons (industry-standard logos, not decorative art); only decorative/theme illustrations are converted to raster WebP/PNG art.
6. **Build & Repo Stability (Repo-Rename Resilient):** Keep all `package.json` scripts (`dev`, `build`, `test:run`, `typecheck`, `studio:hash-password`, `sync:profiles`) intact, keep `BASE_PATH=./`, and add only the additive `SITE_URL` env line in `.github/workflows/deploy.yml` so renaming the repo later updates OG previews automatically without breaking CI or asset paths.

---

## 7. What's Left to the Builder

- Exact image generation prompts, seed iterations, alpha-matting/background removal script, and WebP compression tuning to guarantee crisp, artifact-free pastel illustrations with seamless transparency.
- Exact CSS token naming refinement in `src/styles/design-tokens.json` so `generate-tokens.cjs` outputs clean CSS variables and `validate-tokens.cjs` reports minimal/zero hardcoded theme hex leaks in refactored components.
- Component file decomposition, exact Tailwind utility classes, responsive breakpoints for flanking trains (`>= 960px` / `>= 1280px`), and animation keyframes for gentle rising steam puffs & pastel starlight motes.
- Comprehensive Vitest + Testing Library test updates covering all refactored components, `resolveItemVisual`, `ResshaPicker`, config validation of `resshaId` / `lineCode` / `lineColor` / legacy `snowEnabled`, and visual verification of the live rendered desktop + mobile app.
