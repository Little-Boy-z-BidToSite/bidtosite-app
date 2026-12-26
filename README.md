# BidToSite

Trợ lý đấu thầu xây dựng cho [VNPT AI Hackathon, Track 1, đề bài 06](https://vnptai.io/sovereign-intelligence-now). [Hồ sơ dự thi và video song ngữ](https://github.com/Little-Boy-z-BidToSite/bidtosite-proposal).

![Bảng tổng quan với dữ liệu giả lập](docs/dashboard.png)

## Khảo sát trước khi chốt giá

Mở cầu An Phú → Khảo sát → Nạp ví dụ VT-07. Nhập mã người rà và xác nhận hai dòng. Đổi báo giá thành “Đã bao gồm phí trung chuyển”, chọn “Đã gồm” và đối chiếu lại. Phí cộng thêm về 0, kết quả thiếu 2 đêm giữ nguyên. Xem [hướng dẫn và đối chứng 3.2](https://github.com/Little-Boy-z-BidToSite/bidtosite-proposal/blob/main/REALITY.md).

Ảnh tùy chọn lưu ở trình duyệt cùng gói thầu. Chỉ dùng ảnh đã được phép, bỏ thông tin nhận diện và siêu dữ liệu nhạy cảm trước khi chọn. Báo cáo văn bản chứa ghi chú và mã biên bản, không kèm ảnh. Người rà tự kiểm tra chứng cứ và giấy phép. Thay ảnh làm mất xác nhận hiện trường và mở lại phần vận chuyển. Chạy thêm `python tests/site_browser.py` khi máy chủ phát triển đang chạy.

## Chạy trên máy

Dùng Node.js 22.16 trở lên thuộc nhánh 22 hoặc Node.js 24, npm và trình duyệt Chromium mới. Tại thư mục dự án, chạy

~~~sh
npm ci
npm start
~~~

Trên Windows có thể nhấp đúp **Mo-BidToSite.cmd**. Khi đã có thư viện, luồng cục bộ chạy được không cần mạng. Dùng cùng trình duyệt, hồ sơ người dùng và địa chỉ http://127.0.0.1:5173 để xem lại dữ liệu đã lưu. Dừng máy chủ bằng Ctrl+C. Có thể chạy bản tối ưu bằng `npm run build` rồi `npm run preview` ở cổng 4173, với vùng lưu trữ riêng.

## Demo trong một phút

1. Mở **Xây dựng cầu An Phú** rồi chọn **Sàng lọc năng lực**. Sáu tiêu chí nhận diện đều đạt. Bấm vào HSMT trang 2 để xem yêu cầu.
2. Trong **Rà soát BPTC**, mở trang 2 rồi mở HSMT trang 1. Tên dự án và địa điểm khác nhau. Trang 4 có sai cấp và tiêu chuẩn đã thay thế. Hạng mục khe co giãn chỉ có nguồn từ BOQ.
3. Chọn một hạng mục ở **Tìm đoạn liên quan** để xem tối đa ba đoạn xếp hạng trên máy. Kiểm tra nội dung, ghi chú và lưu quyết định. Xuất báo cáo TXT trước khi thay tài liệu. Thay tệp làm mất quyết định duyệt cũ.
4. **Cài đặt dữ liệu** cho phép khôi phục bộ mẫu hoặc xóa dữ liệu. Tệp mẫu không dùng hồ sơ năng lực thật. Khi muốn xét hồ sơ khác, tạo gói mới.

## Tự thử với tệp có sẵn

Mở **Kho năng lực**, nhập ba năm doanh thu 120, 150, 180 tỷ, kinh nghiệm 10 năm, hai hợp đồng 85 và 62 tỷ (mỗi dòng một số), chứng chỉ “Giám sát hạng II”. Tạo gói và chọn [HSMT](samples/HSMT.pdf), nhập mã tự chọn. Đối chiếu trường trích xuất trước khi lưu. Trong **Tài liệu**, thêm [BOQ](samples/BOQ.csv) và [BPTC](samples/BPTC.pdf). Đây là **cầu Bình Minh**, một trường hợp độc lập với bộ An Phú, có 5 tiêu chí và 4 cảnh báo.

Bộ đọc hỗ trợ PDF có lớp chữ, DOCX, TXT, CSV UTF-8, tối đa 50 MB mỗi tệp. Định vị theo trang PDF hoặc phần ngắt trong DOCX. TXT có thể dùng ký tự ngắt trang form feed. Ưu tiên một điều kiện trên mỗi dòng và BOQ có cột tên công tác. Ví dụ

~~~text
Tên dự án: Xây dựng cầu Bình Minh
Địa điểm: Đà Nẵng
Cấp công trình: II
Doanh thu bình quân 3 năm tối thiểu 100 tỷ đồng
Ít nhất 2 hợp đồng tương tự, mỗi hợp đồng từ 60 tỷ đồng
Kinh nghiệm thi công: 5 năm
Chứng chỉ: Giám sát hạng II
Hạng mục: Lắp đặt khe co giãn
~~~

## Phạm vi phân tích

- **Đọc và truy nguồn** trong [src/io.ts](src/io.ts). PDF.js và fflate xử lý cục bộ. Chỉ lưu văn bản trích xuất, không lưu bản nhị phân. Kiểm tra bản gốc nếu trang không có lớp chữ, dùng nhiều cột hoặc bảng phức tạp. Chưa đọc bản vẽ hay tự OCR.
- **Quy tắc** trong [src/engine.ts](src/engine.ts). Chuẩn hóa tiền về tỷ đồng, đếm hợp đồng đạt ngưỡng, so kinh nghiệm và chứng chỉ. Cần người xác minh tính tương tự của hợp đồng và hạng chứng chỉ tương đương. Kho năng lực thật dùng chung cho các gói thật, cập nhật sẽ tính lại điểm. Mỗi tiêu chí nhận diện có trọng số bằng nhau. Điểm có thể bỏ sót điều kiện diễn đạt khác, không dự báo xác suất thắng thầu. “Cần liên danh” chỉ là gợi ý khi thiếu doanh thu hoặc hợp đồng.
- **Rà soát** tìm các trường có nhãn, mã TCVN có năm và dấu hiệu có mô tả cho từng hạng mục. Tên gọi, phủ định, chú thích và câu không theo mẫu có thể gây cảnh báo sai hoặc bị bỏ sót. Danh mục khởi tạo chỉ gồm [2737:1995](https://tieuchuan.vsqi.gov.vn/tieuchuan/view?sohieu=TCVN+2737%3A1995), [2737:2023](https://tieuchuan.vsqi.gov.vn/tieuchuan/view?sohieu=TCVN+2737%3A2023) và [4453:1995](https://tieuchuan.vsqi.gov.vn/tieuchuan/view?sohieu=TCVN+4453%3A1995). Xác minh nguồn và điều kiện áp dụng, cập nhật thủ công trong **Tiêu chuẩn**.
- **Tìm đoạn** trong [src/evidence.ts](src/evidence.ts). Từ hiếm nhận trọng số IDF cao. Từ điển mở rộng một số thuật ngữ ngành. Naive Bayes đa thức học unigram và bigram từ 20 câu giả lập, điều chỉnh điểm xếp hạng tối đa ±30%. Câu hành chính và câu mô tả thao tác có thể trùng từ khóa. Mô hình chỉ thay đổi thứ tự để kỹ sư xem, không tự đóng lỗi.
- **Lưu trữ** dùng IndexedDB trình duyệt, chưa mã hóa riêng, chưa có phân quyền, không đồng bộ nhiều tab. Dùng dữ liệu giả lập khi demo. Tránh đưa hồ sơ nhạy cảm lên thiết bị dùng chung hay lưu báo cáo ở nơi công khai.

## Tích hợp VNPT AI ở vòng 2

Bộ nối trong [scripts/review.mjs](scripts/review.mjs) chạy ở Vite dev và preview trên địa chỉ loopback. Mặc định tắt. **Đã kiểm tra bằng phản hồi mô phỏng. Chưa xác thực API VNPT thật.** SmartReader OCR thuộc kế hoạch tiếp theo.

Sau khi nhận đặc tả của BTC, cấu hình máy chủ trung gian của đội để ánh xạ giao thức SmartBot. Sao chép `.env.example` thành `.env.local`. Điền `VNPT_SMARTBOT_URL` là URL HTTPS đã được phép và `VNPT_TOKEN` là token máy chủ, khởi động lại. Không đặt khóa vào biến VITE_ hoặc Git. Giao thức dưới đây là của bộ nối nội bộ, không phải mô tả endpoint chính thức của VNPT.

1. Kỹ sư kiểm tra tên công tác, đọc và đồng ý chia sẻ tối đa 3 đoạn, mỗi đoạn 650 ký tự. Phải ẩn danh trước khi gửi. Không tự gửi toàn bộ hồ sơ hoặc kho năng lực.
2. Máy chủ cục bộ gửi POST JSON `{"message":"..."}` với Bearer token, không theo chuyển hướng, timeout 20 giây. Phía đội trả `{"index":0,"quote":"trích dẫn nguyên văn"}` hoặc `answer` chứa chuỗi JSON đó. Chỉ số bắt đầu từ 0.
3. Máy khách kiểm tra chỉ số, đoạn trích từ 10 ký tự và sự hiện diện nguyên văn. Kỹ sư vẫn xác minh ngữ cảnh. Thiếu cấu hình, hết hạn, mất mạng hoặc bằng chứng không khớp đều chuyển về duyệt thủ công.

## Kiểm chứng

~~~sh
npm test -- --disableConsoleIntercept
npm run build
~~~

Để chạy lại kiểm thử trình duyệt, giữ máy chủ tại cổng 5173 và mở cửa sổ lệnh khác.

~~~sh
python -m pip install playwright python-docx
python -m playwright install chromium
python tests/browser.py
python tests/planning_browser.py
python tests/preparation_browser.py
python tests/site_browser.py
node scripts/revision-probe.mjs
~~~

Bộ thử gồm 68 kiểm thử Vitest và bốn kịch bản trình duyệt. Kịch bản khảo sát chờ thông báo ghi dữ liệu thành công cho từng thao tác, sau đó tải lại trang để kiểm tra ảnh, trạng thái duyệt và báo cáo. [Thử nghiệm xếp hạng](tests/retrieval.test.ts) dùng 12 cặp đoạn được thiết kế có chủ ý với tên gây nhiễu và một số từ đã có trong từ điển. Số lần chọn đúng đoạn đầu là 1 với khớp tên đầu tiên, 2 với từ khóa có trọng số và từ điển, 10 khi thêm Naive Bayes. Đây là thử nghiệm phát triển, chưa đo hiệu quả thực địa. Hồ sơ 300 trang trong kiểm thử là mảng văn bản giả lập.

## Nguồn và giấy phép

Dữ liệu mẫu, tình huống và câu huấn luyện đều giả lập. Hình cầu do ImageGen tạo riêng, biểu tượng ứng dụng là SVG của dự án. [Danh sách thư viện và giấy phép](public/THIRD_PARTY.txt) gồm React, Lucide, PDF.js, fflate, idb-keyval, Be Vietnam Pro và công cụ xây dựng. Chạy `node scripts/licenses.mjs` khi thay đổi gói phụ thuộc.


## Điều máy và rà giá trước khi chốt gói

Mở **Sàng lọc năng lực**. Dán dòng từ bảng tính, không kèm tiêu đề. Dùng tab hoặc dấu chấm phẩy ngăn cột. Lịch và giá do người dùng nhập, lưu trong trình duyệt, giữ nguyên khi đổi tài liệu và có trong báo cáo TXT. Hãy rà lại khi đổi tệp. Cân nhắc thông tin lịch của gói khác trong báo cáo trước khi chia sẻ.

- Lịch máy dùng ba cột mã máy, ngày đầu, ngày cuối theo dd/mm/yyyy. Dùng mã định danh riêng cho từng thiết bị. Tính cả hai đầu ngày, bỏ qua gói No-Go. Gói mẫu tách khỏi gói người dùng. Lịch trùng là tín hiệu điều phối, chưa đánh giá khả năng thay máy hay điều kiện pháp lý.
- Bảng giá dùng bốn cột mã dòng duy nhất, khối lượng, đơn giá, thành tiền. Khối lượng nhận tối đa sáu số lẻ sau dấu phẩy. Tiền là đồng nguyên không tách hàng nghìn. Phần lẻ đồng, ô thiếu hay mã trùng cần kiểm tra, chưa tổng hợp khi dữ liệu lỗi. Không tính thuế, giảm giá hay tự sửa giá.

![Hai gói trùng lịch máy và hai dòng sai bù nhau trong dữ liệu minh họa](docs/planning.png)

Chạy npm test và python tests/planning_browser.py với Playwright Chromium và máy chủ cục bộ tại 127.0.0.1 cổng 5173 để thử cả khâu lưu, nạp lại và xuất báo cáo.

## Bảo lãnh và quỹ giờ rà trong cùng đợt

Trong **Sàng lọc năng lực**, nhập ngày hiệu lực thư, số ngày mà hồ sơ yêu cầu và hạn nộp của gói. Khi đổi hạn ở phần chỉnh sửa gói, ứng dụng tính lại số ngày chưa được bảo đảm. Dùng ngày lịch, tính hạn nộp là ngày đầu. Trường chọn ngày hiển thị theo trình duyệt. Dòng kết quả ghi ngày/tháng/năm. Cần đối chiếu giờ, biểu mẫu và điều khoản thực tế. Không có kết luận pháp lý tự động.

Quỹ giờ chung áp dụng cho một đợt rà ở kho hiện tại, tách gói mẫu với gói người dùng. Nhập số giờ nguyên và điểm ưu tiên dương cho các gói cùng đợt. Bỏ cả hai trường để rút gói ra. Gói No-Go được bỏ qua. Thuật toán chọn tập có tổng ưu tiên cao nhất trong giới hạn giờ, nếu bằng điểm ưu tiên tập nhiều gói hơn rồi ít giờ hơn. Các gói được coi là độc lập, kể cả gói Go. Không tự phân ca, giữ chỗ cho gói cam kết hoặc đánh giá thời hạn của cả đợt. Không dùng điểm như xác suất thắng. Báo cáo TXT có thể chứa thông tin các gói khác, cần kiểm tra trước khi chia sẻ.

![Dữ liệu giả lập cho thư bảo lãnh và quỹ 8 giờ](docs/preparation.png)

Chạy python tests/preparation_browser.py với Playwright Chromium và máy chủ cổng 5173 để kiểm tra việc đổi ngày, chọn nhóm, lưu, tải lại và xuất báo cáo.

## Kiểm tra phiên bản và báo cáo

Ở phần tìm đoạn, có thể chọn một chỉ dẫn trong tài liệu biện pháp để giữ cùng tối đa hai đoạn thi công. Đọc lại toàn bộ nội dung trước khi xác nhận gửi. Bộ nối chỉ thử với phản hồi mô phỏng.

**Xuất báo cáo** chỉ lập báo cáo kỹ thuật của gói đang mở và bỏ hai phụ lục kế hoạch. **Xuất liên gói** thêm phụ lục lịch máy, giá, bảo lãnh và phân bổ giờ, cần xác nhận riêng và có hậu tố `-noi-bo-lien-goi`. Đây là bước nhắc quyền chia sẻ. Bản cục bộ chưa xác thực vai trò. Vẫn cần xem lại tên tệp, ghi chú và trích dẫn để tránh lộ nội dung gõ tay.

## Cách thử phản hồi có chỉ dẫn

Khi kỹ sư chọn một dòng chỉ dẫn, bản thử nhận ra một số mẫu câu chọn bản và hiển thị số đoạn ngay trên máy. Nếu có nhiều số bản, chưa thấy bản được chỉ định hay thấy dấu hiệu chưa phê duyệt, chuyển duyệt tay. Với một số mẫu khác có tín hiệu hiệu lực, người dùng có thể yêu cầu SmartBot hỗ trợ. Hợp đồng nội bộ yêu cầu chỉ số, câu trích và nguyên văn chỉ dẫn trong trường support. Vẫn cần người đọc kiểm tra ý, đặc biệt với cách viết mới.

Chạy `node scripts/revision-probe.mjs` để thử phản hồi giả lập, không kết nối dịch vụ. Chỉ sau khi có quyền, đã cấu hình bộ chuyển đổi của đội cho API BTC và xác nhận hạn mức, dùng tùy chọn `--live` với biến môi trường VNPT_SMARTBOT_URL và VNPT_TOKEN. Chế độ này chỉ gửi ví dụ tự viết, tối đa sáu yêu cầu ở phiên bản hiện tại. Báo cáo ghi trạng thái, thời gian và phán quyết, không ghi khóa. Xác nhận riêng dịch vụ thật, mã mô hình, hóa đơn và chính sách lưu dữ liệu. Không coi ca kiểm tra kết nối là bộ đo hiệu quả khách hàng.

