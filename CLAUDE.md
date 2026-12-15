# Ôn tiếng Trung HSK1–4: hướng dẫn cho Claude

Đây là trang web tĩnh, không có bước build. Mở `index.html` qua một máy chủ tĩnh, ví dụ `python3 -m http.server`, là chạy được. Trang được đăng bằng GitHub Pages từ nhánh `main`.

Người dùng là người Việt, đang học từ HSK1–3 để lên HSK4. Mọi chữ hiển thị trên giao diện viết bằng tiếng Việt.

## Các file
- `index.html`: khung trang. Thanh điều hướng nằm dưới đáy trên điện thoại và thành cột trái trên màn hình rộng từ 960px.
- `style.css`: toàn bộ giao diện. Màu đặt bằng biến CSS ở `:root`, có chế độ tối. Màu thanh điệu là các biến `--t1`…`--t5`.
- `app.js`: toàn bộ logic. Mỗi màn có một hàm `viewX()` trả về HTML. Mọi nút dùng `data-act="tên"` và được xử lý trong object `ACT`. Hàm `render()` vẽ lại màn hiện tại.
- `words.json`: `{ n: [HSK1,HSK2,HSK3,HSK4], o: [...] }`. `n` là chuẩn HSK 3.0, `o` là HSK 2.0. Mỗi từ có dạng `[chữ Hán, pinyin cách nhau bằng dấu cách, nghĩa Việt, nghĩa Anh]`. Nghĩa Việt đã được sửa tay nhiều chỗ, nên hãy sửa thẳng vào file này, không chạy lại công cụ sinh dữ liệu.
- `grammar.json`: `{ "1": [[mẫu, câu ví dụ, nghĩa Việt], ...], ... "4": [...] }`
- `sentences.json`: câu mẫu cho kiểu "Điền từ", "Xếp câu" và "Nghe câu": `{ "1": [[câu đã tách từ bằng dấu cách, nghĩa Việt, vị trí từ bị ẩn, [3 đáp án nhiễu], [trật tự khác được chấp nhận]], ...] }`. Đáp án nhiễu không được làm câu vẫn đúng.
- `reading.json`: bài đọc và hội thoại: `{ "1": [{ t: tên bài, k: "Hội thoại"|"Bài đọc", s: [[người nói, câu đã tách từ, nghĩa Việt]], q: [[câu hỏi, [đúng, sai, sai]]] }] }`.
- `grammar.json` phần tử thứ 4 của mỗi điểm: `{ g: giải thích, v: [[ví dụ, nghĩa]], l: lỗi hay sai, b: [[câu có ___, nghĩa, [đúng, sai, sai]]] }`.
- `radicals.json`: bộ thủ từng chữ `{ n: { bộ: [tên Hán Việt, nghĩa] }, c: { chữ: bộ } }`, lấy từ Make Me a Hanzi (LGPL).
- `examples.json`: câu ví dụ cho từng từ `{ chữ: [câu tiếng Trung, nghĩa Việt] }`.
- `extra.json`: bài luyện thêm `{ confuse: [{ t, g, q: [[câu có ＿＿, nghĩa, đáp án, [sai], lý do]] }], measure: [[câu có ＿＿, nghĩa, đáp án, [sai], lý do]], pic: { từ: emoji } (không trùng, dùng cho câu hỏi tranh), essay: [{ lv, p, w: [từ phải dùng], n: số chữ, s: bài mẫu, v: nghĩa }], ill: { từ: emoji } (hình minh họa cho thẻ và danh sách, được trùng) }`. Emoji chỉ dùng loại từ Emoji 11 (2018) trở về trước để máy cũ hiện được. Đáp án nhiễu không được làm câu vẫn đúng.
- `hanviet.json`: âm Hán Việt. Khóa là một chữ (`"行": "hành"`), chữ kèm pinyin cho âm khác (`"行 háng": "hàng"`), hoặc cả từ khi ghép chữ ra sai (`"面包": "miến bao"`). Sửa thẳng vào file.
- `strokes1-4.json`: dữ liệu nét chữ của hanzi-writer, tách theo cấp và chỉ tải khi mở màn Tập viết.
- `sw.js`, `manifest.json`, `icon*.png`: dùng để cài trang như một app (PWA). **Mỗi lần sửa file trang, tăng số phiên bản `C` trong `sw.js`.**

## Quy tắc
- Tiến độ học lưu trong `localStorage` dưới key `hsk14`. Không đổi key và không xóa trường cũ, nếu không người dùng sẽ mất tiến độ. Bài thi/luyện đang làm dở cất ở khóa riêng `hsk14_ex`. `log` là nhật ký theo ngày `{ c, q, ok, w, h: { chữ: 1|0 }, wr: { chữ: 1 }, r: { bài: điểm } }`. `gsrs` là lịch ôn ngữ pháp `{ "cấp:số": [bậc, ngày] }`, `wrongq` là sổ câu sai `[[khóa, câu]]`, `mywords` là sổ từ riêng `{ chữ: [pinyin, nghĩa] }`, `memo` là mẹo nhớ `{ chữ: chữ viết }`, `dgoal` là mục tiêu điểm mỗi ngày, `log[ngày].xp` là điểm của ngày, `log[ngày].sk` là kết quả theo kỹ năng `{ v|t|l|r|g|w|s: [đúng, tổng] }` (từ vựng, thanh điệu, nghe, đọc, ngữ pháp, viết, nói) dùng cho thẻ “Bạn đang yếu ở đâu”. `srs` là lịch ôn ngắt quãng: `{ chữ: [bậc, ngày cần ôn] }`. `exams` là lịch sử đề thi thử (cấu trúc đề nằm ở `EXAM` trong app.js). `assess` là lịch sử đánh giá năng lực: `[{ d, lv, std, s: [[đúng, tổng] theo thứ tự SKILLS trong app.js] }]`.
- Giữ code chạy được trên Safari iOS cũ, từ khoảng iOS 13: không dùng `?.`, `??` hay cú pháp quá mới.
- Thư viện ngoài chỉ có hanzi-writer từ jsdelivr, font Google và Firebase Auth (tải từ gstatic chỉ khi đã điền `FB` trong app.js và người dùng bấm đăng nhập). Tiến độ đồng bộ qua Firestore REST ở `users/{uid}` (trường `s` là JSON của tiến độ); hai máy được gộp bằng `mergeS`, đừng để hàm này làm mất phần đã học. Ngoài hai thứ đó (và trình nhúng video YouTube trong tab Đọc, người dùng yêu cầu) không thêm phụ thuộc, không thêm bước build.
- Trước khi kết thúc, kiểm tra trang ở khổ điện thoại (khoảng 390px) và máy tính (khoảng 1280px).
