# HowDidWeGetHere v3 (`ths04.id.vn`) — Full Architecture & Design Specification

**Date:** 2026-12-26  
**Project:** `HowDidWeGetHere` (Clean-slate v3 rebuild; v2 ToQGer archived on `archive/toqger-v2`)  
**Owner:** Minh Đạt (`@mdat.ths04`)  
**Target Domain:** `https://ths04.id.vn` (apex bio-link hub; independent projects on `*.ths04.id.vn` such as `chronicles.ths04.id.vn`)  
**Aesthetic Formula:** *Nocturne Chalk* (`Hand-Rubbed Pastel Chalk on Living Textured Slate`) + **`Minecraft`** (*Torchlight Voxel*, 8/10 immersion, 100% original non-commercial fan-inspired chalk artwork)  
**Primary Language:** English (`en`) Day 1, i18n-ready architecture for Vietnamese (`vi`) and German (`de`)  
**Status:** Ready for Owner Approval (Builder-Check Passed)

---

## 1. Intent & Why

`HowDidWeGetHere` is Minh Đạt's flagship personal Bio-Link Hub at `https://ths04.id.vn` — named after Minecraft's iconic secret Advancement (*"Have every effect applied at the same time"*), symbolizing the single convergence point for all facets of the owner's digital life: social channels, curated music, personal projects, achievements, and recruiter-ready professional contact.

### Why a Clean-Slate v3 Rebuild?
The v2 `ToQGer` codebase (`AlolanNinetales` → `ToQGer`) proved self-owned bio-link viability but accumulated fatal structural debt documented in the 2026-12-26 Scientific Audit:
- **Visual/material mismatch:** Flat light-cream raster assets (`~825 KB`), `424` hardcoded hex/rgba strings bypassing design tokens, `7` glassmorphism blur layers, and `ToQGer` motif overlap with `DynamicIsland`.
- **Architecture & performance debt:** `5,915` LOC of Admin Studio synchronously bundled into the public visitor chunk (`562.86 kB` single JS chunk), manual download-and-`git-commit` publishing, broken `sync-profiles.ts` timestamp loop triggering 4 empty GitHub Actions deploys/day, and `<button>` + `window.open()` breaking browser link semantics and mobile deep-linking.
- **Security & privacy exposure:** Publicly committed PBKDF2-SHA256 `studioAuth` hash (`100k` rounds), unsandboxed `<iframe>` embeds, raw external `iigvietnam.com` achievement PDF exposing PII, and third-party `unavatar.io` visitor IP leaks.

v3 replaces the entire foundation cleanly on **Cloudflare Full-Edge** so `ths04.id.vn` feels **unmistakably handcrafted, ultra-fast in Vietnam, deeply personal yet recruiter-ready, and maintainable for years**.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Unmistakable 1-of-1 Identity (`Minecraft` 8/10 × *Nocturne Chalk*):** Re-imagine Minecraft through **hand-rubbed powdery pastel chalk** on a **living, textured dark slate chalkboard** (not dead `#000` matte black, and never raw ripped game pixels).
2. **Dual-Audience Clarity (`/` vs `/work` on One Unified Engine):**
   - `/` (**Overworld — Personal Bio-Link Hub**): Expressive Minecraft 8/10 chalkboard hub with Hero Diorama, 9-slot Chalk Hotbar, Status Effects, curated music/Jukebox, projects, Explorer Advancement toasts, and full Linktree Pro blocks.
   - `/work` (**Crafting Bench — Recruiter & Professional View**): Runs on the **same unified bio-link section/item engine** (filtered by `audience: 'both' | 'work'` + dedicated Recruiter header/bio override editable in `/studio`), preserving a **subtle Minecraft ~3/10 craft** (clean chalk-voxel stepped cards, restrained chalk motif icons, architectural slate palette) while keeping the layout serene, professional, and free of pop-up game toasts for direct recruiter arrivals. Spotlights professional bio, `contact@ths04.id.vn`, flagship `4_Projects` (`chronicles.ths04.id.vn`, `DynamicIsland`, `CoralWave`, `TapAI`), View-Only credentials/achievements, GitHub live summary, and 1-click vCard.
3. **Full Linktree Pro Feature Parity + Personalization Upgrades:**
   - All **5 Header Styles** (`classic`, `hero`, `banner`, `cutout`, `shape` with 6 chalk-voxel frames).
   - All **4 Collection Layouts** (`list`, `grid`, `carousel`, `showcase`) + drag-and-drop ordering.
   - All **7 Item Display Modes** (`classic`, `featured`, `cards`, `grid`, `carousel`, `profile`, `single`).
   - All **9 Content Block Types** (`social`, `link`, `media` with sandboxed smart embeds, `file` with Public Download OR View-Only Vault mode, `commerce`, `contact` `.vcf`, `event` with live 1s countdown + `.ics`, `text`, `divider`).
   - **Pro Power Features:** Link Scheduling (`publishAt` / `expireAt`), Link Highlighting (`torch-pulse`, `enchant-shimmer`, `redstone-alert`), Branded Shortlinks (`ths04.id.vn/ig`, `/gh`, `/cv`, ...), Privacy-First Click Analytics (7d/30d/90d), Custom SEO/OG metadata, and optional Live Widgets (Spotify Now/Recently Played, GitHub Pinned Repos).
4. **Live Split-Screen Visual Studio (`/studio`):**
   - Strictly code-split (`0 KB` shipped to public visitors).
   - Real server-side authentication (no client-side public password hash).
   - Left panel: full Linktree Pro editor; Right panel: **interactive live preview** (Mobile `390px` / Desktop toggle, `/` vs `/work` toggle, **Draft vs Published** comparison) + **1-click Publish** + **Revision Rollback** stored in Cloudflare D1.
5. **Server-Side Automatic Profile Avatar Sync (Zero Follower Counter):**
   - Drop total follower counter (`283 followers` removed permanently).
   - Automatically detect and import updated profile/link avatars via Cloudflare Cron Worker (6h cadence + manual "Sync Now" in Studio), validating and storing avatars in their native safe raster format (`webp`/`jpeg`/`png`/`gif`, preserving animated `avatar.gif`) directly in **Cloudflare R2** (`ths04.id.vn/media/avatars/...`) — zero `unavatar.io` runtime leaks, zero Free-Tier WASM CPU overflows, and zero Git commit noise.
6. **View-Only Document Vault (Studio-Baked Redaction & Zero Cloud PII):**
   - Replace raw external `iigvietnam.com` PDF URL with a private R2-backed **View-Only Vault**. Inside `/studio`'s browser, PDF pages are rasterized via lazy-loaded `pdfjs-dist`, permanently burned with owner-drawn PII redaction boxes + subtle `Viewed on ths04.id.vn` watermark into flattened WebP page images, and uploaded to R2 — **the raw unredacted source PDF is immediately discarded and never stored in the cloud**. Public visitors only ever receive flattened, redacted WebP pages rendered onto an in-modal `<canvas>` (`Content-Disposition: inline`, `X-Robots-Tag: noindex`, zero download/print UI, raw URL never exposed, `0 KB` of `pdfjs-dist` shipped to public routes).
7. **Domain Ecosystem Harmony:**
   - `ths04.id.vn` (apex) serves this Bio-Link Hub on Cloudflare Workers/Pages.
   - `*.ths04.id.vn` (e.g., `chronicles.ths04.id.vn` hosted on Vercel, future `island.ths04.id.vn`) coexists cleanly via independent DNS records.
   - `contact@ths04.id.vn` is referenced in contact cards/vCard/footer while the mail server/routing itself is built in a separate dedicated project.
8. **Pure English Day 1 + Tasteful In-Page i18n Switcher (`EN` → `VI`, `DE`):**
   - Crisp, natural international English copy everywhere on launch; all UI strings and schema fields prepared for Vietnamese (`vi`) and German (`de`) without DB migration.
   - When additional languages are enabled in Studio, visitors switch cleanly via an **aesthetic, unobtrusive in-page Locale Switcher** (`EN | VI | DE` persisted in cookie/`localStorage`), keeping canonical URLs clean (`ths04.id.vn` and `ths04.id.vn/work`) without URL fragmentation.

### Non-Goals
- Building or configuring the mail server/webmail for `contact@ths04.id.vn` (handled in a separate project; this repo only references `mailto:contact@ths04.id.vn` and reserves DNS documentation).
- Hosting independent project apps (like `CatalystChronicles`) inside this repository or Worker.
- Displaying public follower/subscriber counts or scraping private/paywalled social metrics.
- Multi-tenant SaaS signup (this is strictly a single-owner personal platform for Minh Đạt).
- Commercial monetization, advertisements, or selling Minecraft-branded merchandise.

### Anti-Goals (What Would Make v3 a Failure)
- Looking like a generic Linktree clone with a dark background slapped on.
- Ripping raw Minecraft textures, official logos, or Mojang box art (both aesthetically cheap and legally risky).
- Dead-flat `#000000` digital surfaces, glassmorphism (`backdrop-filter: blur`), or blinding neon glow.
- Slow initial load on Vietnamese 4G (`> 95 kB` gzip / `> 80 kB` Brotli JS on public page) or shipping `/studio` / `pdfjs-dist` / chart code to public visitors.
- Hardcoding theme colors in components (zero tolerance — 100% CSS design tokens).
- Breaking native browser link behavior (`<button>` + `window.open()` for external URLs).

---

## 3. Constraints & Legal Compliance

### 3.1. Minecraft Usage Guidelines Compliance (8/10 Without IP Risk)
Per Mojang Studios / Microsoft *Minecraft Usage Guidelines*:
- **100% Original Artwork:** Every Minecraft-inspired motif (floating diorama island, lanterns, torches, crafting table, diamond/emerald ores, nether portal arch, jukebox, potion bottle, compass, wolf silhouette, heart, book) MUST be **originally drawn in powdery pastel chalk style** (inspired by the spirit of `rcm/` sketchbook & chalk references, never copying or tracing Mojang textures/box art or third-party artist illustrations verbatim).
- **Non-Commercial Rule:** No ads, no paywalls, and no selling Minecraft-IP goods on this site. (The Linktree Pro `commerce` block type remains available for the owner's own non-Minecraft personal/digital products or tips.)
- **Domain & Naming:** `ths04.id.vn` and `HowDidWeGetHere` do not include "Minecraft" in the domain or impersonate Mojang.
- **Required Footer Whisper:** Include a clean, subtle disclaimer in the footer:
  > `Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.`

### 3.2. Technical & Performance Constraints
- **Public Initial JS Budget *(Engineering Call — Builder Check)*:** Keeping unified **React 19** (`~67.3 kB` gzipped / `57.9 kB` Brotli bare runtime) for 1:1 WYSIWYG parity between public routes and `/studio`, target **`<= 95 kB` gzipped total (`<= 30 kB` gzipped app code excluding React core; `<= 80 kB` Brotli on Cloudflare Edge)** for `/` and `/work`. `/studio`, `qrcode`, `pdfjs-dist`, and analytics charts are strictly lazy-loaded (`0 KB` on public initial load).
- **Accessibility (WCAG 2.1 AA minimum, AAA target for body text):**
  - Body text contrast `>= 7.0:1`, metadata `>= 4.5:1`, non-text UI/borders `>= 3.0:1`.
  - All interactive controls `>= 44×44px` touch target (including icon buttons, Hotbar slots, 3-dot Share, modal Close, carousel arrows).
  - External links MUST use semantic `<a href="..." target="_blank" rel="noopener noreferrer me">`.
  - Full `prefers-reduced-motion: reduce` support disabling ambient chalk dust drift, portal crossfade, and micro-bounces.
- **Security Headers (via Cloudflare Worker response middleware):**
  - Strict `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, HSTS, and explicit `sandbox` allowlist on all media embeds.
- **Domain & Cost Envelope:**
  - Register `ths04.id.vn` on/after **2027-01-01** (eligible for 3 years free under Circular `149/2026/TT-BTC` for VN citizens aged 18–23; ~`70,000–80,000 VND/yr` from Year 4).
  - Cloudflare Free Tier covers launch (`0 VND/mo`: Workers 100k req/day, D1 5 GB, R2 10 GB, Cron Triggers, Cloudflare Access up to 50 users); optional seamless upgrade to Workers Paid (`$5/mo`) if traffic or advanced cron workloads grow.

---

## 4. Architecture Approaches Considered & Selected

Three modern full-stack approaches were evaluated during brainstorming:

1. **Approach 1 — Cloudflare Full-Edge Stack *(Selected by Owner)*:**
   - **Frontend:** React 19 + TypeScript 5 (`strict`) + Vite 6 + Tailwind CSS v4, built into a single unified component system with route-level code splitting (`/` and `/work` ultra-lean public shell; `/studio` lazy-loaded Split-Screen Studio).
   - **Edge Backend:** Cloudflare Workers (`@cloudflare/vite-plugin` / Wrangler) + **Hono** lightweight typed router serving:
     - Edge HTML injection (injecting live SEO `<title>`, `<meta>`, `og:image`, and initial hydrated JSON state directly into HTML at the edge so crawlers and social cards see real metadata with zero loading flash!).
     - REST JSON API (`/api/public/*`, `/api/studio/*`, `/api/analytics/event`, `/api/vault/:id`, `/api/live/*`).
     - Dynamic Shortlink Resolver (`/:slug` → `302` redirect + async non-blocking analytics write via `ctx.waitUntil`).
     - Static/R2-Backed OG Image Serving (`/og.png` and `/og/work.png` — **Engineering Call:** `1200×630` PNG social cards are **rendered in `/studio`'s browser Canvas on Publish** and uploaded to R2, backed by build-time seed PNGs, so edge `/og.png` and `/og/work.png` serve in **`0ms` CPU** via Edge Cache without ever hitting Cloudflare Free Tier's `10ms` CPU cap!).
     - Scheduled Cron Handler (`0 */6 * * *`) for server-side avatar refresh into R2 (validating and storing native safe raster formats without CPU-heavy WASM transcoding, staying comfortably under Free Tier's `10ms` CPU budget).
   - **Storage:** **Cloudflare D1** (SQLite relational store for published config, draft config, revision snapshots, shortlinks, click analytics, avatar sync state, and vault metadata) + **Cloudflare R2** (object storage for synced avatars, user-uploaded thumbnails, published OG PNGs, and flattened View-Only Vault page images) + **Cloudflare KV** (optional short-TTL cache for Spotify/GitHub live widgets).
   - **Authentication:** **Cloudflare Access (Zero Trust)** protecting `/studio` and `/api/studio/*` (verified via Cloudflare Access JWT `Cf-Access-Jwt-Assertion` inside Hono middleware, using GitHub or Email OTP sign-in — zero password hashes ever stored in DB or repo!). Local dev uses a clean dev-only bypass gated by `ENVIRONMENT === 'development'`.
   - *Tradeoffs accepted:* Cloudflare-native bindings (`D1`, `R2`, `KV`, `Cron`) require `wrangler` local dev setup (seamless with Miniflare / `@cloudflare/vite-plugin`), and OG PNGs update on Studio Publish rather than arbitrary dynamic query params, in exchange for **Vietnam PoP edge latency, strict `$0/mo` Free Tier stability (`0` Error 1102 risk), zero DB sleep/pause, unlimited static bandwidth, and all-in-one DNS + Edge + Storage management**.
2. **Approach 2 — Next.js App Router + Vercel + Neon Postgres *(Rejected)*:** Strong SSR and familiar from `CatalystChronicles`, but splits DNS/Email/Storage across vendors, incurs Vercel Hobby non-commercial limits and Singapore PoP latency, and higher Pro cost (`$20/mo`).
3. **Approach 3 — Astro 5 Public + Separate React Studio *(Rejected)*:** Duplicates card/header rendering templates across `.astro` and `.tsx`, hurting 1:1 Live Split-Screen WYSIWYG parity.

---

## 5. Domain, DNS & Multi-Project Routing Architecture

Cloudflare serves as the authoritative DNS zone for `ths04.id.vn`, guaranteeing zero conflict between the Bio-Link Hub, Vercel-hosted subprojects, and the future standalone email project:

| Hostname / Route | DNS Record / Mechanism | Proxy Mode | Target / Owner |
| :--- | :--- | :---: | :--- |
| `ths04.id.vn` (`@`) | Cloudflare Workers Custom Domain | Proxied (Orange) | **HowDidWeGetHere v3** (this project) |
| `www.ths04.id.vn` | Redirect Rule (`301` → `https://ths04.id.vn`) | Proxied (Orange) | Canonical apex redirect |
| `chronicles.ths04.id.vn` | `CNAME` → `cname.vercel-dns.com` | **DNS Only (Grey)** | **CatalystChronicles** (Vercel handles SSL cleanly) |
| `island.ths04.id.vn` *(future)* | `CNAME` → target host | DNS Only / Proxied | **DynamicIsland** web preview |
| `*.ths04.id.vn` *(future)* | Per-project explicit `CNAME` | Per host | Independent project repos |
| `contact@ths04.id.vn` | `MX`, `TXT (SPF/DKIM/DMARC)` | DNS Only | Separate dedicated email project (no conflict with Worker HTTP routes) |

### Internal Route Table on `ths04.id.vn`

| Path | Access | Purpose |
| :--- | :---: | :--- |
| `/` | Public | **Overworld** — Full Minecraft 8/10 × Nocturne Chalk personal Bio-Link Hub |
| `/work` | Public | **Crafting Bench** — Refined, recruiter-focused professional profile, flagship projects, View-Only credentials, `contact@ths04.id.vn` |
| `/studio` | Owner (CF Access) | **Live Split-Screen Studio** — Lazy-loaded Pro CMS + interactive preview + Analytics + Shortlinks + Vault Manager |
| `/api/public/bootstrap` | Public (Edge cached) | Hydrated published payload + active live widgets |
| `/api/analytics/hit` | Public (`sendBeacon`) | Cookie-free click/view telemetry |
| `/api/vault/:docId/page/:pageNum` | Public (Token-gated, `noindex`) | Serves rasterized/watermarked page stream (`Content-Disposition: inline`) for View-Only Vault |
| `/media/*` | Public (R2 Edge cached) | Immutable public assets (synced avatars, card thumbnails, custom chalk media) |
| `/api/studio/*` | Owner (CF Access JWT) | Authenticated CRUD for drafts, publish, rollback, R2 uploads, shortlinks, analytics queries, manual avatar sync |
| `/og.png`, `/og/work.png` | Public (Edge cached) | Dynamic social preview cards (`1200×630`) |
| `/:slug` | Public | **Branded Shortlinks** (`/ig`, `/gh`, `/fb`, `/yt`, `/cv`, `/threads`, etc.) → `302` redirect + async click log. Reserved routes (`work`, `studio`, `api`, `media`, `assets`, `og`, `og.png`, `robots.txt`, `sitemap.xml`, `favicon.ico`, plus future locale slugs `en`, `vi`, `de`) are strictly protected from slug collisions. |

---

## 6. Visual Identity & Craft System — *Nocturne Chalk × Minecraft (8/10)*

### 6.1. Living Textured Chalkboard Surfaces (Flexible Slate, Never Dead Flat `#000`)
Per owner direction, backgrounds must feel like **real hand-used slate chalkboards** with subtle powdery chalk dust and soft tonal depth — **100% opaque matte (zero `backdrop-filter` / glassmorphism)**, adapting subtly across contexts:

| Surface Role | Token | Overworld (`/`) | Crafting Bench (`/work`) | Nether / Portal Accent Surface |
| :--- | :--- | :---: | :---: | :---: |
| Primary Blackboard Canvas | `--chalk-board` | `#12151B` *(deep warm slate)* | `#101318` *(architectural dark slate)* | `#15121F` *(obsidian-plum slate)* |
| Card Surface (Level 1) | `--chalk-card` | `#181C24` | `#161A21` | `#1C1829` |
| Elevated Panel / Modal | `--chalk-card-elev` | `#1F242F` | `#1C212B` | `#241F35` |
| Slot / Inset Tile | `--chalk-tile` | `#242A37` | `#212733` | `#2B2540` |
| Active / Pressed Slot | `--chalk-tile-active` | `#2C3343` | `#282F3E` | `#342D4D` |
| Isometric Hard Drop Shadow | `--chalk-shadow-hard` | `#080A0E` | `#07090C` | `#0A0812` |

- **Living Blackboard Texture Layer:** A lightweight, GPU-cheap tiled inline SVG chalk-dust noise overlay (`opacity: 0.035–0.045`, `pointer-events: none`) plus a very subtle static radial torchlight warmth (`rgba(245, 201, 123, 0.055)`) behind the top diorama — giving the blackboard organic chalk-smudge life without blurring or obscuring text! Small-text reading zones inside cards stay crisp and clean.

### 6.2. Hand-Rubbed Pastel Chalk Palette (WCAG 2.1 AAA Verified)
All primary text and pastel chalk accents achieve `>= 8.3:1` contrast against `#181C24` (exceeding WCAG AA `4.5:1` and AAA `7.0:1`):

| Ink / Chalk Pastel | Token | Hex | Contrast on `#181C24` | Semantic Role |
| :--- | :--- | :---: | :---: | :--- |
| Warm Chalk White | `--chalk-white` | `#F3EFE6` | **14.7 : 1 (AAA)** | Primary titles, card labels, main strokes |
| Chalk Dust | `--chalk-dust` | `#BCB7AE` | **8.4 : 1 (AAA)** | Bio, subtitles, secondary labels |
| Chalk Faint | `--chalk-faint` | `#928E86` | **5.2 : 1 (AA)** | Metadata, timestamps *(upgrade to `--chalk-dust` on `#2C3343`)* |
| Ink on Pastel Fill | `--chalk-on-accent` | `#12151B` | **>= 8.5 : 1 (AAA)** | Text/icon on solid pastel chalk buttons |
| **Torch Amber** | `--mc-torch` | `#F5C97B` | **10.9 : 1 (AAA)** | Primary CTA, active Hotbar frame, lantern glow, highlight |
| **Diamond Chalk** | `--mc-diamond` | `#8BE3E8` | **11.5 : 1 (AAA)** | Music / Jukebox biome, featured embeds, links |
| **Overworld Moss** | `--mc-grass` | `#A3DE94` | **10.8 : 1 (AAA)** | Social / Overworld biome, online status, live sync OK |
| **Emerald Chalk** | `--mc-emerald` | `#82DBA8` | **10.2 : 1 (AAA)** | Achievements, completed projects, Recruiter verified badges |
| **Redstone Pastel** | `--mc-redstone` | `#F29A9A` | **8.0 : 1 (AAA)** | Alerts, validation errors, live stream / urgent highlight |
| **Nether Portal** | `--mc-portal` | `#CFAEF7` | **8.9 : 1 (AAA)** | Dimension switch (`/` ↔ `/work`), Advancement Toast, special modes |

### 6.3. Hand-Rubbed Chalk Stroke Technique (Solving "Too Rough / Amateur Graphics")
Inspired directly by `rcm/how_chalk_handdraw_style_look_like.jpg` & `...4.jpg` (soft powdery chalk) and `rcm/how_minecraft_handdraw_look_like1.jpeg` (charming hand-drawn Minecraft sketchbook):
- **Small Icons (`16–24px`):** Clean vector SVGs (`stroke-width: 1.75`, `stroke-linecap="round"`, `stroke-linejoin="round"`) with **intentional geometric hand-drawn character** (slight organic micro-asymmetry and tiny 1px chalk-lift gaps on decorative frames — zero heavy SVG turbulence filters on small icons so they remain razor-sharp on 1x and Retina displays).
- **Large Illustrations & Borders (Hero Diorama, 12 Chalk-Voxel Item Motifs, Advancement Frame):**
  - Card borders use **dual-layer subtle chalk geometry**: `1.5px solid/dashed` outer pastel-tinted slate line + subtle corner chalk tick-marks (voxel-stepped `3px` chamfered corners) + hard matte stepped shadow (`4px 4px 0 var(--chalk-shadow-hard)`).
  - Large decorative illustrations (Hero Floating Island Diorama + 12 Chalk-Voxel Item Thumbnails) are generated/authored as **high-craft powdery pastel chalk artworks on transparent backgrounds** (exported as crisp WebP `<= 30 KB` each, sized cleanly for dark slate — never white-box edges or `mix-blend-multiply` hacks!).
- **Strict Zero-Leak Rule:** Every component MUST consume CSS custom properties from `src/styles/design-tokens.css` (compiled from W3C DTCG `src/styles/design-tokens.json`). An automated Vitest lint test fails CI if raw hex/rgba color literals or `backdrop-blur` appear in `src/components/`.

### 6.4. Typography (English Day 1, Full Vietnamese & German Diacritic Support)
- **Display / Storefront (`>= 18px`):** `Patrick Hand` (warm chalk-handwriting feel, full Latin + Vietnamese + German umlaut/ß coverage).
- **UI & Body (`12px–16px`):** `Be Vietnam Pro` (`tabular-nums` enabled for analytics, countdowns, Hotbar slot indices; razor-sharp legibility in EN/VI/DE).
- **Coordinates / Badges / Slugs:** `JetBrains Mono` (full EN/VI/DE coverage; used for Hotbar slot numbers `1..9`, Advancement tags `ADVANCEMENT`, Biome coordinates, and `ths04.id.vn/*` shortlinks).

---

## 7. Signature "One-of-a-Kind" Minecraft × Chalk Features

Designed to respect the **80/20 Rule** (80% ultra-fast, unmistakable link scanning & tapping; 20% unforgettable storefront storytelling):

1. **The *"How Did We Get Here?"* Hero Diorama & Status Effects Row:**
   - Top of `/` features an original powdery-chalk floating voxel island diorama (lantern, crafting bench, jukebox, swirling lavender portal arch) gently framing the owner's avatar (`classic` default, or any of the 5 Linktree Pro header styles).
   - Directly beneath the bio sits a compact row of **Chalk Status Effect Chips** (e.g., `Builder · Code`, `Chemist · Mint`, `Music · Lo-fi`, `Explorer · #36` — editable in Studio). Clicking an effect chip filters/highlights tagged links in the feed (clicking again clears the filter) — making the name *How Did We Get Here?* functionally interactive!
2. **Interactive 9-Slot Chalk Hotbar (Social & Quick-Action Dock):**
   - Replaces standard round social icons with a **hand-sketched chalk Minecraft Hotbar** (up to 9 square slots, `48×48px` hit targets, corner slot numbers `1..9`, Torch Amber `#F5C97B` double-chalk frame on hover/focus/active).
   - **Desktop Keyboard Immersion:** Pressing keys `1`–`9` (when no input/modal is focused) selects that Hotbar slot with a crisp block-select hop and tooltip preview; pressing `Enter` opens the link.
   - **Optional Muted-by-Default Micro-SFX:** A tiny footer toggle (`Sound: Off`) enables subtle, procedural Web Audio API chalk-tap / soft wood-place clicks (zero external audio files!).
3. **Portal Switch (`/` ↔ `/work` Dimension Toggle) & Subtle Minecraft on `/work`:**
   - A clean, unmistakable **Portal Pill** in the top bar lets visitors hop seamlessly between:
     - **Overworld (`/`)**: Full personal bio-link experience (Minecraft 8/10: Hero Diorama, 9-slot Hotbar, Status Effects, socials, music playlists, fun links, projects).
     - **Crafting Bench (`/work`)**: Curated **Recruiter / Professional Mode** running on the **same unified bio-link engine** (dedicated Recruiter Header/Bio override + items/sections tagged `work` or `both`, fully customizable in `/studio`). Preserves **subtle Minecraft ~3/10 craft** (chalk-voxel stepped cards, restrained chalk motif icons, architectural slate tone, calm Hotbar for GitHub/LinkedIn/Email) while keeping the experience executive-clean — **no noisy Hero Diorama clutter and no pop-up game toasts when recruiters arrive directly at `/work`**!
   - Smooth `220ms` chalk-portal transition (instant when `prefers-reduced-motion: reduce`).
   - Direct URL sharing works cleanly: recruiters given `https://ths04.id.vn/work` land straight in Professional Mode with a dedicated professional OG preview card (`/og/work.png`)!
4. **Client-Side *Advancement Made!* Explorer Easter Eggs (Overworld `/` Only):**
   - Visitors exploring `/` (e.g., open a Jukebox music player, hop through the Portal from `/` to `/work`, try a Hotbar hotkey, open the QR Card) can trigger delightful, unobtrusive chalk Advancement Toasts in the top corner (e.g., *Music to My Ears* on Spotify embed, *Suit Up* only when transitioning from `/` → `/work`, and *How Did We Get Here?* when unlocking all mini-interactions). Strictly ephemeral (`sessionStorage`), dismissible, suppressed on direct `/work` recruiter entries, and respects `prefers-reduced-motion`.
5. **Tasteful In-Page Locale Switcher (`EN | VI | DE`):**
   - Placed subtly in the utility chrome (compact chalk pill in TopBar or Footer — activates automatically when `vi`/`de` translations are published in Studio, hidden when only `en` is enabled so Day-1 chrome stays spotless). Persists selection in cookie/`localStorage` without altering canonical URLs.
6. **12 Assignable Chalk-Voxel Item Motifs (Replacing ToQGer Trains):**
   - Links without a custom photo or synced avatar can display an original powdery-chalk Minecraft motif selected via Studio's **Chalk Motif Picker**: `Torch Lantern`, `Crafting Bench`, `Nether Portal`, `Diamond Ore`, `Emerald Gem`, `Jukebox Disc`, `Enchanted Book`, `Redstone Spark`, `Compass`, `Brewing Vial`, `Treasure Chest`, `Wolf Companion` (plus `Auto Match` and `Monochrome Icon Only`).
7. **Chalk Jukebox Live Widget & GitHub Live Card (Opt-in):**
   - Optional **Spotify Now Playing / Recently Played** strip styled as a minimal Chalk Note-Block bar (powered by Cloudflare Worker + KV 60s cache using owner's Spotify refresh token in Worker Secrets — gracefully hidden if unconfigured or offline).
   - Optional **GitHub Engineering Snapshot** card available as a unified `work`/`both` block (pinned/top repos + languages cached 6h in D1/KV — no client-side GitHub rate-limit errors).
8. **Tactile *Block-Placement* Motion Language:**
   - Cards lift crisply on hover (`translate(-1px, -1px)`, shadow `5px 5px 0`) and press firmly (`translate(2px, 2px)`, shadow `2px 2px 0`, `110ms` ease-out) — tactile satisfaction with **zero layout shift**.
   - Staggered subtle entrance (`30ms` step) on initial load, completely disabled under `prefers-reduced-motion`.

---

## 8. Complete Linktree Pro Feature Matrix & View-Only Vault

### 8.1. Unlocked Pro Content & Presentation System
Every Linktree Pro capability is first-class in both the public renderer and `/studio`:
- **5 Header Styles:** `classic`, `hero`, `banner`, `cutout`, `shape` (`voxel-oct`, `portal-arch`, `shield`, `diamond`, `squircle`, `lobe`).
- **4 Collection Layouts:** `list`, `grid`, `carousel`, `showcase` — each section carries an optional **Biome Tag** (`Overworld`, `Jukebox`, `Crafting Bench`, `Nether Portal`, `Redstone Lab`, `End Archive`) mapped to a WCAG AAA pastel chalk accent, plus **Audience Visibility** (`both` | `personal` | `work`) so one unified content database powers BOTH `/` and `/work` cleanly!
- **7 Display Modes:** `classic`, `featured`, `cards` (fanned stack), `grid` (bento collage), `carousel` (swipeable slides with keyboard Prev/Next + dots), `profile` (social spotlight), `single` (1:1 spotlight).
- **9 Content Block Types:**
  - `social` & `link` (rendered as true `<a href="..." target="_blank" rel="noopener noreferrer me">`, with sibling `44×44px` Share button).
  - `media` (8 smart embed providers: Spotify, YouTube, SoundCloud, Vimeo, Apple Music, Figma, Google Maps, CodePen + generic web fallback — ALL iframes strictly gated with `sandbox` attributes and per-provider `allow` allowlists!).
  - `file` (two modes: **Public Download** via R2, OR **View-Only Vault**).
  - `commerce` (price, original price, currency, badge tag, CTA, expandable QR).
  - `contact` (1-click copy, `contact@ths04.id.vn`, RFC 2426 `.vcf` vCard download).
  - `event` (live-ticking 1s countdown badge, venue, RSVP link, RFC 5545 `.ics` export).
  - `text` (multi-line chalk note card with safe inline markdown links `[label](https://...)` and pastel chalk tint).
  - `divider` (hand-drawn chalk-voxel horizontal separator with optional biome label).
- **Pro Upgrades Beyond v2:**
  - **Link Scheduling:** Optional `publishAt` and `expireAt` (ISO timestamps) — links auto-appear and auto-hide cleanly on schedule.
  - **Link Highlighting:** Optional chalk animation/emphasis (`none`, `torch-glow`, `enchant-border`, `redstone-dot`) to draw attention to priority items.
  - **Status Effect Tagging:** Tag any link with 1–2 Status Effect IDs so clicking header Status Effects filters/highlights relevant items.

### 8.2. View-Only Document Vault (Studio-Baked Redaction, Zero Cloud PII)
For sensitive items like the owner's competition achievement certificate (`DSTS-dat-giai-W16.pdf`) or resume preview:
1. Inside `/studio` → **Vault Manager**, the owner selects a local PDF or image file. Lazy-loaded `pdfjs-dist` (bundled **strictly inside `/studio`**, never in public routes) renders each page onto an off-screen HTML5 `<canvas>` directly in the owner's browser.
2. Before uploading, the owner draws opaque chalk-slate **Redaction Rectangles** over any sensitive PII (DOB, exam ID, other students' names) and previews the baked diagonal watermark (`Viewed on ths04.id.vn · Minh Đạt`).
3. On confirm, `/studio` **permanently flattens** the page + redaction masks + watermark into static WebP page images (`<= 1600px` wide) and uploads **ONLY the flattened WebP pages** into private R2 prefix `vault/{docId}/page-{n}.webp`. **The raw unredacted PDF is immediately discarded and never transmitted to or stored in Cloudflare R2/D1.** *(If redaction boxes ever need revision later, the owner simply re-uploads from their local copy.)*
4. Public visitors clicking the Achievement card open the **View-Only Vault Modal**, which fetches short-lived HMAC-signed page URLs (`/api/vault/:docId/page/:n?sig=...&exp=...`, `Content-Disposition: inline`, `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow`) and paints them onto a clean `<canvas>` viewer with zero Download/Print buttons, disabled right-click/drag context menu, and **zero exposure of the original external `iigvietnam.com` URL**.

---

## 9. Live Split-Screen Studio (`/studio`) & Data Architecture

### 9.1. Live Split-Screen UX
When the owner navigates to `https://ths04.id.vn/studio` (and authenticates through Cloudflare Access):
- **Left Pane (~55% desktop, tabbed on mobile):**
  1. **Links & Sections:** Drag-and-drop collections & items (keyboard-accessible `@dnd-kit`), 4 collection layout pickers, Add Content Catalog modal (8 categories + instant search), full Linktree Pro item editor (7 display modes, scheduling, highlighting, Status Effect tags, Chalk Motif picker, R2 media uploader, Audience filter: `Both / Personal / Work`).
  2. **Appearance & Identity:** 5 Header styles + shapes, Hero Diorama selector, Status Effects editor, Hotbar (up to 9 quick social slots), Biome palette overrides, English + `VI`/`DE` translation fields.
  3. **Recruiter (`/work`) Overrides & Vault:** Dedicated Recruiter header/bio/CTA overrides (applying on top of the unified section/item feed filtered by `work` / `both`), subtle Minecraft level toggle (`Off` vs `Subtle 3/10`), `contact@ths04.id.vn` contact block, and Studio-baked View-Only Vault uploader with redaction canvas.
  4. **Shortlinks & Analytics:** Create/edit `ths04.id.vn/:slug` redirects with collision validation; interactive **7d / 30d / 90d** charts (total views, link clicks, CTR, top links, top referrers, device & country breakdown, `/` vs `/work` traffic).
  5. **Auto-Sync & Live Widgets:** Manage Confirmed-Connected social handles for automatic avatar import (with **"Sync Now"** button, last-synced status, R2 cached preview, and per-item auto-sync toggle); configure Spotify Jukebox & GitHub Live Card.
  6. **Publish & History:** Diff badge showing unsaved draft changes, **Publish Live** button (automatically bakes updated `/og.png` and `/og/work.png` cards in-browser and uploads to R2 alongside atomic D1 publish!), **Discard Draft**, JSON backup Export/Import, and **Version History** (last 20 published snapshots with 1-click Rollback).
- **Right Pane (~45% desktop):**
  - **Interactive Live Preview Frame** rendering the **exact same React components** as production!
  - Top preview toolbar: **Mobile (`390px`) / Desktop (`Full`)** toggle, **Overworld (`/`) / Recruiter (`/work`)** toggle, **Draft / Live** comparison toggle, and **Locale (`EN` / `VI` / `DE`)** preview switcher.
  - Auto-saves draft cleanly to D1 (`/api/studio/draft`) with debounced `600ms` saves so the owner never loses edits across devices or browser cache clears!

### 9.2. Cloudflare D1 Relational Schema (Normalized & Lean)

```sql
-- Active site configuration documents (draft vs published, full JSON validated by Zod)
CREATE TABLE site_configs (
  env TEXT PRIMARY KEY CHECK (env IN ('draft', 'published')),
  schema_version INTEGER NOT NULL DEFAULT 1,
  payload_json TEXT NOT NULL,
  etag TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Revision snapshots for 1-click rollback (capped to latest 20 on publish)
CREATE TABLE config_revisions (
  id TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  summary TEXT,
  published_at TEXT NOT NULL
);

-- Branded shortlinks: ths04.id.vn/:slug
CREATE TABLE shortlinks (
  slug TEXT PRIMARY KEY,
  target_url TEXT NOT NULL,
  link_item_id TEXT,
  label TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Server-side synced social avatars cached in R2 (stored in native validated format)
CREATE TABLE synced_avatars (
  account_key TEXT PRIMARY KEY, -- e.g. 'github:ths04mdat', 'instagram:ths04.mdat__'
  platform TEXT NOT NULL,
  handle TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  content_type TEXT NOT NULL,   -- e.g. 'image/webp', 'image/jpeg', 'image/png', 'image/gif'
  source_hash TEXT,             -- SHA-256 of image bytes to skip redundant R2 writes
  source_provider TEXT NOT NULL,
  last_checked_at TEXT NOT NULL,
  last_changed_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ok'
);

-- View-Only Vault documents metadata (flattened redacted WebP pages live in private R2 prefix vault/; zero raw PDF stored)
CREATE TABLE vault_documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  page_count INTEGER NOT NULL DEFAULT 1,
  r2_prefix TEXT NOT NULL,
  watermark_text TEXT NOT NULL DEFAULT 'Viewed on ths04.id.vn',
  created_at TEXT NOT NULL
);

-- Privacy-first cookie-free analytics (no IPs, no PII)
CREATE TABLE analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'link_click', 'shortlink_hit', 'vault_view')),
  surface TEXT NOT NULL,        -- 'overworld' | 'work' | 'shortlink'
  target_id TEXT,               -- link_item_id or slug or vault_doc_id
  referrer_host TEXT,
  country TEXT,                 -- from Cloudflare request.cf.country
  device_type TEXT,             -- 'mobile' | 'tablet' | 'desktop'
  created_at TEXT NOT NULL
);

CREATE INDEX idx_analytics_created ON analytics_events(created_at);
CREATE INDEX idx_analytics_target ON analytics_events(target_id, created_at);
```

### 9.3. Server-Side Automatic Avatar Import Pipeline (Fixing Every v2 Sync Flaw)
How automatic profile/link avatar syncing works cleanly in v3:
1. **Trigger:** Cloudflare Cron Trigger (`0 */6 * * *`) OR manual `"Sync Now"` from `/studio`.
2. **Scope:** Reads published config from D1, collects ONLY handles where `confirmed === true && autoSyncAvatar === true`.
3. **Provider Strategy (Server-Side, Secret-Safe):**
   - `github`: `https://api.github.com/users/{handle}` (with Worker Secret `GITHUB_TOKEN` if configured) → fetch `avatar_url`.
   - `youtube`: YouTube Data API v3 (with Worker Secret `YOUTUBE_API_KEY`) → channel thumbnail.
   - `reddit`: Reddit public profile JSON (with compliant server `User-Agent`) → `icon_img`.
   - `instagram` / `facebook` / `tiktok` / `threads` / `x` / `telegram`: Configurable provider chain — official API token when configured (e.g. Meta Graph), falling back to server-side `unavatar.io` fetch **only from the Worker** (never from visitor browsers!), with strict content-type & max-byte validation (`<= 2 MB`, raster images only).
4. **Content-Addressed Deduplication (Zero Churn & Free-Tier `10ms` CPU Safe):**
   - Worker validates safe raster `Content-Type` (`image/webp`, `image/jpeg`, `image/png`, `image/gif`) and size (`<= 2 MB`), computes `SHA-256` of downloaded image bytes using native Web Crypto `crypto.subtle.digest` (`< 1ms` CPU), and compares with `synced_avatars.source_hash`.
   - **If unchanged:** updates ONLY `last_checked_at` in D1 — **zero R2 write, zero config mutation, zero redeploy!**
   - **If changed:** stores the validated image in its native format in R2 (`avatars/{platform}-{handle}-{hash8}.{ext}` — avoiding WASM transcoding CPU spikes and preserving animated `avatar.gif`), updates `r2_key`, `content_type`, and `last_changed_at` in D1, and serves via `https://ths04.id.vn/media/avatars/...` with `Cache-Control: public, max-age=31536000, immutable`!
   - **If upstream fails:** retains existing R2 cached avatar silently with `status = 'stale'` shown only inside `/studio` — visitors NEVER see a broken avatar!

---

## 10. Clean-Slate Migration, Content Cleanup & Workspace Governance

### 10.1. Archiving v2 & Clean Rebuild Strategy
1. Before removing v2 files, commit/tag current state cleanly into branch **`archive/toqger-v2`** (preserving full history of AlolanNinetales v1 & ToQGer v2 safely).
2. Build `HowDidWeGetHere v3` cleanly from scratch on `main` (updating `package.json` name to `howdidwegethere`, dropping `vitest`/`jsdom` vulnerable versions to patched releases with `0` audit Critical/High).
3. Clean up legacy data issues from v2 during seed migration:
   - Strip `&utm_medium=share&utm_source=linktree` from all Spotify URLs.
   - Fix Threads URL (`https://www.threads.com/@ths04.mdat__`).
   - Replace truncated `...` playlist titles with clean, complete titles.
   - Rewrite default content and copy into **pure, polished English** (moving Vietnamese/German text into optional i18n translation slots for later activation).
   - Remove the `283 followers` counter and `studioAuth` PBKDF2 hash completely.
   - Migrate `My best Achievement` (`DSTS-dat-giai-W16.pdf`) out of raw external link into the **View-Only Vault** (owner provides redacted/clean PDF or image upload in Studio).
   - Exclude `rcm/` moodboard reference images from production bundle & Git tracking (keep in local reference folder or `.gitignore`).

### 10.2. Workspace Synchronization (`d:\4_Projects`)
During implementation, synchronize workspace kit files per `d:\4_Projects\AGENTS.md`:
- Create `d:\4_Projects\HowDidWeGetHere\AGENTS.md` (locked to *Nocturne Chalk* + `Minecraft`).
- Create `d:\4_Projects\HowDidWeGetHere\DESIGN.md` (documenting final tokens, typography, motifs, and WCAG checklist).
- Replace `d:\4_Projects\HowDidWeGetHere\README.md` with clean v3 documentation (local dev, Cloudflare D1/R2/Access setup, DNS coexistence with `chronicles.ths04.id.vn`, deployment).
- Update `d:\4_Projects\README.md` row from `AlolanNinetales/` (`ToQGer → Nemo`) to `HowDidWeGetHere/` (`Minecraft`, `ths04.id.vn`).

---

## 11. What's Left to the Builder

The following implementation details are intentionally left to the engineering plan & builder, provided all architectural, accessibility, security, and visual invariants above are honored:
- Exact component directory layout and modular splitting of Studio panels (must avoid monoliths — no single `.tsx` file exceeding ~`400` lines).
- Choice of drag-and-drop package (`@dnd-kit/core` + `@dnd-kit/sortable` recommended for keyboard a11y) and schema validator (`zod` recommended for shared Worker + Client validation).
- Exact SVG paths / generation scripts for the bespoke powdery-chalk Hero Diorama and 12 Chalk-Voxel Item Motifs (must pass visual QA on `#12151B` / `#181C24` slate with transparent edges and `<= 30 KB` per WebP/SVG).
- Exact Cloudflare `wrangler.toml` / `wrangler.jsonc` binding names and D1 migration numbering (`migrations/0001_init.sql`).
- Exact chart component for Studio Analytics (lightweight SVG chart or `recharts` lazy-loaded strictly inside `/studio` chunk).
- Exact unit, integration, API Worker (Miniflare/Vitest), and Playwright/visual verification test structure (ensuring full suite runs in `< 20s` with zero flaky timeouts).
