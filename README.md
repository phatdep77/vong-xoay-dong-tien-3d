# 🇻🇳 VÒNG XOÁY ĐỒNG TIỀN 3D — MULTIPLAYER ONLINE

Phiên bản **Multiplayer Online (Realtime)** của tựa game board game tài chính 3D thuần Việt **Vòng Xoáy Đồng Tiền** (lấy cảm hứng từ Cashflow 101).

## Tính năng chính
- **Kiến trúc Server Trọng Tài (Node.js + Express + Socket.IO):** Toàn bộ tung xúc xắc, bộ bài không lặp, dòng tiền `P/C/CF`, chu kỳ Vĩ Mô 4 pha, Khiên Bản Lĩnh, Lãi suất ưu đãi → thả nổi và Phá sản Underwater chạy trên Server để đồng bộ 100% và chống gian lận.
- **Đồ họa Three.js Ultra HD 2K nguyên bản:** Giữ trọn bàn cờ 3D 2 vòng (`36` ô Vòng Xoáy Cơm Áo + `24` ô Đường Cao Tốc Tự Do), Diorama kiến trúc Việt Nam, âm thanh Web Audio API và giao diện HUD thu mở thông minh.
- **Phòng riêng 2–4 người + Bot AI:** Tạo phòng mã 6 ký tự, chia sẻ link mời, tự động lấp chỗ trống bằng Bot AI (`Bác Ba Ăn Chắc`, `Anh Tư Lướt Sóng`, `Chị Năm Kiến Tạo`).
- **🤝 Chào Bán / Chuyển Nhượng Kèo (Môi giới 15 giây):** Khi rút trúng thẻ Cơ Hội mà thiếu tiền, có thể rao bán lại cho bạn chơi khác trong bàn để thu phí môi giới (≤ 30% vốn kèo).
- **⏱️ Turn Timer & Tự kết nối lại:** Hết giờ lượt sẽ có AI trợ lý đi thay để không kẹt bàn; lỡ F5 hoặc rớt mạng mở lại trình duyệt là tự động quay lại đúng ghế cũ.
- **💬 Chat nhanh & Emoji nổi 3D:** Gửi câu thoại nhanh, chat tự do và thả biểu cảm bay ngay trên đỉnh quân cờ 3D.
- **Chơi Offline 1 Người:** Vẫn giữ nguyên bản gốc tại route `/offline` ([vong-xoay-v1.html](legacy/vong-xoay-v1.html)).
- **📱 Phiên Bản Smartphone & Mô Hình Điện Thoại (`/phone`):**
  - Mở `/phone` (hoặc `/mobile`) trên máy tính để trải nghiệm và thử nghiệm game bên trong khung model smartphone (**iPhone 16 Pro**, **Samsung Galaxy S24**, **Redmi Phổ Thông VN**, **iPhone SE**) với nút xoay Dọc/Ngang và 3 mức cấu hình GPU (`🔋 Tiết kiệm` / `📱 Chuẩn Mobile` / `✨ Ultra HD 2K`).
  - Hỗ trợ cảm ứng gốc (**1 ngón** xoay bàn cờ & chạm ô xem luật, **2 ngón** chụm phóng to/thu nhỏ), 4 Bottom Sheet vuốt đóng (`Sổ`, `Bàn`, `Chat`, `Thêm`), nút **Chơi Ngay 1 Người vs 3 Bot AI** 1 chạm, và cài đặt như ứng dụng (PWA) qua `"Thêm vào màn hình chính"`.

## Cách chạy trên máy (Local & Wi-Fi cùng mạng)
```bash
npm install
npm start
```
Sau khi chạy `npm start`:
- Mở `http://localhost:3000` (mở 2–4 tab trình duyệt khác nhau để tự test nhiều người chơi).
- Hoặc gửi địa chỉ **Wi-Fi IP** in trong terminal (ví dụ `http://192.168.1.x:3000`) cho bạn bè cùng mạng Wi-Fi vào chơi trên điện thoại/laptop.
- Chạy kiểm thử tự động:
```bash
npm test
```

## Đưa lên Internet miễn phí & Nâng cấp Chặng 3 (Supabase)
- **Deploy Online:** Đẩy thư mục này lên **Render**, **Fly.io**, hoặc **Railway** (Start Command: `npm start`, Port lấy từ biến môi trường `PORT`).
- **Kết nối Supabase Postgres:** Dùng sẵn file `supabase/schema.sql` chạy trong SQL Editor của Supabase để lưu tài khoản, lịch sử ván đấu và Bảng Xếp Hạng toàn server.
