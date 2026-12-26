# HowDidWeGetHere v3 (`ths04.id.vn`)

Personal Bio-Link Hub for Minh Đạt (`@mdat.ths04`) — built with **Nocturne Chalk × Minecraft** (8/10 Overworld `/`, ~3/10 Crafting Bench `/work`), powered by **Cloudflare Full-Edge** (Workers, Hono, D1, R2, KV, Cron Triggers, and Cloudflare Access).

## Stack Overview

- **Frontend:** React 19, TypeScript (`strict`), Vite 7, Tailwind CSS v4, `@phosphor-icons/react`, `@dnd-kit`
- **Edge Backend:** Cloudflare Workers (`@cloudflare/vite-plugin`, Wrangler), Hono, Zod
- **Storage:** Cloudflare D1 (config, 20-revision rollback, shortlinks, analytics, avatar sync state, vault metadata), R2 (avatars, media uploads, Studio-baked OG PNGs, flattened redacted Vault WebP pages), KV (Spotify/GitHub live widget cache)
- **Testing:** Vitest 4 (`unit` jsdom + `worker` Miniflare pool), Testing Library

## Local Development

Requires Node.js `>= 22`.

```bash
# Install dependencies
npm install

# Apply D1 schema migration locally
npm run db:migrate:local

# Rebuild design tokens (when editing src/styles/design-tokens.json)
npm run tokens:build

# Start local dev server
npm run dev
```

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite + Cloudflare Workers dev server |
| `npm run build` | Build production client & worker bundles |
| `npm run preview` | Preview built output locally |
| `npm run typecheck` | Run strict TypeScript checking across `src`, `shared`, `worker`, `tests` |
| `npm run test:run` | Run Vitest unit & worker suites once |
| `npm run db:migrate:local` | Apply `migrations/` to local Miniflare D1 |
| `npm run tokens:build` | Compile `src/styles/design-tokens.json` to `design-tokens.css` |
| `npm run deploy` | Deploy Worker and assets via Wrangler |

## Domain & DNS Coexistence (`ths04.id.vn`)

| Hostname / Route | DNS Record / Mechanism | Proxy Mode | Owner / Target |
| :--- | :--- | :---: | :--- |
| `ths04.id.vn` (`@`) | Cloudflare Workers Custom Domain | Proxied | **HowDidWeGetHere v3** |
| `www.ths04.id.vn` | Redirect Rule (`301` → `https://ths04.id.vn`) | Proxied | Canonical apex redirect |
| `chronicles.ths04.id.vn` | `CNAME` → `cname.vercel-dns.com` | DNS Only | **CatalystChronicles** (Vercel) |
| `contact@ths04.id.vn` | `MX`, `TXT (SPF/DKIM/DMARC)` | DNS Only | Separate dedicated email project |

## Disclaimer

Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
