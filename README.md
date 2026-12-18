# App học từ vựng tiếng Anh

Dán lời bài hát hoặc đoạn văn tiếng Anh trên máy tính, hệ thống tạo ra một bài từ vựng để học trên điện thoại và máy tính: flashcard, nối từ, nghe-viết và chấm phát âm đến từng âm. Toàn bộ chạy trên gói miễn phí.

Hệ thống có 3 phần:

- `desktop/` (Python): trang web nội bộ để dán văn bản. Gọi Gemini 1 lượt, tra Free Dictionary, rồi đẩy bài lên Google Sheet.
- `apps-script/` (Google Apps Script): web app đứng trước Google Sheet. Giữ `APP_SECRET` và khóa Azure, chỉ đưa cho app token 10 phút.
- `app/` (PWA: Preact + TypeScript): chạy trên GitHub Pages, lưu đệm offline, đồng bộ tiến độ theo lô, chấm phát âm bằng Azure Speech.

## Cài đặt một lần

### 1. Lấy khóa Gemini

1. Mở https://aistudio.google.com/apikey và đăng nhập tài khoản Google.
2. Bấm **Create API key**, chép khóa (dạng `AIza...`). Giữ kín khóa này.

### 2. Tạo tài nguyên Azure Speech

1. Vào https://portal.azure.com → **Create a resource** → tìm **Speech** → **Create**.
2. Chọn gói giá (Pricing tier) **Free F0**, region **Southeast Asia**.
3. Tạo xong: mở tài nguyên → **Resource Management → Keys and Endpoint**. Chép `KEY 1` và `Location/Region`.

Lưu ý: sau 30 ngày dùng thử, phải chuyển tài khoản sang pay-as-you-go thì mới dùng tiếp được. Chỉ tạo tài nguyên F0 để không bị tính tiền.

### 3. Cài Apps Script

1. Tạo một Google Sheet mới → **Extensions → Apps Script**.
2. Dán toàn bộ nội dung `apps-script/Code.js` vào file `Code.gs` rồi lưu.
3. Chọn hàm `setup` ở thanh trên, bấm **Run**, cấp quyền khi được hỏi. Hàm này tạo các sheet và sinh `APP_SECRET`. Mở **Execution log** và chép giá trị `APP_SECRET`.
4. **Project Settings** (biểu tượng bánh răng) → **Script Properties** → **Add script property**, thêm 2 dòng:
   - `AZURE_KEY` = khóa Azure ở bước 2
   - `AZURE_REGION` = region Azure ở bước 2 (ví dụ `southeastasia`)
5. **Deploy → New deployment** → biểu tượng bánh răng chọn **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Bấm **Deploy**, chép URL kết thúc bằng `/exec`.
6. Sau này sửa code: **Deploy → Manage deployments → Edit (biểu tượng bút) → Version: New version → Deploy**. URL giữ nguyên.

### 4. Cài phần Python

Cần Python 3.11 trở lên. Chạy trong thư mục gốc của repo:

```bash
cd desktop
python -m venv .venv
.venv/Scripts/activate          # Windows (Git Bash: source .venv/Scripts/activate)
pip install -r requirements.txt
cp .env.example .env            # Windows PowerShell: copy .env.example .env
```

Mở `desktop/.env` và điền:

| Khóa | Ý nghĩa |
| --- | --- |
| `GEMINI_API_KEY` | khóa Gemini ở bước 1 |
| `GEMINI_MODELS` | các model thử lần lượt (gặp 429 thì chuyển sang model kế) |
| `APPS_SCRIPT_URL` | URL `/exec` ở bước 3 |
| `APP_SECRET` | giá trị chép từ Execution log ở bước 3 |
| `LEVEL` | A1, A2, B1, B2 hoặc C1 (mặc định B1) |
| `MAX_WORDS` | số từ tối đa mỗi bài, 1 đến 50 (mặc định 15) |

Tệp `.env` đã nằm trong `.gitignore`, không bao giờ commit nó.

Sau đó chạy (trong `desktop/`, venv đang bật):

```bash
python -m lesson_maker models   # liệt kê tên model Gemini dùng được, chọn tên điền vào GEMINI_MODELS
python -m lesson_maker check    # in "Apps Script: OK", "Sheet: ...", "Azure: OK (...)"
```

### 5. Đưa app lên GitHub Pages

1. Tạo repo trên GitHub rồi đẩy mã nguồn lên nhánh `main`.
2. Vào repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push (hoặc **Actions → Deploy app → Run workflow**). Workflow `.github/workflows/deploy-app.yml` chạy test, build rồi deploy `app/dist`.
4. Mở link Pages trên điện thoại. Vào **Cài đặt**, nhập URL `/exec` và `APP_SECRET`, bấm **Thử kết nối**, rồi **Lưu**. Muốn xem thử mà chưa có backend, nhập `demo` vào ô URL.
5. Thêm ra màn hình chính:
   - iPhone: Safari → **Chia sẻ → Thêm vào MH chính**.
   - Android: Chrome → menu ⋮ → **Cài đặt ứng dụng** (Install app).

### 6. Kiểm tra mức dùng Azure

Sau lần chấm phát âm đầu tiên: Azure Portal → tài nguyên Speech → **Monitoring → Metrics**, kiểm tra lượt dùng có được tính vào 5 giờ miễn phí mỗi tháng.

## Dùng hằng ngày

Trong `desktop/` với venv đang bật:

```bash
python -m lesson_maker serve                     # mở trang web nội bộ (cổng 8765), dán bài hát/đoạn văn
python -m lesson_maker create bai1.txt           # tạo bài từ file và đẩy lên Sheet
python -m lesson_maker create a.txt b.txt c.txt  # nhiều file một lúc
python -m lesson_maker create bai1.txt --dry-run # chỉ tạo file JSON trong desktop/output/, không đẩy lên Sheet
python -m lesson_maker push desktop/output/<file>.json   # đẩy file JSON đã tạo lên Sheet
```

Tùy chọn thêm cho `create`: `--title`, `--level`, `--max-words`. Cho `serve`: `--port`, `--no-browser`.

## Lỗi thường gặp

- **Gemini báo 429 hoặc 404**: chạy `python -m lesson_maker models`, chọn tên model còn dùng được và sửa `GEMINI_MODELS` trong `.env`.
- **Apps Script trả về HTML thay vì JSON**: URL phải kết thúc bằng `/exec`, quyền truy cập phải là **Anyone**, và sau khi sửa code phải Deploy **New version**.
- **iPhone không thu âm được**: vào Cài đặt → Safari → Micro, cho phép trang web dùng micro.
- **"Không còn từ mới"**: mọi từ của văn bản đã có trong Sheet (kể cả từ đã đánh dấu `known`), nên không có gì để thêm. Hãy thử văn bản khác.

## Danh sách kiểm tra đầu-cuối (chạy với khóa thật)

- [ ] `python -m lesson_maker check` in `Apps Script: OK`, `Sheet: ...`, `Azure: OK (...)`.
- [ ] `create --dry-run` một đoạn ngắn: file JSON trong `desktop/output/` có đủ các cột (tốn 1 lượt Gemini).
- [ ] `serve`, dán một bài hát khoảng 300 từ. Trong 2 phút có bài 10 đến 15 từ. Mở app trên điện thoại thấy bài; mỗi từ có IPA, audio phát được, định nghĩa, ví dụ, câu gốc và nghĩa tiếng Việt.
- [ ] Học flashcard trên điện thoại, rồi mở app trên máy tính: tiến độ đã đồng bộ.
- [ ] Bật chế độ máy bay: Nối từ và Nghe-viết vẫn chạy.
- [ ] Cố ý đọc "think" thành "tink": âm /θ/ tô đỏ, app báo "bạn đọc gần /t/".
- [ ] Văn bản có dòng `- Chorus -` và `1/2` hiện nguyên văn trên Sheet và trong app.
- [ ] Azure Metrics: lượt chấm phát âm được tính vào gói miễn phí.

## Phát triển

```bash
node --test apps-script/tests/code.test.js
cd desktop && .venv/Scripts/python -m pytest -q
cd app && npm ci && npm test && npm run build
```

## Nguồn dữ liệu

Định nghĩa, IPA và audio lấy từ Wiktionary (CC BY-SA 3.0) qua dictionaryapi.dev.
