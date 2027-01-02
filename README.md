# HowDidWeGetHere v3 (`ths04.id.vn`)

Personal Bio-Link Hub for Minh Đạt (`@mdat.ths04`) — crafted in **Pastel Chalk v2 × Minecraft** (*Pale Garden Sunset × Stained Glass*: rich daylight pastel chalk immersion on Overworld `/`, restrained craft on Crafting Bench `/work`) and deployed on **Cloudflare Full-Edge** (Workers, Hono, D1, R2, KV, and Cloudflare Access).

## Architecture Overview

- **Public Surfaces (`/` & `/work`):** React 19 + TypeScript (`strict`) + Vite 7 + Tailwind CSS v4 + inline SVG icons (`src/components/common/ChalkUiIcons.tsx`; `@phosphor-icons/react` is strictly Studio-only). Edge-injected `<script id="hwgh-bootstrap" type="application/json">` payload + dynamic meta tags (`<!--__EDGE_META__-->`), initial JS strictly budgeted (`<= 95 KiB` gzip-9, `<= 80 KiB` Brotli).
- **Private Creator Studio (`/studio`):** Lazy-loaded via `React.lazy` (`0 kB` in public initial chunks), protected by **Cloudflare Access JWT** (`CF_ACCESS_TEAM_DOMAIN` + `CF_ACCESS_AUD`, fail-closed in production across `/api/studio` and `/api/studio/*`). Includes drag-and-drop (`@dnd-kit`), 20-revision Publish/Rollback, root-level `/:slug` Shortlinks + 90-day Analytics, Avatar Sync & Live Widgets, Browser-side Canvas OG Baker (`/og.png`, `/og/work.png`), and Browser-side PDF Redaction Vault Baker (`pdfjs-dist` → flattened redacted/watermarked WebP pages in R2).
- **Edge API & Storage (`worker/`):** Hono on Cloudflare Workers (`@cloudflare/vite-plugin` + `cf` CLI Build Output v1):
  - **D1 (`DB`):** Published/draft site config, 20-revision history, root-level shortlinks (`/:slug`, e.g. `/gh`, `/ig`), first-party privacy-safe analytics, avatar sync state, and Vault document metadata (`migrations/0001_init.sql`).
  - **R2 (`MEDIA`):** Uploaded media, synced platform avatars, Studio-baked OG PNGs, and redacted Vault WebP pages (served via HMAC-signed short-lived `/api/vault/:id/page/:n` URLs).
  - **KV (`CACHE`):** Cached Spotify Now Playing / Top Track & GitHub snapshot widgets.
  - **Cron (`0 */6 * * *`):** Periodic avatar sync (`scheduled()` in `worker/index.ts`); Spotify/GitHub widgets refresh lazily on read with KV TTL.
- **Aesthetic & Compliance Posture:** 100% opaque matte slate chalkboard surfaces, zero glassmorphism/backdrop-blur, zero hardcoded hex/rgba in `src/components/`, WCAG AA+ contrast, semantic `<a href target="_blank" rel="noopener noreferrer me">` links, `>= 44×44px` touch targets, and 100% original pastel chalk artwork (zero Mojang/Microsoft assets).

---

## Local Development

Requires **Node.js `>= 22`**.

```bash
# 1. Install dependencies
npm ci

# 2. Apply D1 schema migration locally (persisted to .cloudflare/state for vite dev)
npm run db:migrate:local

# 3. Rebuild design tokens (whenever editing src/styles/design-tokens.json)
npm run tokens:build

# 4. Start local Vite + Cloudflare Workers dev server
npm run dev
```

### Verification Commands

Run in this exact order before pushing or releasing (`npm run build` must run before `architectureGuards.test.ts` so `.cloudflare/output/v1/workers/default/assets/` exists):

```bash
npm run typecheck
npm run build
npm run test:run
npx vitest run tests/architectureGuards.test.ts
npm audit --audit-level=high
```

### Scripts Reference

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite + Cloudflare Workers dev server |
| `npm run build` | Build production client & worker bundles |
| `npm run preview` | Preview built output locally |
| `npm run typecheck` | Run strict TypeScript checking across `src`, `shared`, `worker`, `tests` |
| `npm run test:run` | Run Vitest `unit` (jsdom) & `worker` (Miniflare) test suites |
| `npx vitest run tests/architectureGuards.test.ts` | Run the 5 static & built-bundle compliance guards |
| `npm run db:migrate:local` | Apply `migrations/` to local D1 in `.cloudflare/state` (shared with `npm run dev`) |
| `npm run tokens:build` | Compile `src/styles/design-tokens.json` to `src/styles/design-tokens.css` |
| `npm run deploy` | Deploy `.cloudflare/output/v1` Worker & assets via `cf deploy` |

---

## Cloudflare Provisioning Runbook

### 1. Create D1, R2, and KV Resources

```bash
npx wrangler login
npx wrangler d1 create howdidwegethere-db
npx wrangler r2 bucket create howdidwegethere-media
npx wrangler kv namespace create CACHE
```

Copy the real `database_id` (from `d1 create`) and `id` (from `kv namespace create`) into both:
- `cloudflare.config.ts` (`worker.env.DB`, `worker.env.CACHE`) — authoritative deploy configuration used by `cf deploy`
- `wrangler.jsonc` (`d1_databases[0].database_id`, `kv_namespaces[0].id`) — kept in sync for local `wrangler` migrations and Vitest Miniflare parity

Then apply the D1 schema migration to the remote database:

```bash
npx wrangler d1 migrations apply howdidwegethere-db --remote
```

### 2. Configure Worker Secrets

Set required and optional integration secrets via Wrangler:

```bash
# Required: HMAC signing secret for Vault WebP page URLs (use a 32+ byte random string)
npx wrangler secret put VAULT_HMAC_SECRET

# Optional: Live Widgets & Avatar Sync integrations
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put YOUTUBE_API_KEY
npx wrangler secret put META_GRAPH_TOKEN
npx wrangler secret put SPOTIFY_CLIENT_ID
npx wrangler secret put SPOTIFY_CLIENT_SECRET
npx wrangler secret put SPOTIFY_REFRESH_TOKEN
```

### 3. Configure Cloudflare Access (Zero Trust) for `/studio`

In **Cloudflare One → Zero Trust → Access → Applications**:

1. Create a **Self-hosted** application protecting:
   - `ths04.id.vn/studio`
   - `ths04.id.vn/studio/*`
   - `ths04.id.vn/api/studio`
   - `ths04.id.vn/api/studio/*`
2. Attach an **Allow** policy restricted to your owner email / identity provider (e.g., GitHub / Google / One-time PIN).
3. Copy your team domain (e.g., `<your-team>.cloudflareaccess.com`) and the application's **Application Audience (AUD) Tag**.
4. Configure production bindings in **`cloudflare.config.ts`** (the authoritative deploy config consumed by `cf deploy` / `.cloudflare/output/v1`), and keep **`wrangler.jsonc`** aligned for local/test parity:
   - `ENVIRONMENT: bindings.text('production')`
   - `SITE_URL: bindings.text('https://ths04.id.vn')`
   - `CF_ACCESS_TEAM_DOMAIN: bindings.text('<your-team>.cloudflareaccess.com')`
   - `CF_ACCESS_AUD: bindings.text('<application-aud-tag>')`

> **CRITICAL — Do not leave `ENVIRONMENT` set to `'development'` in `cloudflare.config.ts`:**
> - Leaving `ENVIRONMENT = 'development'` activates the local dev auth bypass (`dev@localhost`) in `worker/middleware/cfAccessAuth.ts`.
> - `cloudflare.config.ts` `bindings.text(...)` values are baked into the Build Output v1 manifest and **overwrite** manual edits made in the Cloudflare Dashboard on every `cf deploy`. Always commit production `ENVIRONMENT`, `CF_ACCESS_TEAM_DOMAIN`, and `CF_ACCESS_AUD` in `cloudflare.config.ts` before deploying.
> - **Fail-closed guarantee:** When `ENVIRONMENT === 'production'`, `worker/middleware/cfAccessAuth.ts` verifies the `Cf-Access-Jwt-Assertion` RS256 signature against Cloudflare Access JWKS (`iss`, `aud`, `exp`, `nbf`) on both `/api/studio` and `/api/studio/*`, rejecting unauthenticated or unauthorized requests with `401` / `403`.

### 4. GitHub Actions CI/CD Secrets

Add these repository secrets in **GitHub → Settings → Secrets and variables → Actions** for `.github/workflows/deploy-cloudflare.yml`:

- `CLOUDFLARE_API_TOKEN` (Workers Scripts Edit, D1 Edit, R2 Edit, KV Edit)
- `CLOUDFLARE_ACCOUNT_ID`

---

## Domain & DNS Coexistence (`ths04.id.vn`)

`ths04.id.vn` hosts multiple independent services on Cloudflare DNS. **Do not overwrite or proxy records owned by sibling projects.**

| Hostname / Route | DNS Record / Mechanism | Proxy Mode | Owner / Target |
| :--- | :--- | :---: | :--- |
| `ths04.id.vn` (`@`) | Cloudflare Workers Custom Domain (`ths04.id.vn`) — includes `/robots.txt`, `/sitemap.xml`, `/.well-known/security.txt` via Worker | Proxied (Orange) | **HowDidWeGetHere v3** |
| `www.ths04.id.vn/*` | Cloudflare Redirect Rule (`301` → `https://ths04.id.vn/$1`) + Worker fallback | Proxied (Orange) | Canonical apex redirect |
| `chronicles.ths04.id.vn` | `CNAME` → `cname.vercel-dns.com` | **DNS Only (Grey)** | **CatalystChronicles** (Vercel) |
| `island.ths04.id.vn` | `CNAME` → `ths04mdat.github.io` (GitHub Pages Custom Domain) | **DNS Only (Grey)** | **DynamicIsland Digital Twin** |
| `coral.ths04.id.vn` *(planned P2)* | Cloudflare Pages (static showcase, *Coral Current*) | Proxied (Orange) | **CoralWave Showcase** |
| `mail.ths04.id.vn` + `contact@ths04.id.vn` | `CNAME mail.oxmail.vn`, `MX gw.oxmail.vn`, `SPF`, `DKIM`, `DMARC` *(never enable CF Email Routing on apex)* | **DNS Only (Grey)** | **OxMail** |

---

## `2027-01-01` `.id.vn` Launch Checklist

1. **Domain & DNS:** Register/point `ths04.id.vn` nameservers to Cloudflare; verify `chronicles.ths04.id.vn` (`DNS Only`) and `MX`/`SPF`/`DKIM`/`DMARC` records remain intact.
2. **Cloudflare Bindings:** Confirm real `DB`, `MEDIA`, and `CACHE` IDs are committed in `cloudflare.config.ts` (`worker.env.DB`, `worker.env.CACHE`) & `wrangler.jsonc`, and `0001_init.sql` is applied remotely.
3. **Secrets & Access:** Verify `VAULT_HMAC_SECRET`, optional widget tokens, and `cloudflare.config.ts` production bindings (`ENVIRONMENT='production'`, `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`) are configured; test unauthenticated `GET /api/studio/health` returns `401`, and authenticated `/studio` succeeds via Access OTP/SSO.
4. **CI Verification & Deploy:** Merge/push to `main` and confirm `.github/workflows/deploy-cloudflare.yml` passes `typecheck`, `build`, `test:run`, `architectureGuards.test.ts`, `npm audit --audit-level=high`, and `npx cf deploy`.
5. **Studio First Publish:** Open `https://ths04.id.vn/studio`, review/customize Overworld & `/work` cards, bake & upload redacted Vault WebP pages (no raw PDF stored on cloud), and click **Publish** (which bakes `/og.png` & `/og/work.png` to R2 and records revision #1).
6. **Live Smoke Test:** Verify `https://ths04.id.vn/`, `https://ths04.id.vn/work`, `https://ths04.id.vn/og.png`, `https://ths04.id.vn/og/work.png`, `www.ths04.id.vn` 301 redirect, root-level shortlinks (`/:slug`, e.g. `/gh`, `/ig`), and `https://chronicles.ths04.id.vn` coexistence.

---

## Disclaimer

Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
