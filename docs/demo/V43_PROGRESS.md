# Triển khai giao diện trình diễn V4.3

Nhánh `codex/v43-presentation` tiếp tục PR #63 từ `ab6418f915fb0ae7efaa23467d43b93cb528ce3f`. Preview ở `localhost:3103`, API ở `localhost:8103`. Bản V4.2 vẫn mở ở `localhost:3101`.

## Kiểm tra ứng dụng

- Snapshot block 26.045.352 có 454 danh mục và 109 vị thế thuộc tuyến WETH/USDC. Ba món nợ nhỏ hiển thị 0,09 USD, 0,02 USD và 0,02 USD theo tổng nợ danh mục.
- Lượt kiểm tra `9f5f53df-af86-4169-a7bf-35d07b3963f9` chạy đúng cấu hình `grid_-40_90`, cho 2 vòng và 38.434,7734755 USDC nợ thanh lý. Compare chạy ba lượt mới cùng snapshot. API trả 422 khi đối chiếu với lượt fixture khác snapshot.
- Terra đã kiểm tra giá lịch sử, bản tái dựng, Cutoff-Safe, B3 50/100 và ABSTAIN khi thiếu hoặc trễ dữ liệu. Stress Test chạy 30 lượt. Exit liên kết warning run, giá tham chiếu 0,99 USD cho 465,60 USD thu ròng và 128,40 USD lỗ phần bán theo giả định. Bán toàn bộ, bằng 0 và chưa biết khả năng bán được kiểm tra riêng.
- 42 Vitest, ESLint, production build với Webpack và kiểm tra TypeScript trong build. Turbopack từ chối junction node_modules nằm ngoài dự án trên máy preview.
- 23 nhóm browser smoke và 5 kiểm tra bổ sung đạt. Gồm tải lại, quay lại/tiến lên với warning run, phát lại hai vòng, ZIP có chữ ký PK và sáu biến thể ablation qua API. Báo cáo trình duyệt và ảnh lưu cùng bộ QA cục bộ.

## Đối chiếu 27 mẫu thiết kế

| Mẫu | Màn hình thực tế | Chi tiết khi đối chiếu |
|---|---|---|
| 01 | `/` | Hero navy, hai ca độc lập, giá UST từ API |
| 02 | `/overview` | HF tách tại đúng ngưỡng 1, thanh phạm vi 109/454 |
| 03 | `/positions` | Lọc HF và tuyến, tìm người vay, phân trang và nợ USD/USDC riêng |
| 04 | `/liquidity` | Độ sâu ngang theo pool, đường bán WETH, giữ đồ thị độ sâu 1/2/5% |
| 05 | `/scenarios` | Bốn thẻ chính, preview giá và thanh khoản, Bất lợi trong nâng cao |
| 06 | `/results/:id` | Hai vòng, nợ theo thành phần, tác động giá tách độ lệch |
| 07 | `/compare` | Hai biểu đồ tiền ở đầu, các đại lượng còn lại thu gọn |
| 08 | `/contagion?run=…` | Canvas và phát lại cạnh nhau, KPI theo frame sự kiện |
| 09 | `/results/:id` Monte Carlo | Dùng lượt demo 6 đường để kiểm tra, giữ CDF và phân vị của API |
| 10 | `/terra/historical-data` | Hai biểu đồ giá, chọn khoảng và gấp dữ liệu cơ chế |
| 11 | `/terra/historical-fit` | Biểu đồ thực tế/tái dựng, cung LUNA và chi tiết mint |
| 12 | `/terra/early-warning` | Timeline và bảng bốn ngưỡng, số theo chế độ đã chọn |
| 13 | `/terra/warning-lab` | Form và đồng hồ B3, bốn thẻ kết quả |
| 14 | `/terra/stress-test` | Ba thanh tham số chính, dải phân vị theo lượt đã chạy |
| 15 | `/terra/exit-planner?warning_run=…` | Liên kết nguồn, thanh phân bổ, bảng chi phí theo API |
| 16 | `/saved-results` | Lọc loại, tìm kiếm, đánh dấu demo, phân trang, mở và tải |
| 17 | `/methods` | Các thẻ phương pháp liên kết công cụ thực |
| 18 | `/guided-demo` | Sáu chặng có bước điều hướng |
| 19 | `/provenance`, `/validation` | Hai route riêng để giữ nguồn và kiểm tra hiện có |
| 20 | `/terra/data-sources` | Hai cột chuỗi quan sát và kênh chưa đủ dữ liệu |
| 21 | `/terra/model-comparison`, `/terra/mechanism-check` | Bảng và kết quả cơ chế tách theo route |
| 22 | `/terra/model-lab`, `/terra/replay` | Giữ trạng thái chọn dữ liệu và chờ chạy |
| 23 | `/terra/ablation` | Biểu đồ và bảng từ sáu biến thể trả về |
| 24 | `/terra/benchmark`, `/terra/counterfactual` | Kiểm tra trạng thái trước khi chạy trên hai route |
| 25 | `/contagion?run=…` Guided | Nút bước kế tiếp và lượt chạy trong URL, điều hướng nằm ở sidebar |
| 26 | `/terra/warning-lab` dữ liệu thiếu | B3 không có điểm, trạng thái B0–B3 độc lập |
| 27 | `/terra/exit-planner` chưa biết | Giá trị phụ thuộc khả năng bán để trống |

Ảnh thực tế và đối chiếu được chụp trong Chrome. Bảng dài giữ chức năng cuộn và các trang kỹ thuật giữ mật độ thông tin cao hơn luồng trình diễn. Không sửa dữ liệu đã khóa hoặc mã mô phỏng.
