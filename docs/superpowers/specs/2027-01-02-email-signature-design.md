# Email Signature (`contact@ths04.id.vn`) — Design Spec

> **Status:** Approved via `/grill-me` design interview (2027-01-02)
> **Owner:** Minh Đạt (`contact@ths04.id.vn` · `ths04.id.vn`)
> **Visual System:** *Pastel Chalk v2 — Pale Garden Sunset × Stained Glass* (synced with `DESIGN.md`)

---

## 1. Intent & Why

Create an unmistakable, zero-image, pure-HTML email signature suite for `contact@ths04.id.vn` that mirrors the dual-portal identity of `ths04.id.vn` (`/` Overworld ↔ `/work` Crafting Bench) while remaining 100% reliable inside **Gmail** and **OxMail (OX App Suite)** across desktop, mobile, light mode, and dark mode.

## 2. Goals, Non-Goals & Anti-Goals

- **Goals:**
  - Two coordinated signatures: **Overworld** (personal/community/indie — rich Pale Garden Field Card + 9-Slot Minecraft Hotbar) and **Work** (recruiters/academia/partners — calm Crafting Bench minimal card).
  - **100% Pure HTML/CSS** (`0` external images, `0` base64/data URIs, `0` `<svg>`): renders instantaneously even when recipients block remote images.
  - Pure-HTML RLE-compressed (`colspan`) pixel-block emblems: **Soul Lantern** inside an **Oak Item Frame** (Overworld) and **Crafting Table + Emerald** (Work).
  - Authentic **9-Slot Minecraft Hotbar** on Overworld with 5 populated clickable slots (`1..5`) and 4 recessed empty slots (`6..9`), paired with a segmented **XP Bar (`04`)** and clickable legend.
  - Interactive standalone browser workbench (`email-signature/workbench.html`) with Light/Dark simulation, Mobile `360px` viewport check, live Gmail `10,000`-character gauge, 1-click **Copy for Gmail (Rich HTML)**, and 1-click **Copy Raw HTML for OxMail**.
- **Non-Goals:**
  - Zero runtime code or bundle changes to the public `ths04.id.vn` Cloudflare Worker / React app (`0 kB` impact on public JS budget).
  - No external font loading or tracking pixels.
- **Anti-Goals:**
  - Exceeding Gmail's `10,000`-character signature cap.
  - Relying on `<style>`, `var()`, `background-image`, `position`, flexbox/grid, or SVG that Gmail / OxMail TinyMCE strips or breaks.
  - Producing a "gray box" artifact on the Work variant in corporate Dark Mode.

## 3. Hard Technical Constraints (OxMail + Gmail)

| Constraint | Value |
| :--- | :--- |
| HTML Character Budget | Overworld `<= 8,800` chars; Work `<= 5,500` chars (strict safety margin below Gmail's `10,000`-char hard cap) |
| Allowed Structure | Nested `<table>` (`cellpadding="0" cellspacing="0" border="0" role="presentation"`), `<tr>`, `<td>`, `<a>`, `<span>` |
| Styling | 100% inline `style="..."` + HTML4 attributes (`width`, `height`, `bgcolor`, `align`, `valign`) |
| Forbidden Markup / CSS | `<style>`, `<script>`, `<svg>`, `<img>`, `var(`, `calc(`, `url(`, `background-image`, `linear-gradient`, `position:`, `display:flex`, `display:grid`, `data:` |
| Max Width / Mobile Fit | `max-width: 480px; width: 100%` — zero horizontal overflow at `360px` mobile viewport |
| Link Safety | Every `<a>` uses `https://` or `mailto:`, explicit inline `color` & `text-decoration:none`, and `target="_blank" rel="noopener noreferrer"` on external URLs |
| Language & Copy | English for both variants; Vietnamese diacritics preserved on **Minh Đạt**; no phone number; no verbose legal disclaimer footer |

## 4. Visual Architecture & Exact Copy

### Palette (from `DESIGN.md`)
- Primary Ink `#26222B` · Secondary `#4E4754` · Muted `#5B5461` · Chalk Border `#776C66`
- Overworld Surface `#FAF7F3` (Pale Birch) · Recessed Slot `#EDE7E1` · Work Surface `transparent`
- Creaking Amber `#F7B963` / ink `#7E4107` / soft `#FDF3E3`
- Soul Lantern Cyan `#6CE4F2` / mid `#3EB4C9` / core `#F3FEFF` / ink `#0E5D6D` / soft `#E7F9FC`
- XP Meadow Lime `#A3DE7E` / ink `#265D28`
- Emerald Moss `#82D8AA` / mid `#4BB881` / ink `#155E3B` / soft `#E9F7EF`
- Enchanted Lilac `#C8A2F5` / ink `#5D3792` / soft `#F4EEFD`
- Oak Item Frame: bark `#5D412C`, oak `#CBB08B`, highlight `#E5D2B5`, leather `#9D6046`

### Variant A — `email-signature/overworld.html`
- **Card Chrome:** `#FAF7F3` Pale Birch card, dashed chalk inner frame (`#776C66` / `#F7B963`), 4 solid corner gem cells (Amber `#F7B963` & Soul Cyan `#6CE4F2`).
- **Left Emblem:** Pure-HTML RLE pixel-art **Soul Lantern** (hanging ring, slate iron cap/bars, cyan flame + bright white core, tiny cyan & amber corner sparkles matching `favicon-64x64.png`) mounted inside a pure-HTML **Oak Item Frame**.
- **Right Identity Block:**
  - Badge: `ADVANCEMENT · HOW DID WE GET HERE?`
  - Name: `Minh Đạt`
  - Role: `@mdat.ths04 · CS Student & Builder`
  - Meta: `contact@ths04.id.vn · Vietnam (UTC+7)`
- **Bottom Full-Width 9-Slot HUD:**
  - Clickable legend strip: `1 Hub · 2 Work · 3 GitHub · 4 Chronicles · 5 Telegram`
  - Segmented XP Bar (`#A3DE7E`) with bold level `04` (`#265D28`)
  - **9-Slot Hotbar (`table-layout: fixed`, 9 equal columns):**
    1. `[1] HUB` (selected Creaking Amber frame) → `https://ths04.id.vn`
    2. `[2] WRK` (Emerald Moss accent) → `https://ths04.id.vn/work`
    3. `[3] GIT` (Pale Bark Ink accent) → `https://github.com/ths04mdat`
    4. `[4] CHR` (Enchanted Lilac accent) → `https://chronicles.ths04.id.vn`
    5. `[5] TG` (Soul Cyan accent) → `https://t.me/ths04mdat`
    6. `[6]`–`[9]` Empty authentic recessed inventory slots (`#EDE7E1` with top-left shadow bevel & muted slot numbers `6..9`)

### Variant B — `email-signature/work.html`
- **Card Chrome:** `transparent` background (Light & Dark Mode safe), crisp dashed top/bottom chalk dividers with tiny Emerald (`#82D8AA`) & Amber (`#F7B963`) corner accent blocks.
- **Left Emblem:** Pure-HTML RLE pixel-art **Crafting Table + Emerald** (`3×3` warm oak grid with amber center + cut Emerald gem accent).
- **Right Identity Block:**
  - Eyebrow: `CRAFTING BENCH · PORTFOLIO`
  - Name: `Minh Đạt`
  - Role: `Computer Science Student · Android & Full-Stack Builder`
  - Location: `Vietnam (UTC+7)`
- **Bottom Action Row:**
  - Clean links: `ths04.id.vn/work` (`https://ths04.id.vn/work`) · `github.com/ths04mdat` (`https://github.com/ths04mdat`) · `contact@ths04.id.vn` (`mailto:contact@ths04.id.vn`)
  - Minimal Emerald/Amber segmented pixel rule at footer edge.

## 5. Approaches Considered & Selected

- **Approach A (Selected) — Zero-dependency Node Generator (`email-signature/build.mjs`) + Static Outputs + Vitest Compliance Suite:**
  - Encodes pixel matrices as readable grids, automatically compresses runs via horizontal `colspan` RLE, minifies inline HTML, emits `email-signature/overworld.html`, `email-signature/work.html`, and `email-signature/workbench.html`, and validates every constraint in `tests/emailSignature.test.ts`.
  - *Why chosen:* Eliminates manual `colspan` math errors, keeps both standalone files and the preview workbench guaranteed in sync, and enforces the `< 10,000`-char Gmail budget automatically on every change.
- **Approach B (Rejected) — Hand-authored static HTML files without generator:**
  - Fewer files initially, but fragile to edit pixel art or keep `workbench.html` synchronized with `overworld.html` and `work.html`.

## 6. Deliverables

- `email-signature/build.mjs` — Pure Node ESM generator (exports builder helpers + runnable CLI `node email-signature/build.mjs`)
- `email-signature/overworld.html` — Compiled Overworld pure-HTML signature snippet
- `email-signature/work.html` — Compiled Work pure-HTML signature snippet
- `email-signature/workbench.html` — Self-contained interactive preview & 1-click copy workbench (Light/Dark toggle, Desktop/Mobile 360px simulator, Gmail 10k char meter, Copy Rich HTML for Gmail, Copy Raw HTML for OxMail, installation steps)
- `tests/emailSignature.test.ts` — Automated Vitest verification suite covering RLE compression integrity, Gmail char caps, OxMail forbidden-CSS/tag lint, 9-slot Hotbar completeness, and link safety
