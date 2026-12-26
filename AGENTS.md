# HowDidWeGetHere — Project Rules

## Aesthetic Direction (*Nocturne Chalk*)
- **Nền tảng bắt buộc:** Chất liệu **nét vẽ phấn thủ công** + **màu phấn pastel trên nền tối lì (100% opaque matte)**, không dùng glassmorphism/blur hay màu neon chói.
- **Concept duy nhất của dự án:** `Minecraft` (*Torchlight Voxel*, 8/10 immersion on Overworld `/`, ~3/10 restrained craft on Crafting Bench `/work`). Giữ nhất quán từ bảng màu pastel, hình khối vuông vức đa chiều (chamfered voxel corners + hard stepped drop shadows), ẩn dụ UI (Hotbar, Status Effects, Portal Switch, Advancement Toasts), icon đến chuyển động đặt khối giòn — không pha tạp concept khác (`ToQGer`, `Nemo`, `Chemistry`).
- **Tương phản & Chữ:** Đạt WCAG AA trở lên (`>= 7.0:1` chữ chính & accent pastel, `>= 4.5:1` metadata, `>= 3.0:1` UI/icon). Ghép cặp `Patrick Hand` (display/mặt tiền `>= 18px`), `Be Vietnam Pro` (nội dung/UI/số liệu với `tabular-nums`) và `JetBrains Mono` (slot `1..9`, badge, shortlink slug); hỗ trợ đầy đủ dấu tiếng Việt và tiếng Đức khi bật i18n.
- **Kỹ thuật & Tiết chế:** Tạo cảm giác vẽ tay bằng vector sạch (đầu nét bo tròn, nét đứt/hở nhẹ, không filter nhiễu nặng trên icon nhỏ); bụi phấn `opacity <= 4.5%` chỉ đặt ở bề mặt lớn; tuân thủ luật **80% công năng quen thuộc / 20% kể chuyện mặt tiền**; 0 hardcoded `#hex`/`rgba(...)` và 0 `backdrop-filter`/`backdrop-blur` trong `src/components/`.
- **Minecraft IP Compliance:** 100% artwork phấn pastel gốc (không dùng texture, logo hay box art chính thức của Mojang/Microsoft), phi thương mại, luôn hiển thị disclaimer ở footer: `"Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft."`

## Hard Architectural Invariants
- **Public Initial JS Budget:** `/` và `/work` giữ `<= 95 kB` gzip (`<= 80 kB` Brotli); `/studio`, `qrcode`, `pdfjs-dist`, và charts lazy-load hoàn toàn (`0 kB` ở public initial load).
- **Cloudflare Free Tier (`10ms` CPU):** Không chạy WASM OG rasterizer hay WASM transcoding trong Worker/Cron; `/og.png` và `/og/work.png` bake trên Canvas ở `/studio` khi Publish và serve từ R2.
- **Security & Semantics:** Mọi external link dùng `<a href="..." target="_blank" rel="noopener noreferrer me">`; mọi touch target `>= 44×44px`; iframe media phải có `sandbox` + provider allowlist; xác thực `/studio` và `/api/studio/*` bằng Cloudflare Access JWT (fail closed); Vault PDF chỉ lưu trang WebP đã redact + watermark (không lưu PDF gốc trên cloud).
- **Language & Modularity:** Ngôn ngữ mặc định là English (`en`) Day 1 qua `src/i18n/en.json` (`vi.json`, `de.json` sẵn sàng). Không file `.tsx` nào vượt quá `400` dòng.

## Tài liệu tham chiếu
- Đặc tả thiết kế của dự án: `DESIGN.md`
- Đặc tả kiến trúc v3: `docs/superpowers/specs/2026-12-26-howdidwegethere-v3-design.md`
- Khi mở trong workspace tổng `d:\4_Projects`, tham chiếu thêm `../_shared/nocturne-chalk/foundation.md`, `../_shared/nocturne-chalk/concepts.md` và bộ skill tại `../.agents/skills/`.
