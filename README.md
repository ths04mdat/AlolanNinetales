# Alolan Ninetales Bio-Link — Buttercream Aurora Edition

Trang bio-link cá nhân tự chủ 100% của **Minh Đạt (`@mdat.ths04`)**, tái hiện trọn vẹn bố cục & nội dung của trang gốc trong bảng màu **Buttercream Aurora** (kem-vàng pastel kết hợp điểm nhấn Alolan Ninetales `#038` tinh tế), hoàn toàn **không có branding hay giới hạn của Linktree**.

## Tính năng chính

- **Toàn bộ dữ liệu gốc:** 3 sections (`🩵ˇsoziale Medien`, `💛ˇMusik`, `🩷ˇArbeitszimmer`), 16 links/playlists, 5 social icons, 283 followers breakdown, toàn bộ 17 ảnh/GIF được vendor sẵn trong `public/assets/media/`.
- **Mở khóa toàn bộ layout & display modes:**
  - **5 Header Styles:** `Classic`, `Hero`, `Banner`, `Cutout`, `Shape` (`lobe`, `squircle`, `arch`, `flower`, `hexagon`, `star`).
  - **7 Display Modes:** `Classic`, `Featured`, `Cards`, `Grid`, `Carousel`, `Profile`, `Single` (không giới hạn số lượng).
  - **Universal Content Catalog:** `Social / Website`, `Media` (Spotify/YouTube/SoundCloud/Vimeo/Apple Music/Figma/Maps/CodePen/Web iframe), `File` (PDF/audio/video/text preview + download), `Commerce`, `Contact` (1-click copy & `.vcf` vCard), `Events` (countdown & `.ics` calendar), `Text / Divider`.
- **Hidden Studio (PBKDF2-SHA256):** Ẩn sau biểu tượng ổ khóa nhỏ trong modal Alolan Ninetales ở góc trên bên trái. Khách truy cập công khai chỉ thấy giao diện sạch; bản nháp (`localStorage`) chỉ kích hoạt khi chủ sở hữu mở khóa.

---

## 1. Chạy & kiểm thử tại máy (Local Development)

Yêu cầu Node.js `>= 20` (khuyến nghị Node `22`).

```bash
# Cài dependencies
npm install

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

## 2. Triển khai tĩnh lên GitHub Pages (Static Deployment)

Repo đã tích hợp sẵn workflow GitHub Actions tại `.github/workflows/deploy.yml` với `BASE_PATH=./`, giúp toàn bộ asset `./assets/...` và mã QR hoạt động chuẩn trên cả custom domain (`/`) lẫn repository subpath (`https://<user>.github.io/<repo>/`).

1. Push code lên nhánh `main` trên GitHub.
2. Mở repo trên GitHub → vào **Settings → Pages**.
3. Tại mục **Build and deployment → Source**, chọn **GitHub Actions**.
4. GitHub Actions sẽ tự động chạy `npm run test:run`, `npm run build` và deploy thư mục `dist/` lên GitHub Pages mỗi lần bạn push vào `main` (hoặc bấm **Run workflow** thủ công).

---

## 3. Mật khẩu Studio & hướng dẫn đổi mật khẩu ngay

- **Cách mở Studio:** Bấm nút biểu tượng Alolan Ninetales ở **góc trên bên trái** (`About & Theme`) → bấm biểu tượng **ổ khóa nhỏ** ở góc dưới bên phải modal (`Unlock Studio`).
- **Mật khẩu khởi tạo mặc định:**

  ```text
  alolan-ninetales-038
  ```

> ⚠️ **Quan trọng:** Vì mã nguồn và file `src/data/profile.config.json` được host công khai trên GitHub Pages, hãy **đổi ngay mật khẩu này** trước khi publish trang công khai. Hệ thống chỉ lưu salt + hash PBKDF2-SHA256 (`100,000` vòng), tuyệt đối không lưu plaintext password.

### Cách A — Đổi trực tiếp trong Studio (không cần terminal)

1. Mở khóa Studio bằng mật khẩu hiện tại.
2. Chuyển sang tab **Theme & Password**.
3. Nhập mật khẩu mới tại mục **Change Studio Password** → bấm **Update Studio password**.
4. Sang tab **Export & Import** → bấm **Download `profile.config.json`** (hoặc bấm **Export JSON** trên thanh draft).
5. Ghi đè file tải về vào `src/data/profile.config.json`, commit và push lên GitHub.

### Cách B — Tạo hash bằng CLI

```bash
npm run studio:hash-password -- "mat-khau-moi-cua-ban"
```

Copy object JSON `{ "algorithm", "iterations", "salt", "hash" }` được in ra và thay thế vào trường `"studioAuth"` trong `src/data/profile.config.json`, sau đó commit và push.

---

## 4. Quy trình chỉnh sửa & xuất bản nội dung

1. Mở khóa Studio, chỉnh sửa trực tiếp link/section/header/display mode — mọi thay đổi được lưu tạm trong `localStorage` của trình duyệt (`Studio Draft · Unsaved to GitHub`) để bạn xem trước ngay trên trang.
2. Khi hài lòng, bấm **Download `profile.config.json`** (hoặc **Copy JSON**).
3. Thay thế nội dung file `src/data/profile.config.json` trong repo, rồi commit & push:

   ```bash
   git add src/data/profile.config.json
   git commit -m "chore: update bio-link profile config"
   git push origin main
   ```

4. Bấm **Lock Studio** bất cứ lúc nào để đưa tab hiện tại về đúng giao diện public sạch (bản nháp vẫn được giữ an toàn cho lần mở khóa sau hoặc cho tới khi bấm **Discard Draft**).

---

## 5. Thêm file đính kèm & media nội bộ (`public/assets/files/`)

Bạn có thể đính kèm bất kỳ định dạng file nào (`.pdf`, `.docx`, `.zip`, `.mp3`, `.mp4`, ảnh...) để trang tự host miễn phí trên GitHub Pages:

1. Copy file của bạn vào thư mục `public/assets/files/` (ví dụ: `public/assets/files/cv-minh-dat.pdf`).
2. Trong Studio (hoặc `src/data/profile.config.json`), đặt URL là đường dẫn tương đối `./assets/files/<ten-file>`:

   ```text
   ./assets/files/cv-minh-dat.pdf
   ```

3. Khi chọn file cục bộ trong Studio:
   - Ảnh raster nhỏ (`< 250 KB`) có thể nhúng trực tiếp hoặc dùng đường dẫn `./assets/files/...`.
   - File lớn (`>= 250 KB`) hoặc file tài liệu/nhạc/video/archive sẽ tự động dùng đường dẫn `./assets/files/<ten-file>` — chỉ cần copy file thật vào `public/assets/files/` trước khi `git push`.
