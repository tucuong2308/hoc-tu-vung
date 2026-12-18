# Thiết kế: App tự tạo bài học tiếng Anh từ bài hát / đoạn văn

Ngày: 2026-12-18 · Trạng thái: chờ duyệt

## 1. Mục đích

Một người dùng duy nhất (người Việt học tiếng Anh) muốn **tự động hóa việc tạo bài học từ vựng** từ bài hát hoặc đoạn văn mình chọn, rồi học trên cả điện thoại lẫn máy tính. Hiện nay tra từ, chép định nghĩa, tìm audio, làm flashcard đều làm tay. Mục tiêu: dán văn bản vào là có bài học đầy đủ.

## 2. Mục tiêu

- **G1.** Dán lời bài hát/đoạn văn trên máy tính → khoảng 1–2 phút sau có bài học hoàn chỉnh, không phải làm tay bước nào khác.
- **G2.** Mỗi từ có flashcard: mặt trước tiếng Anh (từ, loại từ, phiên âm IPA, audio, định nghĩa đúng nghĩa trong văn bản, câu ví dụ, câu gốc trong bài); mặt sau nghĩa tiếng Việt.
- **G3.** Luyện tập: nối từ đồng nghĩa; nghe audio rồi viết lại từ, có gợi ý chữ cái.
- **G4.** Luyện phát âm: thu âm một từ → điểm từng âm, và chỉ ra âm bạn thực sự phát ra.
- **G5.** Dùng trên điện thoại (Android hoặc iPhone) và máy tính; tiến độ đồng bộ giữa các thiết bị.
- **G6.** Hoàn toàn miễn phí với lượng dùng của một người.

### Tiêu chí hoàn thành

1. Dán một bài hát khoảng 300 từ → bài học 10–15 từ hiện trong app trên điện thoại trong vòng 2 phút. Từ nào cũng có đủ: IPA, audio phát được, định nghĩa, ví dụ, câu gốc, nghĩa tiếng Việt.
2. Flashcard và "Ôn tập hôm nay" chạy được. Tiến độ học trên điện thoại hiện trên máy tính sau khi đồng bộ.
3. Nối từ và nghe-viết chạy được khi không có mạng.
4. Phát âm: cố ý đọc "think" thành "tink" → âm /θ/ bị tô đỏ, app báo bạn đọc gần /t/.
5. Không có khóa API nào trong code hay trong repo.

## 3. Không làm

- Nhiều người dùng, đăng nhập, chia sẻ bài học.
- Đưa app lên App Store/Play Store.
- Tự tìm lời bài hát trên mạng (bạn tự dán văn bản).
- Ngữ pháp; chấm phát âm cả câu; tạo bài học từ điện thoại (để sau, xem §12).

## 4. Điều phải tránh (dù app vẫn "chạy được")

- Tạo bài cần nhiều thao tác tay: trái với mục tiêu tự động hóa.
- Định nghĩa sai nghĩa so với văn bản (bài dùng "fall" nghĩa là "ngã" mà thẻ ghi "mùa thu").
- Bị tính tiền bất ngờ: không dùng dịch vụ trả phí, không tự nâng cấp gói.
- Lộ khóa API: code app nằm công khai trên GitHub Pages nên không được chứa khóa.
- App học chậm, thẻ nào cũng phải chờ mạng.

## 5. Ràng buộc

- **Gemini free tier:** quota thấp và khác nhau tùy model (theo báo cáo: khoảng 20 lượt/ngày với Flash, nhiều hơn với Flash-Lite; số chính xác xem trong AI Studio). → Mỗi bài học chỉ gọi 1 lượt. Tên model nằm trong cấu hình, kèm model dự phòng.
- **Azure Speech F0:** 5 giờ nhận diện giọng nói/tháng, 0,5 triệu ký tự giọng đọc/tháng, 1 yêu cầu đồng thời. Microsoft ghi chấm phát âm "tính phí như nhận diện giọng nói thường"; tài liệu chưa nói rõ điều này cho F0, nên phải kiểm tra ở lần dùng đầu. Tên âm IPA và "âm nghe được" chỉ có cho **en-US** → dùng tiếng Anh Mỹ.
- **Free Dictionary API** (dictionaryapi.dev, dữ liệu Wiktionary, CC BY-SA): miễn phí, không cần khóa, nhưng hay thiếu audio, ví dụ và từ đồng nghĩa. Đã thử với "reckless": có định nghĩa và IPA, không có audio, ví dụ hay từ đồng nghĩa. Cụm từ (như "give up") thường không có.
- **Google Apps Script** (tài khoản Google thường): mỗi lần chạy tối đa 6 phút; mỗi yêu cầu thường mất 1–2 giây.
- **Google Sheets:** mỗi ô tối đa 50.000 ký tự.
- **App:** phải chạy trên Chrome Android và Safari iOS; micro chỉ dùng được qua HTTPS.

## 6. Các hướng đã cân nhắc

| Hướng | Mô tả | Được | Mất |
|---|---|---|---|
| **A, đã chọn** | Python trên máy tính tạo bài → Google Sheet → app PWA | Khóa API nằm trên máy bạn; dễ mở rộng tự động hóa (xử lý hàng loạt file…) | Chỉ tạo bài được khi ngồi ở máy tính |
| B | Tạo bài ngay trong app | Tạo bài ở bất cứ đâu, không cần Python | Khóa Gemini lưu trên từng thiết bị; khó xử lý hàng loạt; khác với hình dung hai phần |

Bạn chọn **A** vì đúng với hình dung hai phần và hợp với mục tiêu tự động hóa.

Những lựa chọn khác chỉ có một cách hợp lý, nên mình quyết:

- **App là PWA** (web app cài được như app): một bộ code cho cả điện thoại lẫn máy tính, host miễn phí. App native phải build riêng cho từng nền tảng, và iPhone cần tài khoản Apple trả phí.
- **Database là Google Sheets + Apps Script** (bạn gợi ý): xem và sửa thẳng trên Sheet được, Apps Script còn giữ khóa Azure giúp app. Supabase nhanh hơn nhưng phải thêm tài khoản, và dự án miễn phí bị tạm dừng nếu một tuần không dùng.
- **Chấm phát âm bằng Azure F0** (bạn chọn), thay vì mô hình mã nguồn mở chạy trên máy tính hay chạy ngay trong app.

## 7. Kiến trúc

```
┌────────────── Máy tính ───────────────┐
│ lesson_maker (Python)                 │
│  trang web nội bộ + lệnh CLI          │
│  Gemini → Từ điển → ghép dữ liệu      │
└───────────────┬───────────────────────┘
                │ HTTPS, JSON + APP_SECRET
┌───────────────▼───────────────────────┐
│ Google Apps Script (web app)          │  giữ APP_SECRET, AZURE_KEY
│  đọc/ghi Google Sheet                 │
│  cấp token Azure 10 phút              │
└───────────────┬───────────────────────┘
                │ HTTPS
┌───────────────▼───────────────────────┐       ┌────────────────┐
│ App học (PWA, GitHub Pages)           │◄─────►│ Azure Speech   │
│  điện thoại + máy tính                │ token │  chấm phát âm  │
│  lưu đệm offline, đồng bộ tiến độ     │       │  giọng đọc     │
└───────────────────────────────────────┘       └────────────────┘
```

Một repo, ba phần: `desktop/` (Python), `apps-script/` (Code.gs), `app/` (PWA).

## 8. Phần 1: tạo bài học (Python, trên máy tính)

### Cách dùng

- **Trang web nội bộ:** `python -m lesson_maker serve` mở `http://localhost:8765`. Có ô dán văn bản, ô tên bài (bỏ trống thì để Gemini đặt), trình độ, số từ tối đa và nút **Tạo bài học**. Trang báo đang làm bước nào, xong thì hiện danh sách từ kèm nghĩa tiếng Việt.
- **Lệnh:** `python -m lesson_maker create bai1.txt bai2.txt --title "..."`. Truyền được nhiều file một lúc để xử lý hàng loạt (mỗi file một bài; `--title` chỉ dùng khi có một file, còn lại để Gemini đặt tên). Các file được xử lý lần lượt; khi lọc trùng, từ vừa thêm ở file trước cũng được tính.
- **`--dry-run`:** ghi kết quả ra file JSON, không đẩy lên Sheet (dùng để thử).
- **`push <file.json>`:** đẩy lại một bài đã lưu dưới máy, dùng khi lần đẩy trước bị lỗi.

### Quy trình

1. **Gemini, đúng 1 lượt gọi, trả JSON theo schema cố định.** Đầu vào là văn bản, trình độ và số từ tối đa. Đầu ra gồm `title` (tên bài gợi ý) và danh sách các mục khó: từ đơn, cụm động từ, thành ngữ. Mỗi mục có:
   - `headword`: dạng gốc ("ran" → "run"); `surface`: dạng xuất hiện trong bài; `pos`: loại từ theo nghĩa trong bài; `context_line`: dòng/câu gốc chứa từ;
   - `definition_en`: định nghĩa tiếng Anh ngắn, dùng từ dễ, **đúng nghĩa trong bài**;
   - `meaning_vi`: nghĩa tiếng Việt ngắn gọn, đúng nghĩa trong bài;
   - `example_en`: một câu ví dụ mới, không lấy từ bài;
   - `synonyms`: 1–3 từ đồng nghĩa cùng nghĩa đó, ưu tiên từ dễ hơn;
   - `ipa`: phiên âm Mỹ, dùng khi từ điển không có;
   - `cefr`: ước lượng trình độ của từ.

   Gemini được dặn: bỏ qua tên riêng, thán từ, dạng nói tắt như "gonna"; chọn nhiều hơn số từ cần (khoảng gấp rưỡi) để vẫn đủ sau khi lọc trùng.
2. **Lọc trùng:** lấy danh sách từ đang có qua `getAll`. Bỏ mục đã có trong Sheet (so khóa `headword` viết thường + `pos`), kể cả từ đã đánh dấu "đã biết". Giữ tối đa N mục (mặc định 15), ưu tiên mục có CEFR cao hơn.
3. **Từ điển**, gọi lần lượt từng từ, có nghỉ ngắn giữa các lần và thử lại một lần nếu lỗi:
   - IPA: ưu tiên phiên âm đi kèm audio giọng Mỹ, sau đó đến phiên âm đầu tiên, cuối cùng là `ipa` của Gemini.
   - `audio_url`: ưu tiên file `-us`, sau đó đến file bất kỳ; không có thì để trống (app sẽ dùng giọng đọc Azure).
   - `dict_definitions`: tối đa 3 định nghĩa có cùng loại từ, để hiện ở mục "Xem thêm".
   - Không tìm thấy từ (thường gặp với cụm từ): vẫn giữ mục, dùng dữ liệu Gemini.
4. **Lưu:** gửi bài học và các từ lên Apps Script (`addLesson`). Trước khi gửi, luôn lưu một bản JSON vào `desktop/output/`.

### Lỗi

- Gemini báo hết quota (429): thử model dự phòng kế tiếp trong danh sách. Hết danh sách thì báo bằng tiếng Việt ("Hết lượt Gemini miễn phí hôm nay…") và không lưu gì.
- Gemini trả JSON sai schema: thử lại một lần, rồi báo lỗi.
- Apps Script lỗi: bản JSON vẫn nằm ở `desktop/output/`, đẩy lại bằng `push`.

### Cấu hình (`desktop/.env`, không đưa lên git)

`GEMINI_API_KEY`, `GEMINI_MODELS` (danh sách theo thứ tự ưu tiên, ví dụ `gemini-flash-latest,gemini-flash-lite-latest`; cần kiểm tra tên model còn dùng được lúc cài), `APPS_SCRIPT_URL`, `APP_SECRET`, `LEVEL=B1`, `MAX_WORDS=15`.

## 9. Phần 2: dữ liệu (Google Sheet + Apps Script)

Sheet có 3 tab. Python chỉ thêm dòng vào `Lessons` và `Words`. App chỉ ghi `Progress` và cột `status` của `Words`. Nhờ vậy hai bên không ghi đè lên nhau. Gemini dịch sai thì bạn sửa thẳng trên Sheet, app sẽ lấy bản mới ở lần đồng bộ sau.

- **Lessons:** `lesson_id`, `title`, `source_text` (cắt bớt nếu quá 45.000 ký tự), `level`, `word_count`, `created_at`
- **Words:** `word_id`, `lesson_id`, `headword`, `surface`, `pos`, `ipa`, `audio_url`, `definition_en`, `example_en`, `context_line`, `meaning_vi`, `synonyms` (JSON), `dict_definitions` (JSON), `cefr`, `status` (`active` hoặc `known`), `created_at`
- **Progress:** `word_id`, `box` (0–5), `due` (YYYY-MM-DD), `reviews`, `lapses`, `last_review`, `pron_best`, `pron_last`, `spell_right`, `spell_total`, `updated_at`

`lesson_id` và `word_id` là chuỗi ngẫu nhiên ngắn do Python tạo.

Muốn xóa một bài thì xóa dòng thẳng trên Sheet. App bỏ qua các dòng Progress không còn từ tương ứng. Ô JSON (`synonyms`, `dict_definitions`) bị sửa tay làm hỏng thì app coi như trống, không báo lỗi.

**Apps Script web app** (Execute as: Me; Who has access: Anyone):

- Mọi action đều gửi bằng **POST**, `Content-Type: text/plain`, thân là JSON có `action`, `secret` và dữ liệu. Lý do: Apps Script không đọc được header; gửi secret trong thân POST thì nó không nằm trên URL; và `text/plain` giúp trình duyệt không phải gửi yêu cầu preflight CORS.
- `secret` sai thì bị từ chối.
- Mọi thao tác ghi đều dùng `LockService`.

| action | ai gọi | làm gì |
|---|---|---|
| `getAll` | app, Python | trả về toàn bộ lessons, words, progress |
| `addLesson` | Python | thêm 1 lesson và các word của nó; nếu `lesson_id` đã có thì bỏ qua, để đẩy lại không bị trùng |
| `saveProgress` | app | ghi nhiều dòng Progress theo `word_id`; trùng thì giữ dòng có `updated_at` mới hơn |
| `setWordStatus` | app | đổi `status` (đã biết / học lại) |
| `azureToken` | app | gọi `issueToken` của Azure bằng khóa trong Script Properties, trả token 10 phút và region |

Script Properties: `APP_SECRET`, `AZURE_KEY`, `AZURE_REGION`.

## 10. Phần 3: app học (PWA)

**Cài lần đầu trên mỗi thiết bị:** mở link app, dán URL Apps Script và `APP_SECRET` vào màn Cài đặt (chỉ lưu trên máy đó), bấm "Thử kết nối", rồi thêm app ra màn hình chính.

Giao diện tiếng Việt, ưu tiên điện thoại, dùng tốt cả trên máy tính.

```
┌ Trang chủ ─────────────────┐   ┌ Bài: Someone Like You ─────┐
│ Ôn tập hôm nay: 12 thẻ  [▶]│   │ 15 từ · đã thuộc 4         │
│                            │   │ [Flashcard] [Nối từ]       │
│ Bài học                    │   │ [Nghe-viết] [Phát âm]      │
│ • Someone Like You   4/15  │   │ ────────────────────────── │
│ • Bài báo về AI      0/12  │   │ reckless    liều lĩnh   ⋯  │
│                        [⚙] │   │ …                          │
└────────────────────────────┘   └────────────────────────────┘
```

### Flashcard

```
Mặt trước                          Mặt sau
┌─────────────────────────────┐   ┌─────────────────────────────┐
│ reckless (adj) /ˈrɛkləs/ 🔊 │   │ liều lĩnh, bất cẩn          │
│ not caring about danger or  │   │ Đồng nghĩa: careless, rash  │
│ what might happen           │   │ ▸ Xem thêm trong từ điển    │
│ VD: He was fined for        │   │                             │
│ reckless driving. 🔊        │   │                             │
│ Trong bài: "…my reckless    │   │                             │
│ heart…"                     │   │                             │
│         [Lật thẻ]           │   │   [Quên]  [Khó]  [Nhớ]      │
└─────────────────────────────┘   └─────────────────────────────┘
```

- Từ trong câu gốc được tô đậm.
- **Ôn tập ngắt quãng kiểu Leitner:**
  - Thẻ mới ở hộp 0. Khoảng cách theo hộp: hộp 1 → 1 ngày, 2 → 3 ngày, 3 → 7 ngày, 4 → 14 ngày, 5 → 30 ngày.
  - **Quên:** về hộp 1, gặp lại ở cuối phiên đang học.
  - **Khó:** giữ nguyên hộp (ít nhất là hộp 1), hẹn lại sau 1 ngày.
  - **Nhớ:** lên một hộp (tối đa hộp 5), hẹn theo khoảng cách của hộp mới.
- **"Ôn tập hôm nay"** gồm các thẻ đến hạn, cộng tối đa 10 thẻ mới mỗi ngày (đổi được trong Cài đặt), lấy theo thứ tự bài cũ trước.
- Nút **"Đã biết"** (ở danh sách từ và trên thẻ) đổi `status` thành `known`. Từ đó không xuất hiện trong ôn tập và luyện tập nữa, và bị bỏ qua khi tạo các bài sau. Danh sách từ có bộ lọc để xem lại các từ "đã biết" và bấm "Học lại".
- Học theo từng bài hay theo "Ôn tập hôm nay" đều cập nhật cùng một lịch ôn.
- Một từ được tính là **"đã thuộc"** (con số "đã thuộc 4" và "4/15" trên màn hình) khi ở hộp 4 trở lên hoặc đã đánh dấu "đã biết".

### Nối từ đồng nghĩa

- Mỗi lượt 5 cặp: cột trái là các từ trong bài, cột phải là một từ đồng nghĩa của mỗi từ, xếp lộn xộn.
- Chạm một từ bên trái rồi một từ bên phải để nối. Nối đúng thì cặp đó mờ đi; sai thì ô rung lên.
- Trong một lượt không được có hai từ cùng chung một từ đồng nghĩa. Từ không có đồng nghĩa thì bỏ qua. Bài không đủ 5 cặp thì chơi lượt ít cặp hơn (tối thiểu 3); dưới 3 thì nút này bị mờ.

### Nghe-viết

- App tự phát audio của từ. Gợi ý gồm: nghĩa tiếng Việt, các ô trống theo số chữ cái (chữ đầu hiện sẵn); với cụm từ, khoảng trắng hiện sẵn.
- Nút "Gợi ý" mở thêm một chữ. Có bàn phím chữ cái xáo trộn (các chữ của từ cộng vài chữ nhiễu) để chạm trên điện thoại; vẫn gõ bằng bàn phím được. Có nút "Nghe lại".
- Viết đúng mà không cần thêm gợi ý mới được tính là đúng. Kết quả lưu vào `spell_right` / `spell_total`.

### Phát âm

```
┌─────────────────────────────┐
│ reckless   /ˈrɛkləs/   🔊   │
│     [ 🎤 Chạm để nói ]       │
│ Điểm: 72                    │
│   r   ɛ   k   l   ə   s     │
│   🟢  🟡  🟢  🟢  🟢  🔴     │
│ /s/ cuối: bạn đọc gần như   │
│ không có âm này – nhớ bật   │
│ âm "x" nhẹ ở cuối từ.       │
│ [🔊 Mẫu] [▶ Giọng bạn] [Lại] │
└─────────────────────────────┘
```

- Chạm để bắt đầu, chạm lần nữa để dừng; tự dừng sau 5 giây.
- Gửi bản ghi lên Azure với cấu hình: en-US, chấm đến từng âm, thang điểm 100, bảng chữ IPA, câu mẫu là `headword`, và lấy 5 âm nghe được khả dĩ nhất cho mỗi âm (NBest phonemes).
- Tô màu từng âm: từ 80 điểm trở lên xanh, 60–79 vàng, dưới 60 đỏ. Với âm vàng và đỏ, hiện "bạn đọc gần /x/" (lấy từ NBest). Dãy âm hiển thị sau khi chấm lấy từ kết quả Azure, không lấy từ IPA đã lưu, vì hai bên có thể ký hiệu khác nhau.
- Có bảng mẹo tiếng Việt cố định cho các lỗi hay gặp ở người Việt: âm cuối /s/ /t/ /k/ /d/, /θ/ /ð/, /ʃ/ /ʒ/, /z/, /æ/ với /e/, nguyên âm dài với ngắn, /r/ với /l/.
- Nghe lại được giọng mình và giọng mẫu. Lưu `pron_last` và `pron_best`.
- Cần có mạng. Token Azure lấy qua Apps Script và giữ khoảng 9 phút.

### Audio

- Có `audio_url` từ điển thì phát file đó.
- Không có thì tạo bằng giọng đọc neural en-US của Azure, rồi lưu đệm trên thiết bị (theo nội dung câu + giọng đọc).
- Mất mạng mà chưa có bản đệm thì dùng giọng đọc có sẵn của trình duyệt.
- Câu ví dụ cũng đọc theo cách trên.

### Offline và đồng bộ

- Dữ liệu bài học lưu trên thiết bị (IndexedDB). Mở app là hiện ngay dữ liệu đã lưu, rồi tải bản mới ở chế độ nền.
- Tiến độ ghi vào thiết bị trước, rồi gửi lên Sheet theo lô: khi xong một phiên, khi mở app, và khoảng 30 giây một lần khi có thay đổi. Mất mạng thì để dành, có mạng lại thì gửi.
- Hai thiết bị cùng sửa một từ thì bản có `updated_at` mới hơn được giữ.
- Flashcard, nối từ và nghe-viết chạy được khi không có mạng; phát âm thì cần mạng.

**Host:** GitHub Pages. Repo để công khai cũng được vì code không chứa khóa. Muốn repo riêng tư thì dùng Netlify hoặc Cloudflare Pages.

## 11. Bảo mật

- Khóa Gemini chỉ nằm trong `desktop/.env`, file này đã có trong `.gitignore`.
- Khóa Azure chỉ nằm trong Script Properties của Apps Script; app chỉ nhận token 10 phút.
- `APP_SECRET` nằm trong `.env` và trong bộ nhớ app trên từng thiết bị, không nằm trong code.
- Mức bảo mật này đủ cho dữ liệu từ vựng cá nhân, không đủ cho dữ liệu nhạy cảm.

## 12. Cài đặt một lần (README tiếng Việt, từng bước có hình)

1. Lấy khóa Gemini ở Google AI Studio.
2. Tạo tài khoản Azure, tạo tài nguyên Speech gói **F0** (ví dụ region Southeast Asia), chép key và region. Ghi chú trong README: sau 30 ngày dùng thử phải chuyển tài khoản sang pay-as-you-go thì mới dùng tiếp được; chỉ tạo tài nguyên F0.
3. Tạo Google Sheet, dán `Code.gs` vào Apps Script, đặt Script Properties, deploy web app, chép URL. Có hàm `setup()` tự tạo 3 tab cùng hàng tiêu đề.
4. Cài Python 3.11 trở lên, chạy `pip install -r requirements.txt`, điền `.env`.
5. Đưa `app/` lên GitHub Pages (repo có sẵn workflow build và deploy). Mở link trên điện thoại, nhập URL và secret, thêm ra màn hình chính.
6. Sau lần chấm phát âm đầu tiên: vào Azure Portal (mục Metrics) kiểm tra lượt dùng có được tính vào 5 giờ miễn phí không.

## 13. Kiểm thử

- **Python:** unit test với HTTP giả lập cho Gemini, từ điển và Apps Script. Kiểm tra: lọc trùng, chọn audio giọng Mỹ, chọn IPA, chuyển sang model dự phòng khi gặp 429, JSON sai schema. Chạy thật với `--dry-run` trên một đoạn ngắn thì làm tay, vì tốn quota.
- **Apps Script:** viết logic dưới dạng hàm thuần (kiểm tra secret, upsert Progress) để test được bằng Node; phần đọc/ghi Sheet giữ thật mỏng. Có một script nhỏ gọi thử từng action trên bản deploy thật.
- **App:** unit test cho lịch ôn tập, cách tạo lượt nối từ, gợi ý chữ cái, tô màu điểm âm (dùng JSON kết quả mẫu của Azure). Thử tay trên Chrome Android và Safari iOS: cài PWA, thu âm, dùng offline.

## 14. Để sau

- Gửi văn bản từ điện thoại để máy tính xử lý sau ("hộp thư").
- Chấm phát âm cả câu (dòng trong bài).
- Thống kê, biểu đồ, nhắc học hằng ngày, xuất sang Anki.
- Tạo bài từ phụ đề YouTube.

## 15. Để người làm tự quyết

- Framework cho app (miễn là build ra trang tĩnh deploy được lên GitHub Pages) và web framework cho trang nội bộ Python.
- Chấm phát âm và tạo giọng đọc bằng Speech SDK cho JavaScript hay REST, miễn đáp ứng được: dùng token; trả IPA và âm nghe được; giữ bản ghi để nghe lại; chạy được trên Safari iOS và Chrome Android. Gợi ý: SDK chạy qua WebSocket nên tránh được lỗi CORS; cần kiểm tra REST có hỗ trợ IPA và NBest không trước khi chọn REST.
- Cách thu âm (Web Audio rồi mã hóa WAV 16 kHz, hay đẩy luồng âm thanh vào SDK).
- Nội dung prompt Gemini, tên giọng đọc Azure cụ thể, cách trang nội bộ báo tiến trình.
- Thiết kế giao diện chi tiết (màu, chữ), miễn rõ ràng và dễ chạm trên điện thoại.

## 16. Các quyết định mình tự đưa ra (bạn xem lại giúp)

1. **Định nghĩa tiếng Anh chính do Gemini viết**, bằng từ dễ hiểu và đúng nghĩa trong bài; định nghĩa của từ điển để ở mục "Xem thêm". Lý do: định nghĩa Wiktionary hay dùng từ khó hơn chính từ cần học ("reckless" → "heedless; headstrong or rash"), và muốn chọn đúng nghĩa trong từ điển thì phải tốn thêm một lượt gọi Gemini.
2. **Lấy cả cụm động từ và thành ngữ**, không chỉ từ đơn, vì lời bài hát có rất nhiều.
3. **Mặc định trình độ B1, tối đa 15 từ mỗi bài**, đổi được trên trang tạo bài và trong `.env`.
4. **Dùng tiếng Anh Mỹ**, vì Azure chỉ trả tên âm IPA và âm nghe được cho en-US.
5. **Thêm ôn tập ngắt quãng (Leitner)** cho flashcard, kèm mục "Ôn tập hôm nay".
6. **Bỏ qua từ đã có ở các bài trước** và từ đã đánh dấu "đã biết".
7. **Giao diện tiếng Việt.**
8. **Lưu cả văn bản gốc trong Sheet**, để có câu gốc và để tạo lại bài khi cần.

### Chi tiết kỹ thuật mình quyết thêm khi soát lại bản này

- Mọi yêu cầu tới Apps Script đều là POST, secret nằm trong thân yêu cầu (§9).
- `addLesson` bỏ qua `lesson_id` đã có, để đẩy lại không bị trùng (§9).
- Khi xử lý hàng loạt, từ của file trước cũng được tính lúc lọc trùng (§8).
- Định nghĩa "đã thuộc": hộp 4 trở lên hoặc "đã biết" (§10).
- Dãy âm khi chấm phát âm lấy từ kết quả Azure (§10).
- Xóa bài bằng cách xóa dòng trên Sheet; app chịu được dòng thiếu và ô JSON hỏng (§9).
