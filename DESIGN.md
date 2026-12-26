# HowDidWeGetHere — Design Specification (*Nocturne Chalk*)

> **Design Formula:** `Chalk & Pastel Slate` + **`Minecraft`** (*Torchlight Voxel* — 8/10 Overworld `/`, ~3/10 Recruiter `/work`)  
> **Tech Stack:** `Vite 7, React 19, TypeScript, Tailwind CSS v4, Cloudflare Workers (Hono, D1, R2, KV)`  
> **Target Domain:** `https://ths04.id.vn`  
> **Reference:** `../_shared/nocturne-chalk/foundation.md` · `../_shared/nocturne-chalk/concepts.md` · `docs/superpowers/specs/2026-12-26-howdidwegethere-v3-design.md`

---

## 1. Product Spirit & 80/20 Rule

* **Product Character:** A handcrafted, fast, personal Bio-Link Hub at `ths04.id.vn` named after Minecraft's secret Advancement (*"Have every effect applied at the same time"*). Warm, tactile pastel chalk on a living textured slate chalkboard — deeply personal on `/` while serene and recruiter-ready on `/work`.
* **80% Familiar Utility:** Fast-scanning link cards, unmistakable external `<a href>` semantics, clear hierarchy, responsive mobile/desktop grids, 44×44px+ hit targets, crisp `Be Vietnam Pro` copy, and zero distracting clutter around small text.
* **20% Storefront Storytelling (`Minecraft`):**
  * **Overworld (`/` — 8/10):** Original powdery-chalk floating island diorama header, interactive 9-slot Chalk Hotbar (`1..9` keyboard shortcuts), clickable Status Effect filter chips, 12 assignable chalk-voxel item motifs, subtle torchlight warmth, and ephemeral *Advancement Made!* explorer toasts.
  * **Crafting Bench (`/work` — ~3/10):** Runs on the same unified engine filtered to `work` / `both` with calm architectural slate, chalk-voxel stepped cards, restrained motif icons, zero noisy diorama clutter, and zero pop-up game toasts on direct recruiter entry.

---

## 2. Living Textured Chalkboard Surfaces (100% Opaque Matte)

All surfaces are **100% opaque matte** (zero `backdrop-filter` / `backdrop-blur` glassmorphism). Organic chalkboard life comes from a tiled inline SVG chalk-dust overlay (`opacity: 0.035–0.045`, `pointer-events: none`) plus a subtle static torchlight radial warmth behind the top diorama.

| Surface Role | Token | Overworld (`/`) | Crafting Bench (`/work`) | Nether / Portal Accent Surface |
| :--- | :--- | :---: | :---: | :---: |
| Primary Blackboard Canvas | `--chalk-board` | `#12151B` *(deep warm slate)* | `#101318` *(architectural dark slate)* | `#15121F` *(obsidian-plum slate)* |
| Card Surface (Level 1) | `--chalk-card` | `#181C24` | `#161A21` | `#1C1829` |
| Elevated Panel / Modal | `--chalk-card-elev` | `#1F242F` | `#1C212B` | `#241F35` |
| Slot / Inset Tile | `--chalk-tile` | `#242A37` | `#212733` | `#2B2540` |
| Active / Pressed Slot | `--chalk-tile-active` | `#2C3343` | `#282F3E` | `#342D4D` |
| Isometric Hard Drop Shadow | `--chalk-shadow-hard` | `#080A0E` | `#07090C` | `#0A0812` |

---

## 3. Hand-Rubbed Pastel Chalk Palette (`Minecraft` — WCAG 2.1 AAA Verified)

Contrast ratios are measured against `#181C24` (`--chalk-card` on Overworld `/`):

| Ink / Chalk Pastel | Token | Hex | Contrast on `#181C24` | Role in HowDidWeGetHere |
| :--- | :--- | :---: | :---: | :--- |
| Warm Chalk White | `--chalk-white` | `#F3EFE6` | **14.7 : 1 (AAA)** | Primary titles, card labels, main strokes |
| Chalk Dust | `--chalk-dust` | `#BCB7AE` | **8.4 : 1 (AAA)** | Bio, subtitles, secondary labels |
| Chalk Faint | `--chalk-faint` | `#928E86` | **5.2 : 1 (AA)** | Metadata, timestamps *(use `--chalk-dust` on `#2C3343`)* |
| Ink on Pastel Fill | `--chalk-on-accent` | `#12151B` | **>= 8.5 : 1 (AAA)** | Text/icon on solid pastel chalk buttons |
| **Torch Amber** | `--mc-torch` | `#F5C97B` | **10.9 : 1 (AAA)** | Primary CTA, active Hotbar frame, lantern glow, highlight |
| **Diamond Chalk** | `--mc-diamond` | `#8BE3E8` | **11.5 : 1 (AAA)** | Music / Jukebox biome, featured embeds, links |
| **Overworld Moss** | `--mc-grass` | `#A3DE94` | **10.8 : 1 (AAA)** | Social / Overworld biome, online status, live sync OK |
| **Emerald Chalk** | `--mc-emerald` | `#82DBA8` | **10.2 : 1 (AAA)** | Achievements, completed projects, Recruiter verified badges |
| **Redstone Pastel** | `--mc-redstone` | `#F29A9A` | **8.0 : 1 (AAA)** | Alerts, validation errors, live stream / urgent highlight |
| **Nether Portal** | `--mc-portal` | `#CFAEF7` | **8.9 : 1 (AAA)** | Dimension switch (`/` ↔ `/work`), Advancement Toast, special modes |

---

## 4. Typography (English Day 1, Full Vietnamese & German Diacritic Support)

* **Display / Storefront (`>= 18px`):** `Patrick Hand` — warm chalk-handwriting feel with full Latin, Vietnamese, and German umlaut/ß coverage.
* **UI & Body (`12px–16px`):** `Be Vietnam Pro` — clean readability in EN/VI/DE; `tabular-nums` enabled for analytics, event countdowns, and Hotbar slot indices.
* **Mono (Coordinates / Badges / Slugs):** `JetBrains Mono` — Hotbar slot numbers `1..9`, Advancement tags, biome coordinates, and `ths04.id.vn/*` shortlinks.

---

## 5. UI/UX Metaphor & Motion Mapping (`Minecraft`)

| UI Component | `Minecraft` Metaphor | Concrete Expression |
| :--- | :--- | :--- |
| Primary Social Dock | 9-slot Hotbar | Square `48×48px` chalk-framed slots with corner indices `1..9`, Torch Amber focus frame, desktop `1`–`9` keyboard select + `Enter` |
| Audience / Mode Switch | Nether Portal Switch | Compact Portal Pill toggling `/` (Overworld) ↔ `/work` (Crafting Bench) with `220ms` crossfade |
| Header Bio Filters | Status Effects Row | Clickable pastel chips representing facets of *How Did We Get Here?* that filter/highlight tagged links |
| Explorer Feedback | Advancement Toast | Ephemeral `sessionStorage` chalk toast on `/` only (suppressed on direct `/work` recruiter entries) |
| Item Motifs (12) | Chalk-Voxel Items | Torch Lantern, Crafting Bench, Nether Portal, Diamond Ore, Emerald Gem, Jukebox Disc, Enchanted Book, Redstone Spark, Compass, Brewing Vial, Treasure Chest, Wolf Companion |
| Empty States | Minimal Chalk Sketch | Clean pastel-outlined voxel sketch on slate with clear action |
| Motion Language | Block Placement | Crisp hover lift `translate(-1px, -1px)` / shadow `5px 5px 0`, firm press `translate(2px, 2px)` / shadow `2px 2px 0` (`110ms` ease-out); disabled under `prefers-reduced-motion: reduce` |

---

## 6. Design Acceptance Checklist

- [ ] 100% opaque matte slate surfaces; **0 occurrences** of `backdrop-filter` / `backdrop-blur`.
- [ ] **0 hardcoded** `#hex` or `rgba(...)` color literals inside `src/components/` (100% `design-tokens.css` variables).
- [ ] Primary text & pastel chalk accents `>= 7.0:1` (WCAG AAA); metadata `>= 4.5:1` (WCAG AA); non-text UI/borders `>= 3.0:1`.
- [ ] All interactive controls `>= 44×44px` touch target; all external links use semantic `<a href="..." target="_blank" rel="noopener noreferrer me">`.
- [ ] Small icons (`16–24px`) use clean vector geometry (`stroke-width: 1.75`, rounded caps/joins) with zero heavy SVG turbulence filters.
- [ ] Chalk dust texture (`opacity <= 4.5%`) applied only on large blackboard surfaces; small-text zones stay crisp.
- [ ] Full English Day-1 polish with seamless Vietnamese/German diacritic rendering when additional locales are enabled.
- [ ] `prefers-reduced-motion: reduce` disables ambient drift, portal crossfade, and micro-bounces.
- [ ] Footer displays Mojang disclaimer verbatim: *"Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft."*
