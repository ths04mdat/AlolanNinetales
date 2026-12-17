# Alolan Ninetales Personal Bio-Link — Design Specification

- **Date:** 2026-12-17
- **Owner:** Minh Đạt (`mdat.ths04`)
- **Reference Page:** `https://linktr.ee/mdat.ths04`
- **Selected Visual Direction:** Option B — *Buttercream Aurora* (pastel cream-yellow with subtle Alolan Ninetales motifs)
- **Selected Architecture:** Approach 1 — React + TypeScript + Vite (static GitHub Pages build + GitHub Actions) with password-protected hidden Studio and `profile.config.json` export

---

## 1. Intent & Why

Minh Đạt wants a 100% self-owned personal bio-link website hosted statically on **GitHub Pages** that faithfully reproduces the layout, content, and interactive flows of `https://linktr.ee/mdat.ths04` while:

1. Removing all Linktree branding, upsell prompts, and promotional chrome.
2. Removing all Linktree platform restrictions — specifically unlocking **all 5 header layouts** (`Classic`, `Hero`, `Banner`, `Cutout`, `Shape`), **all 7 display modes** (`Classic`, `Featured`, `Cards`, `Grid`, `Carousel`, `Profile`, `Single`), **all content, web & file categories** (`Social`, `Media`, `Commerce`, `Contact`, `Events`, `Text`, arbitrary web URLs/iframes, and any file type including PDF/audio/video/documents/downloads), and allowing **unlimited** sections, links, social accounts, follower entries, and collection media items.
3. Re-theming the entire experience around **Pokémon Alolan Ninetales** in a **pastel cream-yellow (`kem-vàng pastel`)** palette (*Buttercream Aurora*) where the Pokémon identity appears **subtly and tastefully**, never overpowering personal photos or link readability.
4. Providing a **password-protected Studio** hidden inside the top-left Alolan Ninetales button so the owner can visually switch display modes, add/edit/reorder content, live-preview changes in the browser, and export updated `profile.config.json` to commit to GitHub — while keeping the public site clean and uneditable by visitors.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **100% Structural & Interactive Fidelity to `mdat.ths04`:**
  - Centered mobile-first profile card (`max-width: 580px` on desktop `>= 576px` with tinted outer backdrop and bottom-right `"View on mobile"` QR code; full-bleed on mobile `< 576px`).
  - Top floating 2-button bar (left: Alolan Ninetales crest replacing Linktree asterisk; right: Share profile button).
  - Centered circular avatar (`96x96px`), display name (`Minh Đạt`), bio (`bạc 'hà' xỉu`), horizontal social icon row (5 icons initially, unlimited supported), and clickable total followers pill (`283 followers`).
  - All 3 initial sections (`🩵ˇsoziale Medien`, `💛ˇMusik`, `🩷ˇArbeitszimmer`) and all 16 exact links/playlists/thumbnails/icons seeded out of the box in `src/data/profile.config.json`.
  - Complete interactive modal flows: Share Profile modal, per-link 3-dot Share modal, Followers breakdown modal, in-page Spotify embed player modal, and Top-Left Alolan Ninetales / hidden Studio modal.
- **Zero Linktree Limits:**
  - Support all **5 header styles** (`classic`, `hero`, `banner`, `cutout`, `shape`) freely configurable in `profile.config.json` and live-switchable in Studio.
  - Support all **7 display modes** (`classic`, `featured`, `cards`, `grid`, `carousel`, `profile`, `single`) freely on any link/media item, with zero paywall locks or item count caps.
  - Support **all content, web, and file block types** mirroring Linktree's full add-content catalog (`Suggested`, `Social`, `Media`, `Commerce`, `Contact`, `Events`, `Text`, plus arbitrary web links, generic iframes, and downloadable/previewable files of any extension).
  - Data-driven architecture: every profile field, header configuration, social icon, follower entry, section, and content block comes from `profile.config.json`.
- **Buttercream Aurora Theme with Subtle Alolan Ninetales Identity:**
  - Pastel cream-yellow primary palette (`#FFF8E0` → `#FFFDF4` → whisper-thin `#F6FAFD` icy aurora base on card; `#EAE0C5` sunlit-butter + soft-ice backdrop on desktop).
  - Refined, subtle Pokémon cues: delicate low-opacity flowing nine-tail line-art filigree in the outer desktop space, soft frost-buttercream halo around avatar, minimalist 9-point frost/nine-tail crest icon in the top-left button, gentle slow-drifting snow/light motes (toggleable and disabled under `prefers-reduced-motion`), and understated Pokédex `#038` detail in the About card/footer.
- **Hidden Password-Protected Studio:**
  - Public visitors clicking the top-left button see only a tasteful Alolan Ninetales theme/about card (with ambient snow toggle and page info).
  - Owner accesses Studio through a discreet lock trigger inside that card and authenticates via salted PBKDF2-SHA256 verification (Web Crypto API).
  - Unlocked Studio enables live visual editing (all 7 display modes, unlimited links/sections/media, drag/button reordering, profile/social/follower editing, password hash rotation helper) persisted as a local browser draft (`localStorage`), with 1-click JSON download/copy and JSON import/reset.
- **Static GitHub Pages Deployment:**
  - Zero-backend static build working both at root domain `/` and repository subpaths (e.g. `/AlolanNinetales/`).
  - Included GitHub Actions workflow (`.github/workflows/deploy.yml`) for automatic build and deployment on push to `main`.

### Non-Goals
- No server-side backend, database, or user accounts.
- No direct browser-to-GitHub commit flow via Personal Access Tokens (Approach 2 was explicitly not chosen; JSON export keeps the app token-free and simple).
- No live API scraping of Instagram, TikTok, or YouTube follower counts or automated post feeds (collection items and follower counts are static entries in `profile.config.json`).
- No loud character banners, mascot overlays, or cartoonish Pokémon UI chrome competing with personal content.

### Anti-Goals (Failure Conditions)
- Any remaining Linktree logo, `"Get your free Linktree"` CTA, `"Join ... on Linktree"` copy, or Linktree report/privacy links.
- Loud or cluttered Pokémon graphics that ruin the airy, calm pastel aesthetic.
- Storing any plaintext password anywhere in source code, config, or build output.
- Hardcoding any of the 16 links or sections in React components instead of rendering from the JSON config schema.
- Broken asset paths or broken QR codes when deployed to a GitHub Pages repository subpath.

---

## 3. Constraints

- **Hosting:** Static GitHub Pages (`vite.config.ts` must configure `base` cleanly — using `./` or `process.env.BASE_PATH` — so assets and favicons resolve regardless of custom domain or `/<repo>/` subpath).
- **Public Static Security Model:** Because GitHub Pages serves static files publicly, client-side password verification gates the Studio UI and prevents casual access without exposing plaintext credentials, while actual live site updates can **only** happen when the repository owner commits the exported `profile.config.json` to GitHub. Studio edits strictly affect the local browser (`localStorage` draft) until exported and committed.
- **Password Cryptography:** Uses Web Crypto API (`crypto.subtle`) PBKDF2 with SHA-256 (`100,000` iterations) and a per-password random salt stored as `{ algorithm, iterations, salt, hash }` in `profile.config.json`. Includes an npm helper script (`npm run studio:hash-password`) and an in-Studio password hash updater so Minh Đạt can set his private password before deploying.
- **External Media Resilience (Builder Call):** To ensure 100% self-ownership on GitHub Pages with zero runtime dependency on Linktree's CDN (so deleting the original Linktree account never breaks any avatar or thumbnail), all 14 initial media files (avatar GIF + 13 thumbnails) will be vendored locally into `public/assets/media/` and referenced via relative paths (`./assets/media/...`) in `profile.config.json`. Any external URLs added later via Studio (and YouTube thumbnails) still work directly and include graceful pastel monogram/icon fallbacks on load error.
- **Accessibility & Motion:** Keyboard accessible modals (`Escape` to close, backdrop click to close, visible focus rings), semantic headings (`h1`, `h2`, `h3`), WCAG AA text contrast on buttercream backgrounds (`#211B14` ink on `#FFF8E0`/`#FFFDF4`), and full respect for `prefers-reduced-motion`.

---

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **1. React + TypeScript + Vite + Static JSON Export Studio** | Static SPA built with Vite + Tailwind CSS + TypeScript. Fully data-driven from `profile.config.json`. Modular components for all 7 display modes, 5 modals, and hidden PBKDF2-locked Studio with local draft preview + JSON export/import. Auto-deployed via GitHub Actions. | Requires CI build step on push (fully automated by GitHub Actions). Cleanest separation of state, UI, and config; straightforward automated TDD testing with Vitest + Testing Library; zero token exposure in browser. | **Selected** (user choice & recommendation) |
| **2. Approach 1 + Direct GitHub PAT Publishing** | Same architecture, adding a Fine-grained GitHub PAT input inside Studio to commit `profile.config.json` directly via GitHub REST API. | Convenient for mobile-only updates, but adds initial PAT setup burden, API error/conflict handling, and browser token handling risk. | Rejected (can be layered onto Approach 1 later if desired) |
| **3. Vanilla HTML / CSS / JS (Zero-build)** | Static files pushed directly to GitHub Pages without a framework or bundler. | Zero build step, but managing 7 rich display layouts, 5 modals, drag/reorder Studio editor, local draft persistence, and thorough unit tests quickly becomes brittle and hard to maintain. | Rejected |

---

## 5. Detailed Design Specification

### 5.1 Visual System — *Buttercream Aurora* (User-Selected Option B)

- **Color Palette Tokens (CSS Custom Properties):**
  - `--backdrop-base`: `#EAE0C5` (warm pastel butter-oatmeal desktop surround)
  - `--backdrop-glow-warm`: `radial-gradient(circle at 15% 85%, rgba(255, 235, 175, 0.65), transparent 48%)`
  - `--backdrop-glow-frost`: `radial-gradient(circle at 82% 12%, rgba(214, 238, 252, 0.65), transparent 46%)`
  - `--card-surface`: `linear-gradient(180deg, #FFF8E0 0%, #FFFDF4 52%, #F6FAFD 100%)`
  - `--card-border`: `rgba(220, 206, 170, 0.72)`
  - `--item-bg`: `rgba(255, 253, 247, 0.66)`
  - `--item-border`: `rgba(216, 198, 152, 0.85)`
  - `--item-hover-bg`: `linear-gradient(90deg, rgba(250, 236, 190, 0.42), rgba(224, 242, 252, 0.36))`
  - `--item-hover-border`: `rgba(182, 214, 232, 0.9)`
  - `--ink-primary`: `#211B14`
  - `--ink-secondary`: `#665B4C`
  - `--accent-butter`: `#F6E5AF`
  - `--accent-aurora`: `#D6EEFC`
  - `--glass-btn-bg`: `rgba(255, 253, 245, 0.74)`
  - `--glass-btn-border`: `rgba(255, 255, 255, 0.85)`
- **Typography:**
  - Primary font: `'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` (weights 400, 500, 600, 700, loaded via Google Fonts with clean fallback).
  - Display name (`h1`): `24px`, `line-height: 1.2`, `font-weight: 600`.
  - Bio (`h2`): `16px`, `line-height: 1.5`, `font-weight: 500`.
  - Section headers (`h3`): `16px` desktop (`>= 576px`) / `14px` mobile (`< 576px`), `font-weight: 700`, centered.
  - Link titles: `16px` desktop / `14px` mobile, `font-weight: 500`, `letter-spacing: -0.2px`.
- **Responsive Geometry (100% Parity with Linktree):**
  - **Desktop (`>= 576px`):** Centered profile card `max-width: 580px`, top offset `40px`, inner horizontal padding `28px`, top corners `border-radius: 28px`, bottom margin/padding breathing room, fixed bottom-right `"View on mobile"` live QR widget (`120x120px` crisp SVG QR encoding current `window.location.href`).
  - **Mobile (`< 576px`):** Full-bleed buttercream aurora canvas (`0px` outer frame, `0px` top card radius), `14px` horizontal padding, top floating buttons inset `14px`, QR widget hidden.
  - **Link Stack:** `gap: 14px`, standard button `min-height: 64px` (`~65.6px` with border), `border-radius: 28px`, inset media `border-radius: 20px`.
- **Subtle Alolan Ninetales Presence:**
  1. **Outer Desktop Watermark:** Delicate low-opacity (`~0.18`) custom SVG line-art evoking Alolan Ninetales's flowing curved tails and subtle frost crystals tucked into the outer left/right desktop backdrop corners — never overlapping the card text.
  2. **Avatar Frost-Sun Halo:** Soft double halo around the circular `96x96px` avatar (`0 0 0 3px rgba(255, 244, 205, 0.92), 0 0 18px rgba(170, 218, 242, 0.48)`).
  3. **Ambient Snow / Golden Dust Motes:** Sparse (~14–18 lightweight CSS-animated particles), ultra-slow drift, low opacity (`0.25–0.55`), `pointer-events: none`, toggleable by visitors in the top-left card/footer, automatically disabled when `prefers-reduced-motion: reduce`.
  4. **Top-Left Crest Button:** Minimalist custom SVG nine-tail snowflake emblem inside the `40x40px` (`border-radius: 16px`) frosted glass button, tinted lightly with aurora ice (`rgba(229, 244, 252, 0.82)`).
  5. **Subtle Footer Touch:** Refined understated note (`#038 · Alolan Ninetales` whisper) without cartoonish clipart.

### 5.2 Profile Header & Initial Seed Data (`src/data/profile.config.json`)

All initial content is pre-populated to clone `https://linktr.ee/mdat.ths04` 100%:

- **Profile:**
  - `displayName`: `"Minh Đạt"`
  - `handle`: `"mdat.ths04"`
  - `bio`: `"bạc 'hà' xỉu"`
  - `avatarUrl`: `./assets/media/avatar.gif` (vendored from `https://ugc.production.linktr.ee/5e387d72-9190-4075-b91a-45f26aa39eff_Cat-Kitty-GIF.gif?io=true&size=avatar-v3_0`)
  - `pageTitle`: `"Minh Đạt (@mdat.ths04) · Alolan Ninetales Bio-Link"`
  - `headerStyle`: `"classic"` (initial default matching `mdat.ths04`, switchable across all 5 unlocked styles below)
  - `bannerUrl` (optional, used by `banner` style; falls back to Buttercream Aurora frosted-wave gradient if unset)
  - `heroUrl` (optional, used by `hero` style; falls back to `avatarUrl` if unset)
  - `headerShape` (optional, used by `shape` style: `"lobe"` default matching Linktree's double-lobe organic preview, plus `"squircle"`, `"arch"`, `"flower"`, `"hexagon"`, `"star"`)

### 5.2B All 5 Unlocked Header Styles

Every Linktree header layout (including all 4 Pro layouts) is natively supported and switchable live inside Studio:

1. **`classic`** *(initial default)* — Centered `96x96px` circular avatar with soft Buttercream Aurora halo, display name, bio, social icons, and followers pill.
2. **`hero`** *(Pro unlocked)* — Full-width rounded top portrait/banner (`heroUrl` or `avatarUrl`) with a smooth bottom gradient feather dissolve directly into the `#FFF8E0` Buttercream Aurora card surface, with display name and bio seated seamlessly over the soft fade edge. Top floating buttons remain legible with frosted glass backing.
3. **`banner`** *(Pro unlocked)* — Wide top cover image (`bannerUrl`, or a delicate Buttercream Aurora frost-wave graphic if none provided) spanning the card top, with the circular `96x96px` avatar overlapping the bottom border (`-mt-12` + cream ring), followed by display name and bio.
4. **`cutout`** *(Pro unlocked)* — Frameless portrait presentation without a circular border, featuring a soft lower-edge alpha feather fade (`mask-image: linear-gradient(...)`) and subtle aurora backlight halo behind the avatar (works best with transparent PNG/WebP cutouts while also feathering standard images gracefully).
5. **`shape`** *(Pro unlocked)* — Sculpted organic clip-path mask frame around the header portrait, defaulting to Linktree's signature wavy horizontal double-lobe silhouette (`lobe`), with optional preset shapes (`squircle`, `arch`, `flower`, `hexagon`, `star`) selectable in Studio.
- **Social Icons Row** (rendered above sections, unlimited count supported, `48x48px` hit targets, `hover:scale-[1.075]`):
  1. Instagram → `https://instagram.com/ths04.mdat__`
  2. Facebook → `https://www.facebook.com/mdatchuyenhoa`
  3. TikTok → `https://tiktok.com/@ths04.mdat__`
  4. YouTube → `https://www.youtube.com/channel/UCi3GeTmqiImBannM0-dm-zA`
  5. Threads → `https://www.threads.com/ths04.mdat__`
- **Followers Pill & Breakdown Modal** (total computed automatically as sum of accounts = `283 followers`, or optional manual override):
  1. Instagram: `việt kiều rau má trà đá không em 🍺` · `168` (`followers`) → `Follow` (`https://www.instagram.com/ths04.mdat__`)
  2. TikTok: `em đã tìm quen người mới chưa?` · `113` (`followers`) → `Follow` (`https://www.tiktok.com/@ths04.mdat__`)
  3. YouTube: `mdat 🦦` · `2` (`subscribers`) → `Subscribe` (`https://www.youtube.com/channel/UCi3GeTmqiImBannM0-dm-zA?sub_confirmation=1`)
- **3 Seed Sections & 16 Seed Items (exact order, full verbatim titles & source asset URLs):**
  *(Note: The trailing `...` on items #11–#14 are **literal** characters from the original `linktr.ee/mdat.ths04` page, not abbreviations.)*
  - **Section 1: `🩵ˇsoziale Medien`**
    1. `Instagram` (`displayMode: "featured"`, `url: "https://www.instagram.com/ths04.mdat__"`, asset `./assets/media/instagram-featured.jpeg` ← `https://ugc.production.linktr.ee/acf38de5-f419-47ca-bcc4-37df3a21cd5c_649219409-18101521943497860-9051263996057755586-n.jpeg?io=true&size=thumbnail-feature-v1_0`)
    2. `Facebook` (`classic`, `url: "https://www.facebook.com/mdatchuyenhoa"`, asset `./assets/media/facebook.jpeg` ← `https://ugc.production.linktr.ee/d3adcadb-4465-4cd7-aac8-4cb5c1a84f04_341344988-935137624195857-1741653755690656001-n.jpeg?io=true&size=thumbnail-stack_v1_0`)
    3. `TikTok` (`classic`, `url: "https://www.tiktok.com/@ths04.mdat__"`, asset `./assets/media/tiktok.jpeg` ← `https://ugc.production.linktr.ee/7773dbff-a4fa-49a4-8ef7-a5787cf006bf_5884ce8a7b06b30ca56b844173bd62cd-tplv-tiktokx-cropcenter-1080-1080.jpeg?io=true&size=thumbnail-stack_v1_0`)
    4. `Locket` (`classic`, `url: "https://locket.cam/mdat0409"`, asset `./assets/media/locket.jpeg` ← `https://ugc.production.linktr.ee/12081dd5-0cd2-476d-8ed6-0959d4a685cf_Avatar--3-.jpeg?io=true&size=thumbnail-stack_v1_0`)
    5. `Threads` (`classic`, `url: "https://www.threads.com/@ths04.mdat__"`, asset `./assets/media/threads.jpeg` ← `https://ugc.production.linktr.ee/43931932-4400-45ce-909a-c3cae731f57e_626199047-17924259888235812-7996734836736007223-n.jpeg?io=true&size=thumbnail-stack_v1_0`)
    6. `YouTube` (`classic`, `url: "https://www.youtube.com/@ths04mdat"`, asset `./assets/media/youtube.jpeg` ← `https://ugc.production.linktr.ee/a8d77cc5-3155-4211-8f20-90478e56dd89_cAhcM9Y6zeo0IwN1aY2Hi5ScbAXPuHudw5LpYLeL8JshK3gDUwNLZpEtW8ZhS8WZ31fANl6A-s900-c-k-c0x00ffffff-no-rj.jpeg?io=true&size=thumbnail-stack_v1_0`)
    7. `Telegram` (`classic`, `url: "https://t.me/ths04mdat"`, asset `./assets/media/telegram.jpeg` ← `https://ugc.production.linktr.ee/c2c75032-b2f3-43d8-9e63-1959589dd983_Avatar--2-.jpeg?io=true&size=thumbnail-stack_v1_0`)
    8. `Reddit` (`classic`, `url: "https://www.reddit.com/user/ths04mdat/"`, asset `./assets/media/reddit.jpeg` ← `https://ugc.production.linktr.ee/dfc1d61f-378f-46a1-ad04-1f2997e8eb3c_Free-to-use-for-your-profile-picture-Dead-chrome.jpeg?io=true&size=thumbnail-stack_v1_0`)
    9. `X` (`classic`, `url: "https://x.com/ths04mdat"`, asset `./assets/media/x.jpeg` ← `https://ugc.production.linktr.ee/23e897c5-e4f6-4b67-bef4-1ff206a5bd3e_Avatar--4-.jpeg?io=true&size=thumbnail-stack_v1_0`)
  - **Section 2: `💛ˇMusik`**
    10. `bière` (`displayMode: "cards"`, `subtitle: "YouTube · Bùi Công Nam - Topic"`, `platformBadge: "youtube"`, `url: "https://youtube.com/playlist?list=PLKbdNhcZupNOQKh0SsXVhn1m6VMlJsdyf&si=FhI1QZD9iIHGQq87"`, fanned media stacking order:
        - Front center card (`mediaItems[0]`): `./assets/media/biere-front.jpg` ← `https://i3.ytimg.com/vi/VQatEI8ZiW8/hqdefault.jpg`
        - Left fanned card (`mediaItems[1]`): `./assets/media/biere-left.jpg` ← `https://i2.ytimg.com/vi/-s3B0UwsKW8/hqdefault.jpg`
        - Right fanned card (`mediaItems[2]`): `./assets/media/biere-right.jpg` ← `https://i3.ytimg.com/vi/vvmgPxs2hgY/hqdefault.jpg`)
    11. `Dành hết xuân thì để chờ em...` *(literal ellipsis)* (`classic`, `actionType: "embed"`, `embedUrl: "https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR"`, `url: "https://open.spotify.com/playlist/4gSAd0Lt6ik2UMDIPPhxOR?si=G-TzL-pkTOehDXpwEBMiug&utm_medium=share&utm_source=linktree"`, asset `./assets/media/spotify-1.jpeg` ← `https://ugc.production.linktr.ee/aa913293-5646-4d46-87fa-c41c466a56cd_ab676161000051742d7150aa7e90e9a85610ab3d.jpeg?io=true&size=thumbnail-stack_v1_0`)
    12. `Anh đếch cần gì nhiều ngoài em...` *(literal ellipsis)* (`classic`, `actionType: "embed"`, `embedUrl: "https://open.spotify.com/embed/playlist/2fI7YXlSmAX074rG0nc0O1"`, `url: "https://open.spotify.com/playlist/2fI7YXlSmAX074rG0nc0O1?si=k-t4_kf3TxiOY0jG02kSiA&utm_medium=share&utm_source=linktree"`, asset `./assets/media/spotify-2.jpeg` ← `https://ugc.production.linktr.ee/98a705a7-a471-4572-a288-bed55c71ea54_ab6761610000e5eb91d2d39877c13427a2651af5.jpeg?io=true&size=thumbnail-stack_v1_0`)
    13. `Hay là em đi theo anh đến nơi...` *(literal ellipsis)* (`classic`, `actionType: "embed"`, `embedUrl: "https://open.spotify.com/embed/playlist/4BBprSCfqI0DLcuaIKztCZ"`, `url: "https://open.spotify.com/playlist/4BBprSCfqI0DLcuaIKztCZ?si=Vhgc7UqDTNeotwnCAmRfcQ&utm_medium=share&utm_source=linktree"`, asset `./assets/media/spotify-3.jpeg` ← `https://ugc.production.linktr.ee/21059929-1e76-4b91-82c4-d50a0ce52383_ab6761610000e5eb6f627123ba2c74ec534c85f7.jpeg?io=true&size=thumbnail-stack_v1_0`)
    14. `Anh vẫn sẽ luôn yêu em dẫu ai chê bai ngu si...` *(literal ellipsis)* (`classic`, `url: "https://youtube.com/playlist?list=PLKbdNhcZupNPr7oEux3rVUuDUw0fWeTu3&si=ppTMaAkSThSZ7BmK"`, asset `./assets/media/yt-playlist-2.jpeg` ← `https://ugc.production.linktr.ee/29841ea5-0040-4cc3-9ade-f6a92d9cdbad_images--1-.jpeg?io=true&size=thumbnail-stack_v1_0`)
  - **Section 3: `🩷ˇArbeitszimmer`**
    15. `GitHub` (`classic`, `icon: "github"`, `url: "https://github.com/ths04mdat"`)
    16. `My best Achievement` (`classic`, `icon: "award"`, `url: "https://iigvietnam.com/wp-content/uploads/2023/05/DSTS-dat-giai-W16.pdf"`)

### 5.3 All 7 Unlocked Display Modes

Every link item in `profile.config.json` has a `displayMode` field accepting any of the 7 modes, with zero limit on items, slides, or tiles:

1. **`classic`** — Standard `64px+` rounded-pill row (`border-radius: 28px`), left `48x48px` circular thumbnail or `24x24px` monochrome SVG icon, centered title (supporting clean 2-line wrap with `px-16` safe padding) + optional muted subtitle, right 3-dot Share button.
2. **`featured`** — Inset 16:9 rounded media preview (`padding: 14px`, `border-radius: 20px`) above a `64px` chin with centered title, optional subtitle, and 3-dot Share button.
3. **`cards`** — Fanned overlapping card collage matching Linktree's `bière` card (`--fan-rotate-left: -7deg`, `--fan-rotate-right: 7deg`, hover spread with smooth spring transition), supporting 2+ media items (front card + up to 2 fanned side cards visible, with count indicator if >3 items) + bottom chin with title, optional platform badge + subtitle, and 3-dot Share button.
4. **`grid`** — Bento/collage multi-tile showcase inside the `28px`-rounded shell. For 3 items, renders the iconic 1-large-left + 2-stacked-right bento layout (matching the Linktree Display diagram); scales cleanly for 2, 4, or N unlimited items in a responsive 2-column grid so no item is ever truncated or dropped. Each tile supports an optional caption and its own `url` (falling back to parent `url`). Includes bottom chin with title + 3-dot Share.
5. **`carousel`** *(Pro unlocked)* — Horizontal swipe/scroll-snap gallery with peeking side cards, accessible prev/next arrow buttons, interactive pagination dots, and unlimited slides (`mediaItems[]`). Each slide renders its image, optional caption, and clickable link (falling back to parent `url`). Includes bottom chin with title + 3-dot Share.
6. **`profile`** *(Pro unlocked)* — Social profile spotlight card matching Linktree's Pro Profile layout: 3-tile banner header (or fallback pastel aurora gradient if fewer than 3 images), overlapping centered circular avatar, profile name/handle, short bio/stats line, action pill CTA (e.g., `"Follow"` / `"Visit"`), and 3-dot Share button.
7. **`single`** *(Pro unlocked)* — Spotlight single-post media card matching Linktree's Pro Single layout: centered large square (`1:1`) media viewport inside the buttercream card with pagination pill/dot controls underneath when multiple posts are attached (letting visitors step through unlimited posts one-by-one), caption/title below, and 3-dot Share button.

*(Builder call: If an owner switches an existing `classic` link with only 1 thumbnail into `cards`, `grid`, `carousel`, `profile`, or `single` inside Studio before adding extra media items, the mode still renders gracefully using that single thumbnail/avatar and soft buttercream-aurora placeholder panels rather than breaking or appearing empty.)*

### 5.3B Universal Content, Web & File Block Catalog (Zero Restrictions)

Beyond standard links, `profile.config.json` supports an unrestricted `contentType` system matching and surpassing Linktree's full **Add Content** catalog (`Suggested`, `Commerce`, `Social`, `Media`, `Contact`, `Events`, `Text`, `View all`) — allowing any website URL, embed, rich block, or file type to be added:

1. **`social` / `link` (Any Website or Social Platform):**
   - Accepts any valid URL (`https://`, `http://`, or custom app deep links). Ships with crisp vector icons for major platforms (Instagram, Facebook, TikTok, YouTube, Threads, X, GitHub, Reddit, Telegram, Locket, Discord, LinkedIn, Twitch, Pinterest, Spotify, SoundCloud, Apple Music, Notion, Figma, Behance, Dribbble, Zalo, Email, Globe, Award, File) plus custom thumbnail upload/URL. Compatible with all 7 display modes.
2. **`media` (Music, Video, Audio, Image & Web Embeds):**
   - **Smart URL Auto-Embed:** Pasting a Spotify track/album/playlist, YouTube video/playlist, SoundCloud, Vimeo, Apple Music, Figma, Google Maps, or CodePen URL automatically offers in-page embed mode (inside the modal player or inline) while preserving the direct external link.
   - **Generic Web Iframe Embed (`embed`):** Embed any arbitrary embeddable web page inside the modal viewer with a prominent `"Open in new tab"` button in case the destination sets `X-Frame-Options` / `frame-ancestors`.
   - **Native Media Files:** Direct audio files (`.mp3`, `.wav`, `.ogg`, `.m4a`) render a clean themed HTML5 audio player modal/card; direct video files (`.mp4`, `.webm`) render a clean video player modal; images (`.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.svg`) open in a crisp lightbox modal.
3. **`file` (Universal Document & File Attachment):**
   - Supports **any file type** (`.pdf`, `.doc/.docx`, `.xls/.xlsx`, `.ppt/.pptx`, `.zip/.rar`, `.txt`, `.md`, `.csv`, `.json`, `.apk`, etc.) hosted either in `public/assets/files/` or via any external URL.
   - Displays an automatic file-type pill badge (e.g., `PDF`, `DOCX`, `ZIP`, plus optional file size label).
   - For `.pdf` and text/image files, supports an in-page **File Preview Modal** (embedded PDF/image/text viewer + `"Download"` & `"Open in new tab"` buttons); for binary/archive files (`.zip`, `.docx`, etc.), triggers direct download cleanly.
   - *(Builder Call for Studio file picker on static GitHub Pages):* Inside Studio, picking a local file lets the owner either (a) preview immediately via object/data URL for images/small files (with a `250 KB` safety threshold warning before embedding base64 in JSON) OR (b) save the standardized repo path `./assets/files/<filename>` with a 1-click reminder to place that file in `public/assets/files/` when committing to GitHub.
4. **`commerce` (Product, Shop, Tip Jar & Payment Card):**
   - Structured product/offer card with image(s), title, price + currency badge (e.g. `199.000₫` / `$19`), optional original price / tag (`Sale`, `New`, `Digital`), description, and external checkout/store CTA (`Shopee`, `Gumroad`, `Ko-fi`, `Buy Me a Coffee`, `PayPal`, or custom URL / VietQR image modal). Works in `classic`, `featured`, `cards`, `grid`, `carousel`, and `single` modes.
5. **`contact` (Direct Contact & Dynamic vCard):**
   - Supports `mailto:`, `tel:`, SMS, WhatsApp/Telegram/Zalo direct links, **1-click Copy Contact** (email, Discord handle, bank account number with toast confirmation), and **Save Contact (`.vcf`)** which generates and downloads a valid vCard 3.0 file purely client-side from configured contact fields (name, role, email, phone, website, note).
6. **`event` (Event, Schedule & Calendar Card):**
   - Displays event title, date & time, venue/online location badge, optional live countdown badge when in the future, RSVP/ticket link, and **1-click "Add to Calendar (`.ics`)"** file download generated purely client-side.
7. **`text` (Rich Note / Announcement / Bio Callout / Divider):**
   - Renders clean non-link content directly in the feed: announcement/note card (optional title, multi-line text with basic links/emphasis, left/center alignment, optional soft Buttercream or Aurora tint) or a subtle Alolan Ninetales frost hairline divider.

*(Note: All 16 seeded `mdat.ths04` items render identically to the original Linktree page on first load; item #16 `My best Achievement` links to its PDF with exact Linktree appearance while also benefiting from the optional PDF modal/download capabilities if toggled in Studio.)*

### 5.4 Interactive Modals & Footer

1. **Share Profile Modal** (top-right button & footer Share action):
   - Preview card styled in warm obsidian-aurora (`#25211C` with subtle golden-frost hairline & avatar halo) showing avatar, `"Minh Đạt"`, and current URL/handle (`@mdat.ths04`) — zero Linktree branding.
   - Horizontal scrollable share strip: `Copy link` (copies `window.location.href` with `"Copied!"` confirmation), `X`, `Facebook`, `WhatsApp`, `LinkedIn`, `Messenger`, `Telegram`, `Email`.
     - *(Builder Call for Messenger without Facebook `app_id`:)* Because Meta's web `facebook.com/dialog/send` hard-requires a registered `app_id`, clicking `Messenger` on mobile triggers `fb-messenger://share/?link=...` (or Web Share API), while on desktop it copies the URL to clipboard, shows a confirmation toast (`"Link copied — paste in Messenger"`), and opens `https://www.messenger.com/` in a new tab so the button never hits an API error screen.
   - Inline toggleable **QR Code view** inside the modal so mobile visitors can also share via QR!
2. **Per-Link Share Modal** (vertical 3-dot button on every item, regardless of display mode):
   - Titled `"Share link"`, warm cream preview card with the item's thumbnail/icon, title, and clean display URL.
   - Share strip (`Copy link` + `X`, `Facebook`, `WhatsApp`, `LinkedIn`, `Telegram`, `Email`) + `"Open link"` primary button.
3. **Followers Modal** (clicking `283 followers` pill):
   - Avatar, `"Minh Đạt"`, dynamically summed follower count, and scrollable list of all configured platform accounts with icon, bio/label, count, and `"Follow"` / `"Subscribe"` pill linking out in a new tab.
4. **In-Page Embed Modal** (Spotify playlists #11, #12, #13 — and any future link configured with `actionType: "embed"`):
   - Clean buttercream-white rounded modal with centered title header, responsive `<iframe>` player with loading spinner until `onLoad`, and bottom action bar: `"Open in Spotify"` (or configured provider label) pill on left + circular `Share` and `Close (×)` buttons on right.
5. **Top-Left Alolan Ninetales Modal & Hidden Password-Protected Studio**:
   - **Default Public View:** Clean card titled `"Alolan Ninetales · #038"` with subtle frost crest, short note about Minh Đạt's personal bio-link, an interactive **Snowfall Effect toggle** (On/Off), and a discreet small padlock icon button tucked cleanly in the corner/footer (`aria-label="Unlock Studio"`).
   - **Password Unlock View:** Clicking the discreet padlock reveals a clean password input form. On submit, the app derives a PBKDF2-SHA256 hash using Web Crypto API and compares it in constant time against `studioAuth` in `profile.config.json`.
     - Wrong password shows a gentle inline error message (and short progressive cooldown on repeated failures).
     - Correct password unlocks Studio for the current tab session (`sessionStorage`) and opens the **Studio Drawer / Modal**.
   - **Unlocked Studio Workspace:**
     - **Auth-Gated Draft Visibility (Builder Call):** When Studio is locked (default on fresh tabs or after clicking `Lock Studio`), the page strictly renders the deployed public `profile.config.json` with **zero** draft banner or Studio hint — keeping the public site clean even on the owner's browser. When unlocked (`sessionStorage`), any saved `localStorage` draft activates immediately with live preview and displays the owner-only `"Studio Draft · Unsaved to GitHub"` floating bar (`Reopen Studio`, `Export JSON`, `Discard Draft`). Each saved draft records the base `configVersion`/fingerprint of the deployed config; if a newer `profile.config.json` is deployed later, unlocking Studio prompts the owner to either keep their local draft or load the newer deployed config. Clicking `Lock Studio` returns the tab immediately to the clean public view while safely preserving the local draft until re-unlocked or discarded.
     - **4 Clean Tabs inside Studio:**
       1. **Links & Content:** Add/rename/reorder/delete unlimited sections; Linktree-style **Add Content Catalog** grouped by `Suggested`, `Commerce`, `Social`, `Media`, `Contact`, `Events`, `Text`, and `View all` (supporting any website URL, iframe embed, or file attachment); edit/duplicate/reorder/delete unlimited items; visual **7-Mode Display Picker** mirroring Linktree's icon cards (`Classic`, `Featured`, `Cards`, `Grid`, `Carousel`, `Profile`, `Single`); manage unlimited `mediaItems` (image URL, caption, item URL), `contentType`-specific fields (price, file metadata, event date/location, vCard contact fields, rich text body, embed URL), and `profileMeta`.
       2. **Profile & Header:** Visual **5-Mode Header Layout Picker** (`Classic`, `Hero`, `Banner`, `Cutout`, `Shape` + preset shape selector) mirroring Linktree's Header UI; edit display name, handle, bio, avatar URL, banner/hero URLs, page title; add/edit/reorder/delete unlimited social icon buttons and follower breakdown entries.
       3. **Theme & Password:** Toggle default snowfall intensity/visibility; **Change Studio Password** helper that lets the owner enter a new password locally, generates a fresh random salt + PBKDF2-SHA256 hash in-browser, and embeds the new `studioAuth` object directly into the exported config (so Minh Đạt never even has to touch a terminal to rotate passwords, while `npm run studio:hash-password` is also provided for CLI convenience).
       4. **Export & Import:** One-click **Download `profile.config.json`**, **Copy JSON**, **Import JSON** (with schema validation), **Discard Local Draft** (revert to repo config), and **Lock Studio**.
6. **Personalized Footer** (zero Linktree links):
   - Elevated soft buttercream-white pill CTA (`"Share Minh Đạt's Page"` — opens the Share/QR modal directly, replacing `"Get your free Linktree"`).
   - Compact centered utility row separated by `•`: `QR Code` • `Snowfall` • `About` (clean single line on desktop, balanced wrap on mobile), plus subtle `#038 Alolan Ninetales` whisper.

### 5.5 What's Left to the Builder

- Exact Vite, TypeScript, Tailwind CSS, and Vitest configuration details.
- Client-side SVG QR code generation library choice (pure static JS/TS library, zero external image API dependency).
- Internal file/component folder layout and TypeScript interfaces for `ProfileConfig`, `Section`, `LinkItem`, `MediaItem`, `StudioAuth`, and draft persistence hooks.
- Exact CSS animation timings for fanned-card hover spring, snowfall particle drift, and modal entrance/exit transitions.
- Default initial setup password hash documented in `README.md` (with clear instructions to change it before deploying publicly on GitHub Pages) plus unit/integration test suite structure.

---

## 6. Phase 2 Enhancements (Approved 2026-12-17)

### 6.1 Collection / Section 4-Mode Layouts & Drag-and-Drop
- Every `Section` (Collection) unlocks all 4 Linktree Collection layouts via `layout?: 'list' | 'grid' | 'carousel' | 'showcase'` (default `'list'` so seeded `mdat.ths04` sections stay 100% faithful out of the box):
  1. **`list`**: Classic vertical stack (`gap: 14px`).
  2. **`grid`** *(Pro unlocked)*: Responsive 2-column card grid displaying rounded thumbnail/icon tiles, titles, and 3-dot share triggers cleanly.
  3. **`carousel`** *(Pro unlocked)*: Horizontal scroll-snap card strip with peeking neighbors and accessible Previous/Next controls.
  4. **`showcase`** *(Pro unlocked)*: Spotlight hero treatment for the first item paired with a sleek 2-column grid shelf for remaining items.
- In Studio (`Links & Content`), each collection renders a Linktree-inspired Collection Card: folder icon, inline editable title (`"Add collection title"`), quick `+` button, collapse/expand chevron, `⋮` actions menu (Move up/down, Duplicate, Delete), a visual **4-Mode Collection Layout Picker (`List`, `Grid`, `Carousel`, `Showcase`)**, a drag-and-drop area (`"Add or drag links into this collection"`) supporting dragging items within or across collections (plus an accessible `"Move to collection"` selector for touch/keyboard), and a full-width `+ Add` pill button.

### 6.2 Confirmed-Connected Social Profile Avatar Import & Refresh Auto-Sync
- **Static GitHub Pages CORS Constraint & Hybrid Architecture:** Because Facebook, Instagram, and TikTok block direct browser CORS scraping from static GitHub Pages sites, live sync uses a transparent hybrid static architecture:
  1. **Direct Browser Live Sync on Page Refresh:** Automatically refreshes open CORS endpoints (`api.github.com/users/<handle>` for real avatar & follower count, `reddit.com/user/<handle>/about.json` for avatar/stats, `unavatar.io/<platform>/<handle>` for public social avatars with graceful local fallback) AND fetches cache-busted `./assets/live-sync.json?t=<timestamp>` plus an optional owner-configured `customSyncEndpoint`.
  2. **Scheduled GitHub Actions Sync (`.github/workflows/sync-profiles.yml` + `scripts/sync-profiles.ts`):** Runs every 6 hours (or manually via `workflow_dispatch`) to sync GitHub/Reddit automatically plus optional YouTube Data API (`YOUTUBE_API_KEY`) and Meta Graph API (`META_GRAPH_TOKEN`) secrets into `public/assets/live-sync.json` for zero-server live updates on GitHub Pages.
- **Confirmed Connected Studio Workflow:**
  - Any `LinkItem` thumbnail, `Profile` avatar, or `FollowerAccount` can be connected to a social platform + handle (`ConnectedProfileRef`: `{ platform, handle, confirmed, autoSyncAvatar, autoSyncFollowers, lastSyncedAt, verifiedLabel }`).
  - Clicking **Connect & Import** in Studio verifies/fetches the profile avatar (importing it as the thumbnail alongside manual upload/URL) and live follower count (when supported), marking the entry **Confirmed Connected** (also shown as a subtle verified badge in `FollowersModal`).
  - Every page load/refresh refreshes confirmed-connected accounts when `syncSettings.autoSyncOnLoad` is enabled, always falling back seamlessly to saved local assets/counts if a network or platform request is blocked.

### 6.3 Prominent Yet Refined Alolan Ninetales (Cửu Vĩ Hồ) Visual Identity
- **Nine-Tailed Fox Favicon & Top-Left Button Icon:** Replace the generic snowflake star in `public/favicon.svg` and TopBar `About & Theme` button (`AlolanCrestIcon`) with a crisp, unmistakable **Alolan Ninetales nine-tailed fox crest SVG** (pointed fox ears, swept icy plume, flowing 9-tail silhouette).
- **Visible Alolan Ninetales Fox Artwork Across Desktop & Mobile:**
  - **Desktop Backdrop (`AlolanAtmosphere.tsx`):** A handcrafted multi-layer pastel SVG **seated full-body Alolan Ninetales (Cửu Vĩ Hồ)** in harmonious Buttercream Aurora cream-pearl, icy-aurora blue, and sunlit gold tones gracefully flanking the left side of the 580px card (paired with flowing frost-tail wisps on the right, `pointer-events-none`, non-intrusive).
  - **In-Card & Mobile Presence:** A subtle translucent Alolan Ninetales silhouette tucked behind the header aura, a refined miniature nine-tailed fox crest divider above the footer CTA (clearly visible on both mobile `< 576px` and desktop), and a framed Alolan Ninetales `#038` portrait showcase inside `AlolanAboutModal`.
