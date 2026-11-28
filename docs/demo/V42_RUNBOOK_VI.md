# Hướng dẫn chạy và trình diễn DeFiStress V4.2

Bản này phục vụ trình diễn sản phẩm. Snapshot Mainnet đã lưu, dữ liệu Terra lịch sử và kết quả mô phỏng luôn được phân biệt trên giao diện. Không cần RPC hay dịch vụ trả phí.

## Khởi động

Dùng Python 3.12 và Node.js 22, pnpm 10. Giải nén source ZIP vào thư mục mới, mở PowerShell tại thư mục đó:

```powershell
.\scripts\bootstrap.ps1
.\scripts\start_demo.ps1
```

Mở http://localhost:3100/; backend ở http://localhost:8100/docs. Nếu bản cũ đang chiếm hai cổng này, giữ nguyên bản cũ và dùng:

```powershell
.\scripts\start_demo.ps1 -ApiPort 8101 -WebPort 3101
```

Script kiểm tra cổng và không tự dừng dịch vụ đang chạy. Database nằm trong `data/runs/demo.sqlite` của thư mục vừa giải nén; không sao chép đè database bản cũ. Script đặt API URL và đúng origin local. Nếu tự chạy frontend, biến `NEXT_PUBLIC_API_URL` phải trỏ tới backend tương ứng; backend dùng `APP_ENV=development` và `DEVELOPMENT_CORS_ORIGIN` là origin chính xác của frontend. Khi đổi URL API phải khởi động/build lại frontend.

Tắt bằng `scripts/stop_demo.ps1` tại đúng thư mục đã khởi động. Không tắt PID của ứng dụng khác.

## Luồng Aave khoảng hai phút

1. Trang chủ → **Bắt đầu mô phỏng**. Trong **Đổi nguồn dữ liệu**, nhập artifact Mainnet đã kiểm chứng nếu database mới chưa có. Chọn block 26045352: 454 danh mục, trong đó 109 vị thế thuộc tuyến WETH/USDC. Đây là mẫu đã xác minh, không phải toàn thị trường.
2. Mở **Danh mục người vay và mức an toàn**. Chọn **Tất cả** để bỏ giới hạn HF; bật **Chỉ tuyến WETH/USDC** để xem nhóm nghiên cứu. Tổng nợ danh mục khác khoản nợ USDC của tuyến.
3. **Thiết lập kịch bản** → **Khủng hoảng** → nhập mức giảm giá 25%. Có thể đổi thanh khoản, chi phí và arbitrage. Mở cấu hình nâng cao nếu cần. Nhấn **Chạy mô phỏng**; kết quả hiển thị đúng snapshot và cấu hình vừa gửi.
4. Đọc câu kết luận, nợ đã thanh lý, nợ thiếu bảo đảm theo mô hình, số vòng và biểu đồ. Số vị thế đủ điều kiện không tự đồng nghĩa số thanh lý đã thực thi. Tác động giá tức thời khác độ lệch còn lại sau arbitrage.
5. **So sánh kịch bản** → **Chạy và so sánh ba kịch bản**. Ứng dụng tạo ba lượt mới trên cùng snapshot, không lấy bộ số cũ để giả làm lượt chạy mới. Hoặc chọn 2–4 lượt tất định tương thích.
6. Từ kết quả chọn **Phát lại mạng lưới**. Dùng **Phát lại**, **Tạm dừng**, **Bước trước/sau**. Frame và số liệu thay đổi theo sự kiện mô phỏng. Giá DEX phản hồi vào HF theo chính sách giả định; không phải oracle Aave thực tế.
7. Khi cần Monte Carlo: quay lại thiết lập, mở nâng cao, nhập **8 lượt** và **8 bước** để demo nhanh. Nhấn **Chạy nhiều tình huống Monte Carlo**. Tần suất là kết quả trong mẫu mô phỏng có điều kiện, không phải xác suất khủng hoảng Ethereum.

## Luồng Terra khoảng hai phút

1. **Phân tích Terra 2022** → **Diễn biến khủng hoảng**. Chọn tuần khủng hoảng để nhìn giá UST/LUNA. Các dòng Anchor, nguồn cung và bảo chứng nằm trong mục khám phá cơ chế; khoảng thiếu giữ nguyên.
2. **Tái dựng bằng mô hình**: đọc RMSE, tương quan và sai số nguồn cung. Mở đối chiếu cơ chế để xem số swap do API trả về. Kết quả hiệu chỉnh trong mẫu không phải dự báo. Không cần nhấn tái tạo khi đã có kết quả lưu.
3. Mở **Cảnh báo lịch sử** từ trang cảnh báo. Chuyển Hồi cứu/Cutoff-Safe và đọc bảng bốn mốc mất neo. Cảnh báo đến muộn hoặc không xuất hiện vẫn được giữ.
4. **Thử B0–B3** → **Cần theo dõi** → **Chạy B0–B3**. Với UST 0,99, LUNA 100→90, backend hiện trả B1/B2 HIGH và B3 WATCH 50/100. Thử **Thiếu dữ liệu**, **Dữ liệu đến trễ**: ABSTAIN là chưa đủ dữ liệu đánh giá, không phải rủi ro thấp.
5. **Mô phỏng khủng hoảng** → chọn **Bất lợi** → chạy **30 lượt demo**. Xem số lượt sụp đổ và các phân vị. Khi đổi preset, giao diện báo kết quả thuộc cấu hình đã chạy trước; cần chạy lại để cập nhật.
6. Từ cảnh báo đủ dữ liệu, chọn **Đánh giá phương án thoát**. Chờ tải xong nguồn; giá tham chiếu và thời điểm được liên kết với warning run. Chọn **Chỉ có thể bán 60%**: 1.000 UST, giá bán 0,80, phí 1%, trượt giá 2% → bán giả định 600, còn 400, gross 480 USD, net 465,6 USD. Lỗ phần bán là 128,4 USD khi tham chiếu 0,99; khi tham chiếu 1 USD là 134,4 USD.
7. Thử khả năng bán toàn bộ, bằng 0, vượt vị thế hoặc chưa biết. Khi chưa biết capacity, tiền ròng không được giả thành 0. Đây là phép tính theo giả định, không phải giao dịch đã khớp thật.

## Lưu và xuất

**Kết quả đã lưu** chia Aave, Monte Carlo, cảnh báo Terra và Exit. Mở lại kết quả hoặc tải ZIP thật từ API. Các lượt cũ được giữ trong database; lịch sử Aave mặc định hiển thị 200 lượt gần nhất.

**Dữ liệu và phương pháp** giữ các route Validation, Provenance, Model Comparison, Strict Replay, Model Lab và Ablation. Không cần mở các công cụ này trong demo mặc định.

## Kiểm tra phiên bản

URL preview được nghiệm thu: http://localhost:3101/, API http://localhost:8101/. Bản cũ vẫn ở 3100/8100. Chi tiết kiểm thử nằm tại `docs/demo/evidence/v42/acceptance.json`; đọc đúng commit sản phẩm trong manifest gói nộp. CI hosted và kiểm thử local được báo cáo riêng.
