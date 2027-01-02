# TODO.md — Lộ trình Khai trương 48 giờ (`30/12/2026 → 01/01/2027`) & Cẩm nang Vận hành `ths04.id.vn`

> **Cập nhật lúc:** `02/01/2027` · **Đã LIVE tại `https://ths04.id.vn`**  
> **Nhánh hiện tại:** `main` · **Remote:** `origin` (`ths04mdat/HowDidWeGetHere`)  
> **Trạng thái hệ thống:** Đã vận hành production trên Cloudflare Workers (D1, R2, KV, Cloudflare Access), hoàn thiện giao diện *Pastel Chalk v2 — Pale Garden Sunset × Stained Glass*, bổ sung Worker routes `/robots.txt`, `/sitemap.xml`, `/.well-known/security.txt`, và đã tắt bản GitHub Pages v2 cũ.  
> **Trọng tâm vận hành hiện tại:** Push nhánh `main` (gồm `email-signature` + Worker SEO/security routes), nạp `GITHUB_TOKEN`, bấm Publish trong `/studio` để bake OG R2 & seed shortlinks, và bật Cloudflare Zone Redirect Rule `www.ths04.id.vn/* → https://ths04.id.vn/$1`.

---

## Tổng quan nhanh: Đã xong vs. Việc cần làm để lên sóng

| Hạng mục | Trạng thái | Ghi chú |
| :--- | :---: | :--- |
| Kiến trúc Full-Stack (Public `/`, `/work`, `/studio` 6 tab, Worker/D1/R2/KV/Cron, CI/CD) | **Xong** | Commit `69b50cb` trên `feat/howdidwegethere-v3` |
| Giao diện *Pastel Chalk v2* (Tranh nền Pale Garden phấn tay Desktop/Mobile, 8 sắc Stained Glass Panes, Item Frames, Blue Chalk Bossbar Easter Egg, HUD tim vàng + giáp xích + cá nhiệt đới + XP tuần `2026→2027`, Hotbar 10 ô `[F]` + `[1–9]` + Tooltip bám chuột, Âm thanh CC0, i18n `en/vi/de`) | **Xong** | Đã verify bằng mắt trên Chrome & 198/198 tests |
| Hạ tầng Cloudflare thật (D1, R2, KV, Access, Secrets, GitHub Actions Secrets) | **Xong** | Đã live trên `ths04.id.vn`; chỉ cần nạp thêm `GITHUB_TOKEN` secret nếu muốn hiện GitHub widget |
| SEO/Security Edge Routes (`/robots.txt`, `/sitemap.xml`, `/.well-known/security.txt`) & Tắt GH Pages cũ | **Xong** | Đã thêm Worker routes + tắt GitHub Pages cũ (`ths04mdat/HowDidWeGetHere`) |
| Seed shortlinks (`/gh`, `/ig`, `/cv`, `/chronicles`, `/island`, ...) & Bake OG R2 / Vault PDF trong `/studio` | **Cần làm (`P1`)** | Mở `https://ths04.id.vn/studio` để bấm Publish & tạo shortlinks |

---

## Lịch trình 48 giờ về đích (`30/12 → 01/01/2027`)

| Khung giờ | Mục tiêu chính | Thời lượng ước tính |
| :--- | :--- | :---: |
| **Chiều / Tối `30/12` (Hôm nay)** | **Giai đoạn 1:** Tạo tài nguyên Cloudflare (D1, R2, KV), cài Zero Trust Access, Secrets, cập nhật `cloudflare.config.ts` + `wrangler.jsonc`, gom sẵn link thật & PDF Vault | `~2 – 2.5 giờ` |
| **Ngày `31/12` (Ngày mai, trước tối)** | **Giai đoạn 2:** QA nhanh local (Desktop + Mobile), merge nhánh vào `main` → CI deploy → gắn DNS `ths04.id.vn` → mở `/studio` bake Vault & **First Publish** → Smoke Test | `~1.5 – 2 giờ` |
| **Đêm `31/12` → Sáng `01/01/2027`** | **Giai đoạn 3 (Launch 2027):** Kiểm chứng XP Bar tự nhảy **`2026 → 2027`**, test link preview Facebook/Discord/Zalo/Telegram, cập nhật bio toàn bộ MXH sang `https://ths04.id.vn` | `~20 – 30 phút` |

---

## GIAI ĐOẠN 1 (`30/12` — Hôm nay · `P0` Blocker): Hạ tầng Cloudflare, Bảo mật & Nội dung thật

### 1.1. Khởi tạo 3 tài nguyên Cloudflare thật (D1, R2, KV)

- [ ] Đăng nhập Wrangler và tạo D1, R2, KV:
  ```powershell
  npx wrangler login
  npx wrangler d1 create howdidwegethere-db
  npx wrangler r2 bucket create howdidwegethere-media
  npx wrangler kv namespace create CACHE
  ```
- [ ] Lưu lại **`database_id`** (D1) và **`id`** (KV) vừa tạo, rồi cập nhật **đồng bộ ở CẢ HAI file**:
  - [ ] `cloudflare.config.ts` → `worker.env.DB.id` và `worker.env.CACHE.id` *(file chính mà `cf deploy` dùng)*.
  - [ ] `wrangler.jsonc` → `d1_databases[0].database_id` và `kv_namespaces[0].id` *(dùng cho lệnh `wrangler d1 migrations`)*.
- [ ] Chạy migration khởi tạo bảng lên D1 remote thật:
  ```powershell
  npx wrangler d1 migrations apply howdidwegethere-db --remote
  ```
- [ ] Xác minh đủ 6 bảng (`site_configs`, `config_revisions`, `shortlinks`, `synced_avatars`, `vault_documents`, `analytics_events`):
  ```powershell
  npx wrangler d1 execute howdidwegethere-db --remote --command "SELECT name FROM sqlite_master WHERE type='table';"
  ```

### 1.2. Thiết lập Cloudflare Access (Zero Trust) cho `/studio`

- [ ] Vào **Cloudflare One → Zero Trust → Access → Applications → Add an application → Self-hosted**.
- [ ] Bảo vệ **đủ cả 4 đường dẫn** (để không lọt API nào ra công khai):
  - [ ] `ths04.id.vn/studio`
  - [ ] `ths04.id.vn/studio/*`
  - [ ] `ths04.id.vn/api/studio`
  - [ ] `ths04.id.vn/api/studio/*`
- [ ] Tạo policy **Allow** chỉ cho email / tài khoản của riêng bạn (GitHub / Google / One-time PIN).
- [ ] Lấy **Team Domain** (`<ten-team>.cloudflareaccess.com`) và **Application Audience (AUD) Tag**, rồi cập nhật trong **`cloudflare.config.ts`** (cùng đổi `ENVIRONMENT` sang `'production'`):
  ```ts
  ENVIRONMENT: bindings.text('production'),
  SITE_URL: bindings.text('https://ths04.id.vn'),
  CF_ACCESS_TEAM_DOMAIN: bindings.text('<ten-team>.cloudflareaccess.com'),
  CF_ACCESS_AUD: bindings.text('<application-aud-tag>'),
  ```
- [ ] Đồng bộ `vars.ENVIRONMENT = "production"` trong `wrangler.jsonc`.

  > **Cảnh báo bảo mật (`P0`):**
  > - Tuyệt đối **không** để `ENVIRONMENT = 'development'` khi deploy (nó mở chế độ bypass `dev@localhost` trong `worker/middleware/cfAccessAuth.ts`).
  > - CI `.github/workflows/deploy-cloudflare.yml` có bước tự động kiểm tra và **chặn deploy** nếu `ENVIRONMENT !== 'production'`, còn placeholder `0000...`, hoặc thiếu `CF_ACCESS_TEAM_DOMAIN` / `CF_ACCESS_AUD`.
  > - Giá trị `bindings.text(...)` trong `cloudflare.config.ts` sẽ ghi đè mọi sửa tay trên Cloudflare Dashboard ở mỗi lần `cf deploy`, nên luôn khai báo trong code (trừ Secrets).

### 1.3. Cài đặt Secrets (Worker + GitHub Actions)

- [ ] Tạo chuỗi ngẫu nhiên `>= 32` byte cho `VAULT_HMAC_SECRET` (PowerShell):
  ```powershell
  [Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
  ```
- [ ] Nạp Secrets vào Cloudflare Worker:
  ```powershell
  # BẮT BUỘC — ký URL ảnh WebP tạm thời cho View-Only Vault
  npx wrangler secret put VAULT_HMAC_SECRET

  # KHUYẾN NGHỊ — tránh giới hạn 60 req/giờ của GitHub Widget trên trang chủ
  npx wrangler secret put GITHUB_TOKEN

  # TÙY CHỌN — chỉ cần nếu muốn bật Live Spotify Now Playing & Avatar Sync sâu
  npx wrangler secret put SPOTIFY_CLIENT_ID
  npx wrangler secret put SPOTIFY_CLIENT_SECRET
  npx wrangler secret put SPOTIFY_REFRESH_TOKEN
  npx wrangler secret put YOUTUBE_API_KEY
  npx wrangler secret put META_GRAPH_TOKEN
  ```
- [ ] Thêm 2 Secrets vào GitHub repo **`ths04mdat/AlolanNinetales`** (**Settings → Secrets and variables → Actions**):
  - [ ] `CLOUDFLARE_API_TOKEN` *(quyền tối thiểu: Workers Scripts Edit, D1 Edit, R2 Edit, KV Edit)*.
  - [ ] `CLOUDFLARE_ACCOUNT_ID`.

### 1.4. Chuẩn bị nội dung thật trước khi Publish

- [ ] Rà soát nhanh danh sách link & mô tả trong `shared/seedConfig.ts` (hoặc ghi chú sẵn để sửa trực tiếp trong `/studio`):
  - [ ] **Hotbar 10 ô:** `[F]` *Undying Melody* (nhạc nền Pale Garden), `[1]` Instagram, `[2]` Facebook, `[3]` TikTok, `[4]` YouTube, `[5]` Locket (`https://locket.cam/mdat0409`), `[6]` Threads, `[7]` GitHub, `[8]` Email (`contact@ths04.id.vn`), `[9]` Copy link.
  - [ ] **Ender Chest (Social Cards):** Instagram, Facebook, TikTok, Locket, Threads, YouTube, Telegram, Reddit, X — kiểm tra handle còn hoạt động.
  - [ ] **Jukebox:** `bière`, 3 playlist Spotify, 1 playlist YouTube — kiểm tra không bị private/hỏng link.
  - [ ] **Crafting Table (Projects):** `Catalyst Chronicles`, `DynamicIsland for Android`, `CoralWave` *(lưu ý: hiện đang trỏ chung `https://github.com/ths04mdat`, nên thay bằng URL repo cụ thể nếu có)*, `TapAI`, `GitHub`.
  - [ ] **Bio & `/work`:** Kiểm tra lại dòng bio `en` / `vi` / `de`, `roleLine` và email `contact@ths04.id.vn` cho mùa tuyển dụng/thực tập 2027.
- [ ] Chuẩn bị sẵn file **PDF gốc** trên máy (chứng chỉ *Achievement Certificate (W16)* và/hoặc *CV 2027*) để vào `/studio → Work & Vault` che thông tin nhạy cảm (số điện thoại, địa chỉ, mã số cá nhân), đóng watermark và upload ảnh WebP lên R2.
- [ ] Lên danh sách các **shortlink** muốn tạo ngay khi mở Studio (vd: `/gh`, `/ig`, `/fb`, `/yt`, `/lk`, `/cv`, `/mail`).

---

## GIAI ĐOẠN 2 (`31/12` — Ngày mai · `P0` + `P1`): QA cuối, Deploy Production & First Publish

### 2.1. Kiểm tra lại toàn bộ cổng chất lượng tại máy local (10 phút)

- [ ] (Tùy chọn nếu muốn test Vault ở local) Tạo `.dev.vars` (đã nằm trong `.gitignore`, **tuyệt đối không commit**) chứa `VAULT_HMAC_SECRET=<chuoi-32-byte>`.
- [ ] Chạy đủ 5 lệnh kiểm chứng đúng thứ tự:
  ```powershell
  npm run typecheck
  npm run build
  npm run test:run
  npx vitest run tests/architectureGuards.test.ts
  npm audit --audit-level=high
  ```
- [ ] QA nhanh giao diện thực tế (Desktop `1440×900` & Mobile `390×844` trên **cả Chromium và Firefox** để kiểm chứng độ mượt cuộn & hiệu ứng lấp lánh WebRender):
  - [ ] **Nền Pale Garden:** Desktop & Mobile hiển thị mượt tranh phấn tay, không có vệt đen hay vỡ tỷ lệ.
  - [ ] **Blue Chalk Bossbar:** Tên Boss nằm gọn chính giữa (`Sovereign of the Pale Horizon` / `Grand Artificer of the Runes`), không bị cắt chữ; bấm vào tên Boss để kích hoạt Easter Egg chuyển `/` ↔ `/work` mượt và đồng bộ nút Back/Forward của trình duyệt.
  - [ ] **Stained Glass Panes & Item Frames:** 8 sắc kính màu + vạch phản chiếu 2 góc sắc nét; thẻ Featured Instagram khi hover phát sáng vàng hổ phách; toàn bộ icon header/chip/QR nằm gọn trong khung Item Frame gỗ sồi.
  - [ ] **Hotbar 10 ô + HUD:**
    - [ ] Tay trái `[F]` (Totem *Undying Melody*) bật/tắt nhạc nền Pale Garden; `[1–9]` đủ 9 vật phẩm vẽ phấn (ô `[5]` Netherite Spear mở `Locket`, ô `[9]` Firework copy link).
    - [ ] Hover chuột thấy **Tooltip Minecraft bám sát mũi chuột** (tên link in nghiêng + enchantments + chỉ số xanh lá).
    - [ ] Phím `1–9` / `F` chọn ô, `Enter` mở link, `Esc` bỏ chọn (không kích hoạt khi đang mở modal hoặc gõ input).
    - [ ] Đủ 10 giáp xích, 8 tim vàng, 10 tim đỏ, 10 cá nhiệt đới, thanh XP 18 vạch đang hiển thị `2026` (~98%).
  - [ ] **Card, Modal, A11y & Footer:** Thử mở 1 playlist Spotify (iframe có sandbox), thử tải `.vcf` ở thẻ Contact, thử mở **QR Code** trong Item Frame và **quét thử bằng camera điện thoại**, bật `prefers-reduced-motion: reduce` kiểm tra tắt hiệu ứng động, xác nhận dòng disclaimer Mojang đầy đủ ở chân trang.
  - [ ] **`/work` (tab ẩn danh):** Không bắn Advancement Toast khi vừa vào, nút `Email contact@ths04.id.vn` hiển thị dạng Stained Glass hổ phách pastel, không hiện Spotify widget, chỉ hiện nội dung `work` / `both`.

### 2.2. Merge vào `main` & Deploy tự động qua GitHub Actions

- [ ] Commit các thay đổi cấu hình Cloudflare (`cloudflare.config.ts`, `wrangler.jsonc`) và kiểm tra `git status` sạch sẽ:
  ```powershell
  git add cloudflare.config.ts wrangler.jsonc
  git commit -m "chore(deploy): configure production Cloudflare D1, KV, and Access bindings"
  ```
- [ ] Gộp `feat/howdidwegethere-v3` vào `main` và push lên `origin` để kích hoạt workflow **Deploy to Cloudflare**:
  ```powershell
  git checkout main
  git merge feat/howdidwegethere-v3
  git push origin main
  ```
- [ ] Theo dõi tab **Actions** trên GitHub cho tới khi cả 2 job **`verify`** và **`deploy`** chuyển xanh hoàn toàn.

### 2.3. Gắn Domain `ths04.id.vn` & Quy tắc chung sống DNS (`P0`)

- [ ] Trong **Cloudflare Dashboard → Workers & Pages → `howdidwegethere` → Settings → Domains & Routes**, thêm Custom Domain **`ths04.id.vn`** (Proxied / Mây cam).
- [ ] Tạo **Redirect Rule (`301`)**: `www.ths04.id.vn/*` → `https://ths04.id.vn/$1` (Proxied / Mây cam).
- [ ] **KIỂM TRA CHÉO DNS — TUYỆT ĐỐI KHÔNG ĐỤNG HOẶC BẬT MÂY CAM CHO:**
  - [ ] `chronicles.ths04.id.vn` → `CNAME` `cname.vercel-dns.com` (**DNS Only / Mây xám**) — *CatalystChronicles*.
  - [ ] Các bản ghi `MX`, `TXT` (`SPF`, `DKIM`, `DMARC`) của `contact@ths04.id.vn` (**DNS Only / Mây xám**) — *Hệ thống email riêng*.

### 2.4. First Publish trên `/studio` & Smoke Test Production (`P0`)

- [ ] **Test bảo mật Fail-Closed trước tiên:** Mở tab ẩn danh gọi `https://ths04.id.vn/api/studio/health` → bắt buộc bị Cloudflare Access chặn hoặc trả **`401`/`403`**, **tuyệt đối không** trả `{ ok: true }`.
- [ ] Truy cập `https://ths04.id.vn/studio`, đăng nhập qua Cloudflare Access:
  - [ ] **Tab `Links` & `Appearance`:** Rà soát nội dung cuối, bật thêm ngôn ngữ `VI` / `DE` nếu muốn người xem tự đổi ngôn ngữ trên thanh trên cùng/chân trang.
  - [ ] **Tab `Work & Vault`:** Tải file PDF thật vào `VaultRedactionCanvas` → bôi đen vùng nhạy cảm → nhập watermark → **Bake & Upload** → gắn đúng `vaultDocId` vào thẻ *Achievement Certificate (W16)* (hoặc tạo thêm thẻ *CV 2027*).
  - [ ] **Tab `Shortlinks & Analytics`:** Tạo các shortlink mong muốn (`/gh`, `/ig`, `/cv`, ...).
  - [ ] **Tab `Publish`:** Kiểm tra Diff → bấm **Publish** (tạo Revision #1 và tự động bake `/og.png`, `/og/work.png` lưu vào R2).
- [ ] **Smoke Test toàn bộ endpoint sống:**
  - [ ] `https://ths04.id.vn/` (HTTP 200, tải nhanh, 0 lỗi Console)
  - [ ] `https://ths04.id.vn/work` (HTTP 200, meta riêng cho `/work`)
  - [ ] `https://ths04.id.vn/og.png` & `https://ths04.id.vn/og/work.png` *(mở xem trực tiếp: kiểm tra chữ **`Minh Đạt`** có đủ dấu tiếng Việt, không bị cắt chữ)*
  - [ ] `https://www.ths04.id.vn` → chuyển hướng `301` sang `https://ths04.id.vn`
  - [ ] Mở thử 1 shortlink vừa tạo (vd `https://ths04.id.vn/gh`) → redirect `302` đúng đích & tăng số liệu ở Analytics
  - [ ] `https://ths04.id.vn/media/vault/test` → bắt buộc trả **`403 Forbidden`**
  - [ ] Mở thẻ Vault trên `/work` → hiển thị rõ ảnh WebP có watermark, không có link tải PDF gốc
  - [ ] **Kiểm tra chung sống:** `https://chronicles.ths04.id.vn` vẫn vào bình thường; gửi thử 1 email tới `contact@ths04.id.vn` vẫn nhận bình thường.
- [ ] Chạy **Lighthouse** (tab ẩn danh, cả Mobile & Desktop) cho `/` và `/work` kiểm tra Performance / Accessibility / Best Practices / SEO.

---

## GIAI ĐOẠN 3 (`01/01/2027` — Khai trương Năm mới!): Rollover `2027` & Công bố

- [ ] **Khoảnh khắc `00:00 01/01/2027` — Kiểm chứng XP Bar tự động chuyển năm:**
  - [ ] Mở `https://ths04.id.vn/` và kiểm tra thanh XP tự động nhảy từ **`2026` (~98%)** sang **`2027` (Tuần 1/52, ~2%)** mà không cần sửa code hay deploy lại!
  - [ ] *(Mẹo lưu niệm)* Chụp 1 tấm ảnh màn hình lúc cuối `31/12/2026` và 1 tấm đầu `01/01/2027` để kỷ niệm bản v3 ra mắt.
- [ ] **Kiểm tra Link Preview khi chia sẻ thật:** Dán `https://ths04.id.vn` và `https://ths04.id.vn/work` vào OpenGraph.xyz / Discord / Facebook Sharing Debugger / Telegram / Zalo để làm mới cache ảnh `/og.png` và `/og/work.png`.
- [ ] **Cập nhật Bio toàn bộ nền tảng:** Gắn `https://ths04.id.vn` (và `https://ths04.id.vn/work` cho CV / LinkedIn / GitHub) lên Instagram, Facebook, TikTok, Threads, YouTube, X, GitHub.
- [ ] **Sao lưu mốc Release #1:** Vào `/studio → Publish` bấm **Export JSON** lưu 1 bản dự phòng cục bộ cho cấu hình đầu năm 2027.

---

## Watchlist thực tế cần lưu ý khi vận hành (đã loại bỏ các mục đã sửa xong)

- [ ] **Font tiếng Việt trên Canvas OG Baker (`src/lib/ogCanvasRenderer.ts`):** Khi bấm Publish lần đầu ở trình duyệt, mở trực tiếp `/og.png` & `/og/work.png` để xác nhận `Patrick Hand` và `Be Vietnam Pro` đã load xong trước khi vẽ Canvas (tránh rơi về font hệ thống trên chữ `Minh Đạt`).
- [ ] **Vault seed `achievement-w16`:** Trước khi bạn bake & upload PDF thật trong `/studio → Work & Vault`, bấm vào thẻ này sẽ báo không tìm thấy tài liệu (`404`). Nhớ upload ngay ở bước First Publish hoặc tạm tắt thẻ nếu chưa sẵn file PDF.
- [ ] **Avatar Sync bên thứ ba (`unavatar.io`):** Một số mạng xã hội (Instagram/Facebook/TikTok/Threads/X) thỉnh thoảng rate-limit `unavatar.io` khiến trạng thái sync báo `stale` — khi đó hệ thống tự giữ ảnh local cực nhẹ trong `public/assets/media/` (`2–84 KB`) nên giao diện công khai không bị ảnh hưởng.
- [ ] **GitHub Widget rate-limit:** Nên đặt `GITHUB_TOKEN` trong Worker Secrets để tránh chạm trần 60 req/giờ của GitHub API công khai (khi lỗi widget cache âm `120s` và tự ẩn gọn gàng).
- [ ] **Phiên Cloudflare Access hết hạn khi đang mở `/studio`:** Nếu mở Studio lâu rồi bấm lưu gặp 302/401, tải lại trang để Access cấp phiên mới (nháp đã autosave trước đó vẫn an toàn trong D1).
- [ ] **Tránh chạy `npm run deploy` tay trên máy local:** Luôn ưu tiên push lên `main` để GitHub Actions chạy đủ `verify` + kiểm tra production config trước khi `cf deploy`.

---

## Vận hành định kỳ & Roadmap `2027` (`P2`)

### Bảo trì nhẹ hàng tháng
- [ ] Xem Analytics 30/90 ngày trong `/studio → Shortlinks & Analytics`, sắp lại thứ tự link hiệu quả nhất lên đầu hoặc lên Hotbar.
- [ ] Backup D1 remote định kỳ mỗi tháng + Export JSON sau mỗi lần sửa lớn:
  ```powershell
  npx wrangler d1 export howdidwegethere-db --remote --output="backup-d1-$(Get-Date -Format 'yyyy-MM-dd').sql"
  ```
- [ ] Theo dõi hạn mức Cloudflare Free Tier (Workers, D1, R2, KV, Cron `0 */6 * * *`) và chạy `npm audit --audit-level=high` định kỳ.

### Ý tưởng nâng cấp sau Tết / `v3.1+` (khi cần làm cùng AI)
- [ ] **Đồng bộ lại `DESIGN.md`:** Ghi nhận đầy đủ các tinh chỉnh mới nhất (Blue Chalk Bossbar Easter Egg, 8 sắc Stained Glass Panes, 10-slot Hotbar + Left-Hand `[F]` Totem + Cursor-tip Tooltip) để tài liệu thiết kế khớp 100% mã nguồn.
- [ ] **Advancement bí mật *"How Did We Get Here?"*:** Mở khóa thông báo đặc biệt khi người xem tương tác đủ bộ trên `/` (vẫn tắt tuyệt đối trên `/work`).
- [ ] **Playwright E2E + Visual Regression (Chromium + Firefox):** Tự chụp ảnh & kiểm chứng độ mượt cuộn Desktop/Mobile trên cả Chromium lẫn Firefox ở CI mỗi lần sửa UI để chống lệch layout, cắt chữ hay thoái lui hiệu năng Gecko/WebRender.
- [ ] **Đổi mùa / Biome theo dịp lễ:** Thêm preset theo mùa (vd: *Pale Garden Spring* / *Snowy Taiga*) ngay trong Studio mà vẫn giữ trọn 5 rào chắn WCAG & bundle `<= 80 KiB` Brotli.

---

### Mẫu Báo Cáo Lỗi nhanh (Copy-Paste khi cần AI xử lý)

```markdown
### Bug Report: [Tên lỗi ngắn gọn]
- **Môi trường:** `Production (ths04.id.vn)` / `Local` · **Trang:** `/` | `/work` | `/studio`
- **Thiết bị & trình duyệt:** (vd: iPhone · Safari / Windows · Chrome 1440×900)
- **Tái hiện:** 1. ... → 2. ... → 3. ...
- **Thực tế vs. Mong đợi:** ...
- **Bằng chứng:** Lỗi Console / Network (URL + HTTP Status) hoặc ảnh chụp màn hình (`npx wrangler tail howdidwegethere` nếu là lỗi Worker)
```

---

> *Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.*
