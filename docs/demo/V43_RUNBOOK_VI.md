# Hướng dẫn trình diễn DeFiStress V4.3

## Khởi động

Tại thư mục mã nguồn đã giải nén, dùng Python 3.12, Node.js 22 và pnpm 10.

```powershell
.\scripts\bootstrap.ps1
.\scripts\start_demo.ps1 -ApiPort 8103 -WebPort 3103
```

Mở [DeFiStress V4.3](http://localhost:3103/) hoặc [trình diễn có hướng dẫn](http://localhost:3103/guided-demo). API ở [cổng 8103](http://localhost:8103/docs). Nếu hai cổng đã có đúng bản preview, mở ngay đường dẫn. Mỗi thư mục cài đặt có cơ sở dữ liệu riêng tại `data/runs/demo.sqlite`. Bản V4.2 của nhóm dùng cổng 3101 và API 8101.

## Aave và Uniswap

1. Chọn **Bắt đầu chặng 1**. Trong **Đổi nguồn dữ liệu**, chọn snapshot Ethereum đã lưu tại block **26.045.352**. Nếu cơ sở dữ liệu mới chưa có, dùng nút nhập snapshot Mainnet đã kiểm chứng.
2. Giới thiệu hai mẫu số. Toàn bộ mẫu có 454 danh mục, trong đó 109 vị thế thuộc tuyến mô phỏng WETH/USDC. Mở **Danh mục người vay** để lọc theo HF hoặc tuyến.
3. Chọn **Thiết lập kịch bản** → **Căng thẳng cực đoan** → **Chạy kịch bản hai vòng trên snapshot chuẩn**. Cấu hình đối chứng giảm giá WETH 40% và giảm thanh khoản 90%. Đây là kịch bản cực đoan của mô hình giả định.
4. Trong kết quả, đọc **Thanh lý trực tiếp và bổ sung** và **Tác động giá và arbitrage**. Lượt kiểm tra trên snapshot chuẩn ghi nhận hai vòng và 38.434,77 USDC nợ thanh lý. Lượng nợ thiếu bảo đảm được trình bày riêng theo USD.
5. Chọn **Phát lại mạng lưới**. Dùng **Bước sau** để đi từ ban đầu đến vòng 1 rồi vòng 2. Giải thích rằng giá DEX đi vào chỉ số an toàn qua chính sách định giá của mô hình.
6. Chọn **So sánh kịch bản** → **Chạy và so sánh ba kịch bản**. Đọc nợ thanh lý, số vòng và độ lệch giá theo từng cấu hình. Dùng lịch sử để mở các lượt đã chạy. Nếu thử Monte Carlo, đặt 6 lượt trong nâng cao để trình diễn nhanh.

## Terra 2022

1. Mở **Diễn biến khủng hoảng** rồi chọn **Tuần khủng hoảng**. Giới thiệu giá UST, LUNA và mức neo. Anchor, nguồn cung và bảo chứng nằm trong phần mở rộng.
2. Mở **Tái dựng bằng mô hình** để đối chiếu đường giá và xem kiểm tra cơ chế phát hành LUNA. Kết quả tái dựng được đánh giá trong mẫu.
3. Mở **Cảnh báo lịch sử** để đọc mốc cảnh báo và bốn ngưỡng mất neo. Chuyển **Hồi cứu** và **Cutoff-Safe** để xem dữ liệu được phép dùng ở từng chế độ.
4. Trong **Thử B0–B3**, chọn **Cần theo dõi** rồi chạy. API trả B1 và B2 rủi ro cao, B3 theo dõi với 50/100 điểm. Với đầu vào thiếu hoặc đến trễ, đọc trạng thái của từng mô hình.
5. Mở **Đánh giá phương án thoát** từ lượt cảnh báo. Chọn bán 60%, giữ 1.000 UST, giá bán 0,80 USD, phí 1% và trượt giá 2%. Với giá tham chiếu 0,99 USD, thu ròng 465,60 USD và lỗ trên phần bán 128,40 USD theo giả định. Chọn **Chưa biết khả năng bán** để thấy các giá trị phụ thuộc được để trống.
6. Trong **Mô phỏng khủng hoảng**, chọn **Bất lợi** và chạy 30 lượt demo. Đọc số lượt sụp đổ và dải phân vị của cấu hình đã chạy.

## Lưu và mở lại kết quả

Mở **Kết quả đã lưu**, chọn nhóm cần xem và dùng **Mở kết quả** hoặc **Tải ZIP**. Dùng **Đánh dấu demo** để lọc các lượt sẽ trình diễn. Phần **Dữ liệu và phương pháp** chứa nguồn, kiểm tra và công cụ nghiên cứu nâng cao.
