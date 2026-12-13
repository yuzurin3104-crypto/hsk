# Ôn tiếng Trung HSK1–4

Trang học HSK1–4 bằng tiếng Việt, gồm lịch ôn, flashcard, trắc nghiệm, tập viết và ngữ pháp. Cài được lên điện thoại như một ứng dụng (PWA).

Chạy thử trên máy: `python3 -m http.server` rồi mở http://localhost:8000. Hướng dẫn sửa code nằm trong `CLAUDE.md`.

Nguồn dữ liệu:
- Danh sách từ HSK: [complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (MIT)
- Nghĩa tiếng Việt: [CVDICT](https://github.com/ph0ngp/CVDICT) (CC BY-SA 4.0). `words.json` dùng chung giấy phép này.
- Âm Hán Việt: [OpenCidian](https://github.com/OpenCidian/opencidian-data) (CC BY-SA 4.0), đã chọn âm chính và sửa tay. `hanviet.json` dùng chung giấy phép này.
- Thứ tự nét: [hanzi-writer](https://github.com/chanind/hanzi-writer) (MIT), dữ liệu `strokes*.json` từ hanzi-writer-data (Arphic Public License)
- Bộ thủ: rút từ `dictionary.txt` của [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) ([LGPL v3 trở lên](https://www.gnu.org/licenses/lgpl-3.0.html)). `radicals.json` dùng chung giấy phép này; tên tiếng Việt do trang soạn.
