# HowDidWeGetHere — Design Specification (*Pastel Chalk* v2 · *Pale Garden Sunset × Stained Glass*)

> **Design Formula:** `Pastel Chalk v2 (Daylight Scenic)` + **`Minecraft`** (*Pale Garden Sunset × Stained Glass*)  
> **Tech Stack:** `Vite 7, React 19, TypeScript, Tailwind CSS v4, Cloudflare Workers (Hono, D1, R2, KV)`  
> **Target Domain:** `https://ths04.id.vn`  
> **Reference:** `../_shared/pastel-chalk/foundation.md` · `../_shared/pastel-chalk/concepts.md`

---

## 1. Product Spirit & 80/20 Rule

* **Product Character:** The flagship front-door Hub at `ths04.id.vn`, named after Minecraft's hardest secret Advancement (*"How Did We Get Here?"*). Set inside an original hand-drawn dry-pastel chalk **Pale Garden Biome at Golden Sunset** — cool silvery-gray Pale Oak canopies and draping pale moss frame warm golden-peach sky, glowing amber **Creaking Hearts**, mystical cyan **Soul Lanterns**, and sparse **Blue Orchids**.
* **80% Familiar Linktree Utility:** Centered `680px` vertical rhythm, genuine `<a href>` external semantics, `>= 44×44px` hit targets, crisp `Be Vietnam Pro` typography, instant scanning, and zero clutter around copy.
* **20% Living Minecraft Storytelling:**
  * **Overworld (`/`):** Full-bleed Pale Garden Sunset scenic backdrop with gentle GPU parallax & ambient resin/chalk motes, **Minecraft Stained Glass** translucent link cards with diagonal corner reflections & Enchantment Glint hover, **Pale Oak Item Frame** avatar, inventory-slot collection headers (`Ender Chest`, `Jukebox`, `Crafting Table`, `Enchanted Book`), docked bottom **Full 9-Slot Minecraft HUD** (Armor + Hearts + Hunger + XP Bar + 9 slots), dual repeatable/one-time **Advancement Toasts**, and a legal **CC0 + Official Embed Ambient Jukebox**.
  * **Crafting Bench (`/work`):** Same Pale Garden world veiled beneath serene Pale Mist Parchment (`78%`), muted audio by default, zero surprise pop-up game toasts on direct recruiter entry.
  * **Chalk Studio (`/studio`):** Harmonized **Pale Birch & White Stained Glass** admin workspace (`[data-surface="studio"]`) with full live preview containment (`isPreview`-safe backdrop & HUD).

---

## 2. Scenic Surfaces, Minecraft Stained Glass & Polarity Isolates

| Surface Role | Token | Value | Purpose |
| :--- | :--- | :---: | :--- |
| Pale Birch Mist Fallback | `--chalk-canvas` | `#F4F0EC` | Overscroll & pre-paint *(zero black)* |
| Sunset Sky / Pale Mist Veil (`/`) | `--scenic-veil-top` / `--scenic-veil-mid` | `rgba(255,242,229,0.20)` / `rgba(247,243,238,0.26)` | Airy sunset haze + contrast floor |
| Calm Recruiter Veil (`/work`) | `--scenic-veil-work` | `rgba(249, 246, 242, 0.78)` | Serene parchment with watercolor Pale Garden mist |
| White Stained Glass Card | `--glass-stained-white` | `rgba(252, 249, 245, 0.80)` | `blur(14px) saturate(1.16)` *(solid `0.96` fallback)* |
| Lit Hover / Elevated Panel Glass | `--glass-stained-hover` / `--glass-stained-panel` | `rgba(255,252,247,0.91)` / `rgba(253,250,246,0.94)` | Hover lift & dialog sheets |
| Recessed Inventory Slot | `--glass-stained-slot` | `rgba(237, 231, 225, 0.88)` | `#EDE7E1` chalk-beveled item recess |
| Biome Stained Glass Tints | `--glass-amber` / `--glass-sky` / `--glass-lilac` / `--glass-mint` | Soft `82%–84%` tinted glass | Subtle stained-glass accents per biome |
| Dusk Pale-Bark HUD / Toast | `--chalk-dusk` / `--hud-hotbar-glass` | `#332E38` *(94%)* / `rgba(54,49,60,0.82)` | Translucent smoky-stone Hotbar & tooltips |
| Polarity-Safe Isolates | `--modal-scrim` · `--qr-bg`/`--qr-fg` · `--redaction-fill` | `rgba(38,34,43,0.48)` · `#FFFDF8`/`#1F1B24` · `#1F1B24` | Preserves modal contrast, QR scannability & Vault redaction |

---

## 3. Verified Pastel Chalk Ink & Accent Palette (WCAG 2.1 AA/AAA)

Verified through **`0.80` White Stained Glass over `0.26` Pale Mist Veil**, even over `#000000`:

| Role | Pastel Fill Token | Fill Hex | Readable Ink Token | Ink Hex | Solid / Worst-Case `#000` Glass |
| :--- | :--- | :---: | :--- | :---: | :---: |
| Primary Ink (Pale Bark) | — | — | `--ink-primary` | `#26222B` | **14.86 : 1** / **10.54 : 1 (AAA)** |
| Secondary Ink (Ash Bark) | — | — | `--ink-secondary` | `#4E4754` | **8.50 : 1** / **6.03 : 1 (AA+)** |
| Metadata Ink (Misty Lichen) | — | — | `--ink-muted` | `#5B5461` | **6.93 : 1** / **4.92 : 1 (AA)** |
| Dry-Chalk Glass Lead Border | — | — | `--chalk-border` | `#776C66` | **4.85 : 1** / **3.44 : 1 (UI 1.4.11)** |
| **Creaking Heart Amber *(Hero)*** | `--mc-creaking-pastel` | `#F7B963` | `--mc-creaking-ink` | `#7E4107` | **7.56 : 1** / **5.36 : 1** *(On Dusk: 8.00:1)* |
| **Soul Lantern Cyan *(Mystic)*** | `--mc-soul-pastel` | `#6CE4F2` | `--mc-soul-ink` | `#0E5D6D` | **7.49 : 1** / **5.30 : 1** *(On Dusk: 9.72:1)* |
| **XP Meadow Lime** | `--mc-xp-pastel` | `#A3DE7E` | `--mc-xp-ink` | `#265D28` | **7.47 : 1** / **5.30 : 1** |
| **Emerald Moss** | `--mc-emerald-pastel` | `#82D8AA` | `--mc-emerald-ink` | `#155E3B` | **7.42 : 1** / **5.26 : 1** |
| **Eyeblossom Heart** | `--mc-heart-pastel` | `#F598AC` | `--mc-heart-ink` | `#942B4F` | **7.36 : 1** / **5.22 : 1** |
| **Enchanted Lilac** | `--mc-enchant-pastel` | `#C8A2F5` | `--mc-enchant-ink` | `#5D3792` | **8.24 : 1** / **5.85 : 1** |

---

## 4. Design Acceptance Checklist

- [ ] Zero `#000000` or `#12151B` dark blackboard surfaces anywhere in public CSS.
- [ ] **0 hardcoded** `#hex` or `rgba(...)` literals inside `src/components/`.
- [ ] All inks verified `>= 4.5:1` and borders `>= 3.0:1` through alpha-composited Stained Glass over worst-case dark pixels.
- [ ] `@supports not (backdrop-filter)` and `@media (prefers-reduced-transparency: reduce)` solid-cream fallbacks active.
- [ ] `prefers-reduced-motion: reduce` stops parallax, Enchantment Glint, spinning disc, and floating motes while keeping Advancement Toasts visible statically.
- [ ] Floating 9-slot HUD fits `390px` mobile with `0px` horizontal overflow; tooltip renders cleanly above the Armor/Hearts/XP vitals bar; `scroll-padding-bottom` prevents Focus Not Obscured.
- [ ] Public initial JS stays `<= 95 KiB` gzip / `<= 80 KiB` Brotli; every `.tsx` stays `<= 400` lines.
- [ ] **Firefox / Gecko 60fps Parity:** Zero `background-position`/`box-shadow`/`filter` keyframe animations, zero tiled `<feTurbulence>` SVG filters on cards, GPU `translate3d` enchantment glint, and `@supports (-moz-appearance: none)` scroll fast-path active.
- [ ] Footer displays Mojang disclaimer verbatim: *"Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft."*
