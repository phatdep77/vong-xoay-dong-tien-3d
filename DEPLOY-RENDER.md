# 🚀 Hướng Dẫn Đưa "Vòng Xoáy Đồng Tiền 3D" Lên Render.com (Chạy Tự Động 24/7 — Miễn Phí 0đ)

Sau khi làm xong 3 bước dưới đây (mất khoảng 5 phút, làm đúng 1 lần duy nhất), Phát sẽ có **1 đường link HTTPS cố định vĩnh viễn** (ví dụ `https://vong-xoay-dong-tien-3d.onrender.com`). Tắt máy tính đi ngủ thì sếp ở Hà Nội hay em ở Mỹ vẫn bấm link vào chơi bình thường!

---

## Bước 1: Đưa code lên GitHub (Không cần cài Git)

1. Đăng nhập vào [GitHub](https://github.com) (tạo tài khoản miễn phí nếu chưa có).
2. Bấm dấu **+** góc trên bên phải → chọn **New repository** (`https://github.com/new`):
   - **Repository name:** `vong-xoay-dong-tien-3d`
   - Chọn **Public** (hoặc Private đều được) → bấm **Create repository**.
3. Ở trang vừa tạo, bấm dòng chữ xanh **uploading an existing file**.
4. Mở thư mục dự án trên máy:
   `C:\Users\ADMIN\.gemini\antigravity\scratch\vong-xoay-dong-tien-online`
5. Bôi đen **TẤT CẢ các file và thư mục** bên trong (`client`, `server`, `shared`, `legacy`, `supabase`, `test`, `package.json`, `render.yaml`, `.gitignore`, `README.md`...) **NHƯNG CHỪA THƯ MỤC `node_modules` RA** *(cách nhanh: bấm `Ctrl + A` rồi giữ phím `Ctrl` click chuột trái vào `node_modules` để bỏ chọn nó)* → kéo thả vào trang GitHub → đợi tải lên xong thì bấm **Commit changes**.

*(Nếu sau này máy có cài `git`, chỉ cần chạy 4 lệnh: `git init`, `git add .`, `git commit -m "init"`, `git push` — file `.gitignore` đã tự loại trừ `node_modules` sẵn rồi.)*

---

## Bước 2: Kết nối GitHub với Render.com

1. Truy cập [render.com](https://render.com) → bấm **Get Started for Free** → chọn **Sign in with GitHub**.
2. Bấm nút **New +** góc trên bên phải → chọn **Blueprint** *(khuyên dùng — Render sẽ tự đọc file `render.yaml` đã cấu hình sẵn vùng **Singapore** và gói **Free**)*:
   - Chọn repo `vong-xoay-dong-tien-3d` vừa tạo → bấm **Connect** → bấm **Apply**.
   - *(Hoặc nếu chọn **Web Service**: Build Command = `npm install`, Start Command = `npm start`, Region = `Singapore`, Instance Type = `Free`.)*
3. Đợi khoảng **1–2 phút** để Render chạy `npm install` và khởi động server. Khi thấy dòng chữ xanh **Live** là thành công!

---

## Bước 3: Lấy Link Cố Định & Nhúng Vào Google Sites

- **Link chơi game cố định của bạn:** Render sẽ cấp ngay ở góc trên (dạng `https://vong-xoay-dong-tien-3d.onrender.com`).
- **Gửi sếp ở Hà Nội / em ở Mỹ:** Mở link đó → Tạo phòng → bấm **🔗 Copy Link Mời** gửi qua Zalo/Messenger là chơi chung luôn!
- **Nhúng vào Google Sites:** Mở trình chỉnh sửa Google Sites của Phát → menu bên phải chọn **Chèn (Insert)** → **Nhúng (Embed)** → dán URL `https://vong-xoay-dong-tien-3d.onrender.com` → chọn **Toàn trang** → kéo rộng khung ra là chơi trực tiếp ngay trên Google Sites!

---

## 💡 Mẹo dùng gói Free cực mượt (không bị sếp chờ lâu)

- Theo chính sách gói **Free** của Render, nếu quá **15 phút không có ai mở web**, server sẽ tự "ngủ đông" để tiết kiệm tài nguyên.
- Lần đầu có người mở lại sau khi ngủ đông sẽ mất khoảng **30–50 giây** để server tỉnh dậy (trên màn hình Sảnh Chờ đã có sẵn đèn báo `⏳ Đang kết nối / đánh thức server...`, khi tỉnh nó tự chuyển sang `🟢 Server sẵn sàng`!).
- **Mẹo trước giờ hẹn với sếp:** Phát chỉ cần bấm mở link trước khoảng **1 phút** để server tỉnh sẵn, rồi gửi link mời cho sếp — sếp bấm vào là load cái vèo trong 1 giây!
