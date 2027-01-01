# HowDidWeGetHere — Project Rules

## Aesthetic Direction (*Pastel Chalk* v2 — *Pale Garden Sunset × Stained Glass*)
- **Nền tảng bắt buộc:** Chất liệu **4 nét vẽ phấn thủ công** (*plump outline · rough broken stroke · sideways shading · stippled dabs*) đặt trên tranh nền **Pale Garden Biome lúc Hoàng hôn** (rừng Pale Oak xám bạc rủ rêu, **Creaking Hearts** ánh hổ phách ấm, **Soul Lanterns** xanh cyan huyền bí, hoa **Blue Orchid** thưa dịu) với chiều sâu 3 trục `X–Y–Z` — **tuyệt đối không dùng nền bảng đen `#000000` / `#12151B`**.
- **Concept duy nhất của dự án:** `Minecraft` (*Pastel Chalk Overworld* — đầy sức sống trên `/`, êm dịu thanh lịch trên `/work`, đồng bộ giấy bạch dương ấm trên `/studio`). Thẻ nội dung dùng chất liệu **Minecraft Stained Glass** bán trong suốt (`backdrop-filter: blur(...)` theo biến token, có dự phòng `@supports not` và `prefers-reduced-transparency`), vạch phản chiếu chéo góc kính, viền phấn 9-slice SVG tối ưu 60fps, khung **Oak Item Frame**, thanh **9-Slot Floating HUD** (Giáp + Máu + Thức ăn + Thanh XP + 9 ô Hotbar phím `1..9`), thông báo **Advancement Made!**, và kho **âm thanh CC0 + embed OST chính chủ**. Không pha tạp concept khác (`ToQGer`, `Nemo`, `Chemistry`).
- **Tương phản & Chữ:** Đạt WCAG 2.1 AA trở lên trên nền kính trộn alpha thực tế (`>= 10.5:1` chữ chính, `>= 5.1:1` chữ nhấn & metadata, `>= 3.4:1` viền UI). Ghép cặp `Patrick Hand` (display `>= 18px`), `Be Vietnam Pro` (nội dung/UI/số liệu với `tabular-nums`) và `JetBrains Mono` (slot `1..9`, badge, shortlink slug); hỗ trợ đầy đủ EN/VI/DE.
- **Kỹ thuật & Tiết chế:** 0 hardcoded `#hex`/`rgba(...)` trong `src/components/`; hạt giấy phấn `opacity <= 4.5%`; cô lập token cực tính riêng cho `--modal-scrim`, `--qr-bg`/`--qr-fg`, `--redaction-fill`; tuân thủ luật **80% công năng Linktree quen thuộc / 20% kể chuyện Minecraft mặt tiền**; tôn trọng `prefers-reduced-motion` (tắt hiệu ứng động nhưng vẫn hiển thị tĩnh thông báo Toast).
- **Minecraft IP Compliance:** 100% artwork phấn pastel gốc và âm thanh tự host 100% CC0 / Public Domain (kèm tùy chọn phát OST chính chủ qua Spotify/YouTube embed hợp pháp), phi thương mại, luôn hiển thị disclaimer ở footer: `"Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft."`

## Hard Architectural Invariants
- **Public Initial JS Budget:** `/` và `/work` giữ `<= 95 kB` gzip (`<= 80 kB` Brotli); `/studio`, `qrcode`, `pdfjs-dist`, các thẻ phụ hiếm gặp, soundscape engine và charts lazy-load hoàn toàn (`0 kB` ở public initial load).
- **Cloudflare Free Tier (`10ms` CPU):** Không chạy WASM OG rasterizer hay WASM transcoding trong Worker/Cron; `/og.png` và `/og/work.png` bake trên Canvas ở `/studio` khi Publish và serve từ R2.
- **Security & Semantics:** Mọi external link dùng `<a href="..." target="_blank" rel="noopener noreferrer me">`; mọi touch target `>= 44×44px`; iframe media phải có `sandbox` + provider allowlist; xác thực `/studio` và `/api/studio/*` bằng Cloudflare Access JWT (fail closed); Vault PDF chỉ lưu trang WebP đã redact + watermark (không lưu PDF gốc trên cloud).
- **Language & Modularity:** Ngôn ngữ mặc định là English (`en`) Day 1 qua `src/i18n/en.json` (`vi.json`, `de.json` đồng bộ toàn bộ public UI). Không file `.tsx` nào vượt quá `400` dòng.
- **Firefox / Gecko (WebRender) 60fps Performance Standard *(Bắt buộc cho mọi kế hoạch sau này)*:**
  - Mọi `@keyframes` chỉ được phép animate thuộc tính GPU-composited (`transform`, `opacity`); **tuyệt đối cấm** animate `background-position`, `box-shadow`, hoặc `filter` trên các hiệu ứng lấp lánh / glow lặp vô hạn (dùng lớp mặt nạ cố định + phần tử con `translate3d(...)` thay cho `background-position`).
  - Không dùng bộ lọc SVG `<feTurbulence>` lát nền lặp trên từng thẻ nội dung (dùng họa tiết chấm phấn SVG nhẹ).
  - Không tạo bão invalidation `backdrop-filter` khi cuộn trên Firefox: duy trì khối `@supports (-moz-appearance: none)` bỏ `backdrop-filter` trên các thẻ cuộn (giữ bề mặt kính màu pastel độ mờ `~91%` và chỉ giữ `backdrop-filter` nhẹ cho thanh HUD/Toast/Jukebox cố định), đồng thời bỏ scroll-parallax dịch chuyển nền cố định trên Gecko.
  - Luôn kiểm thử trực tiếp cuộn trang & hiệu ứng lấp lánh trên **cả Chromium lẫn Firefox** trong mọi kế hoạch tính năng giao diện mới.

## Tài liệu tham chiếu
- Đặc tả thiết kế của dự án: `DESIGN.md`
- Đặc tả kiến trúc v3: `docs/superpowers/specs/2026-12-26-howdidwegethere-v3-design.md`
- Khi mở trong workspace tổng `d:\4_Projects`, tham chiếu thêm `../_shared/pastel-chalk/foundation.md`, `../_shared/pastel-chalk/concepts.md` và bộ skill tại `../.agents/skills/`.
