# ToQGer Rainbow Line — Pastel Express Bio-Link

Trang bio-link cá nhân tự chủ 100% của **Minh Đạt (`@mdat.ths04`)**, được thiết kế lại hoàn toàn theo concept **Super Sentai #36 · Ressha Sentai ToQGer (*Rainbow Line · Pastel Express*)**, giữ tông **pastel kem-vàng (`pastel kem-vàng`, ≥85%)** làm chủ đạo kết hợp điểm nhấn 7 màu pastel lặp chu kỳ (đỏ - lam - vàng - lục - hồng - cam - tím), thay thế toàn bộ SVG vẽ tay bằng bộ minh họa phẳng phong cách Canva/Freepik sắc nét và hoàn toàn **không có branding hay giới hạn của Linktree**.

## Tính năng chính

- **Toàn bộ dữ liệu thật được bảo toàn nguyên vẹn:** 3 ga/tuyến (`LINE 01 · Soziale Medien`, `LINE 02 · Musik Express`, `LINE 03 · Arbeitszimmer Depot`), toàn bộ 16 links/playlists thật, 5 social icons, 283 followers breakdown và 17 ảnh/GIF thật trong `public/assets/media/`.
- **Hệ thống Design System 3 tầng (W3C DTCG):** `Primitive → Semantic → Component` quản lý tập trung tại `src/styles/design-tokens.json` và biên dịch tự động ra `src/styles/design-tokens.css`, kết hợp font `Plus Jakarta Sans` + `IBM Plex Sans` + `JetBrains Mono`.
- **Đội hình 10 tàu Super Sentai Ressha & Bộ chọn trực quan trong Studio (`ResshaPicker`):**
  - Ảnh thumbnail thật của người dùng luôn được ưu tiên giữ nguyên.
  - Các link **chưa có ảnh thumbnail** (như `GitHub`, `My best Achievement` hoặc link mới thêm) sẽ tự động hiển thị minh họa tàu hỏa pastel mềm mại theo đúng phong cách Canva/Freepik.
  - Trong **Rainbow Line Studio**, chủ sở hữu có thể chọn bất kỳ tàu nào trong **10 mẫu tàu** thuộc 3 nhóm (**Steam**: `Red Steam`, `Hyper Gold`; **Electric**: `Blue Bullet`, `Yellow Local`, `Green Bullet`, `Pink Scenic`; **Support**: `Build Crane`, `Diesel Depot`, `Fire Rescue`, `Shield Patrol`), chọn `Auto (Default)` hoặc `Icon only`, và chuyển đổi 1 chạm `"Use Ressha instead"` nếu muốn thay ảnh custom bằng tàu.
- **Minh họa & nhận diện đồng bộ:** Tranh nền đoàn tàu hơi nước & tàu cao tốc hai bên desktop (`>= 960px`) kết hợp nhiều lớp ảnh chìm nhà ga & đội tàu Ressha trên nền kem chấm bi, nhà ga lớn ToQGer (Grand Terminal) phía sau avatar, dải phân cách đoàn tàu mini ở footer, hiệu ứng hơi nước & tia sáng nhẹ (`Imagination Steam`, tôn trọng `prefers-reduced-motion`), bộ PNG favicons hình **Red Ressha** và ảnh preview mạng xã hội `1200×630` mang dấu ấn `LINE #36 · TOQGER` (`public/assets/toqger/og-thumbnail.png`).
- **Mở khóa toàn bộ layout & display modes:**
  - **5 Header Styles:** `Classic`, `Hero`, `Banner`, `Cutout`, `Shape` (`lobe`, `squircle`, `arch`, `flower`, `hexagon`, `star`).
  - **4 Collection Layouts + Station Badges (chu kỳ 7 màu pastel):** `List`, `Grid`, `Carousel`, `Showcase`, các nhãn `LINE 01`, `LINE 02`, ... tự động lặp theo chu kỳ **7 màu pastel đỏ - lam - vàng - lục - hồng - cam - tím** (có thể tùy chỉnh mã tuyến & màu tuyến trong Studio), hỗ trợ kéo-thả (drag-and-drop) và chuyển collection bằng dropdown.
  - **7 Display Modes:** `Classic`, `Featured`, `Cards`, `Grid`, `Carousel`, `Profile`, `Single`.
  - **Universal Content Catalog:** `Social / Website`, `Media` (Spotify/YouTube/SoundCloud/Vimeo/Apple Music/Figma/Maps/CodePen/Web iframe), `File` (PDF/audio/video/text preview + download), `Commerce`, `Contact` (1-click copy & `.vcf` vCard), `Events` (countdown & `.ics` calendar), `Text / Rainbow Line Divider`.
- **Confirmed-Connected Avatar Import & Live Auto-Sync:** Đồng bộ tự động avatar & follower count khi tải trang và qua GitHub Actions (`npm run sync:profiles` → `public/assets/live-sync.json`), luôn fallback an toàn về asset local.
- **Hidden Rainbow Line Studio (PBKDF2-SHA256):** Ẩn sau biểu tượng ổ khóa nhỏ trong modal **Rainbow Line · Express #36** ở góc trên bên trái. Bản nháp (`localStorage`) chỉ kích hoạt khi chủ sở hữu mở khóa.

---

## 1. Chạy, biên dịch Design Tokens & kiểm thử tại máy

Yêu cầu Node.js `>= 20` (khuyến nghị Node `22`).

```bash
# Cài dependencies
npm install

# Biên dịch lại Design Tokens (khi chỉnh sửa src/styles/design-tokens.json)
node .agents/skills/design-system/scripts/generate-tokens.cjs --config src/styles/design-tokens.json -o src/styles/design-tokens.css

# Chạy dev server
npm run dev

# Chạy toàn bộ unit + integration tests
npm run test:run

# Kiểm tra TypeScript
npm run typecheck

# Build bản production tĩnh (output vào dist/)
npm run build
```

---

## 2. Triển khai tĩnh lên GitHub Pages (an toàn khi đổi tên Repo)

Repo đã tích hợp sẵn workflow GitHub Actions tại `.github/workflows/deploy.yml` với:
- `BASE_PATH=./` giúp toàn bộ asset `./assets/...`, favicon và mã QR hoạt động chuẩn trên cả custom domain (`/`) lẫn repository subpath (`https://<user>.github.io/<repo>/`).
- `SITE_URL` tự động suy ra từ `vars.SITE_URL` hoặc `https://${{ github.repository_owner }}.github.io/${{ github.event.repository.name }}/` lúc build để chèn URL tuyệt đối cho thẻ `og:image` / `twitter:image` (`assets/toqger/og-thumbnail.png`). Khi bạn đổi tên repository sau này, ảnh preview chia sẻ mạng xã hội vẫn tự động trỏ đúng URL mới mà không cần sửa tay mã nguồn (khi build cục bộ không truyền `SITE_URL`, mặc định dùng `https://ths04mdat.github.io/AlolanNinetales/`).

Các bước bật GitHub Pages:
1. Push code lên nhánh `main` trên GitHub.
2. Mở repo trên GitHub → vào **Settings → Pages**.
3. Tại mục **Build and deployment → Source**, chọn **GitHub Actions**.
4. GitHub Actions sẽ tự động chạy `npm run test:run`, `npm run build` và deploy thư mục `dist/` mỗi lần push vào `main`.

---

## 3. Mở khóa Rainbow Line Studio & đổi mật khẩu

- **Cách mở Studio:** Bấm nút biểu tượng Red Ressha ở **góc trên bên trái** (`About & Theme`) → trong modal **Rainbow Line · Express #36**, bấm biểu tượng **ổ khóa nhỏ** ở góc dưới bên phải (`Unlock Studio`).
- **Thông tin xác thực hiện có:** Toàn bộ cấu hình `studioAuth` (salt + hash PBKDF2-SHA256 `100,000` vòng) trong `src/data/profile.config.json` được **giữ nguyên hoàn toàn** từ trước, không lưu plaintext password.

### Cách A — Đổi mật khẩu trực tiếp trong Studio

1. Mở khóa **Rainbow Line Studio** bằng mật khẩu hiện tại.
2. Chuyển sang tab **Theme & Password · Sync**.
3. Nhập mật khẩu mới tại mục **Change Studio Password** → bấm **Update Studio password**.
4. Sang tab **Export & Import** → bấm **Download `profile.config.json`** (hoặc **Export JSON** trên thanh draft).
5. Ghi đè file tải về vào `src/data/profile.config.json`, commit và push lên GitHub.

### Cách B — Tạo hash bằng CLI

```bash
npm run studio:hash-password -- "mat-khau-moi-cua-ban"
```

Copy object JSON `{ "algorithm", "iterations", "salt", "hash" }` được in ra và thay thế vào trường `"studioAuth"` trong `src/data/profile.config.json`, sau đó commit và push.

---

## 4. Quy trình chỉnh sửa, chọn tàu Ressha & xuất bản nội dung

1. Mở khóa **Rainbow Line Studio**, chỉnh sửa trực tiếp link, mã/màu tuyến ga (`Line code` / `Line color`), header style, display mode hoặc mở từng link để chọn tàu minh họa trong **ToQGer Ressha Thumbnail** (`All / Steam / Electric / Support`).
2. Mọi thay đổi được lưu tạm trong `localStorage` (`Studio Draft · Unsaved to GitHub`) để xem trước ngay trên trang.
3. Khi hài lòng, bấm **Download `profile.config.json`** (hoặc **Copy JSON**), thay thế `src/data/profile.config.json`, rồi commit & push:

   ```bash
   git add src/data/profile.config.json
   git commit -m "chore: update bio-link profile config"
   git push origin main
   ```

4. Bấm **Lock Studio** bất cứ lúc nào để đưa tab hiện tại về đúng giao diện public sạch.

---

## 5. Thêm file đính kèm & media nội bộ (`public/assets/files/`)

Bạn có thể đính kèm bất kỳ định dạng file nào (`.pdf`, `.docx`, `.zip`, `.mp3`, `.mp4`, ảnh...) để trang tự host miễn phí trên GitHub Pages:

1. Copy file của bạn vào thư mục `public/assets/files/` (ví dụ: `public/assets/files/cv-minh-dat.pdf`).
2. Trong Studio (hoặc `src/data/profile.config.json`), đặt URL là đường dẫn tương đối `./assets/files/<ten-file>`.
3. Khi chọn file cục bộ trong Studio:
   - Ảnh raster nhỏ (`< 250 KB`) có thể nhúng trực tiếp hoặc dùng đường dẫn `./assets/files/...`.
   - File lớn (`>= 250 KB`) hoặc file tài liệu/nhạc/video/archive sẽ tự động dùng đường dẫn `./assets/files/<ten-file>` — chỉ cần copy file thật vào `public/assets/files/` trước khi `git push`.

---

## 6. Đồng bộ Avatar & Followers tự động (Hybrid Static Sync)

1. **Trong trình duyệt khi tải/refresh trang:** Tự động làm mới các endpoint mở CORS (`api.github.com`, `reddit.com/.../about.json`, `unavatar.io`) kết hợp đọc file snapshot `./assets/live-sync.json` và **Custom Live Sync Endpoint URL** tùy chọn (cấu hình trong Studio → tab **Theme & Password · Sync**).
2. **Qua GitHub Actions định kỳ (`.github/workflows/sync-profiles.yml`):** Chạy mỗi 6 giờ (hoặc **Run workflow** thủ công) bằng `npm run sync:profiles` để cập nhật `public/assets/live-sync.json`.
