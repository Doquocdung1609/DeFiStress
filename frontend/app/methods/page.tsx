import Link from "next/link";
import { ProductNavigation } from "../components/ProductNavigation";

const groups = [
  ["Mô hình tác tử", "Người vay, tác nhân thanh lý và tác nhân arbitrage tương tác theo cấu hình mô phỏng.", [["/scenarios", "Thiết lập kịch bản"], ["/validation", "Kiểm tra mô hình"]]],
  ["Mô phỏng Monte Carlo", "Thay đổi các điều kiện đầu vào để xem phân bố kết quả trong mô hình.", [["/scenarios", "Chạy Monte Carlo"], ["/saved-results", "Mở các lượt đã lưu"]]],
  ["Mạng lưới lây lan", "Theo dõi đường bán tài sản thế chấp, tác động giá DEX và phản hồi định giá có điều kiện.", [["/contagion", "Mở mạng lưới"], ["/liquidity", "Xem thanh khoản Uniswap"]]],
  ["Terra 2022", "Đối chiếu diễn biến giá và cơ chế phát hành LUNA. Cảnh báo hồi cứu và thử nghiệm giả định có phạm vi riêng.", [["/terra/data-sources", "Nguồn dữ liệu Terra"], ["/terra/early-warning", "Cảnh báo lịch sử"], ["/terra/mechanism-check", "Cơ chế phát hành LUNA"], ["/terra/model-comparison", "So sánh mô hình"]]],
  ["Dữ liệu on-chain và xử lý off-chain", "Snapshot ghi nhận trạng thái Ethereum tại một block. Ứng dụng dùng trạng thái đã lưu để mô phỏng cục bộ.", [["/provenance", "Snapshot và nguồn dữ liệu"], ["/positions", "Danh mục người vay"]]],
  ["Công cụ nghiên cứu nâng cao", "Khám phá cấu hình, phát lại và đối chiếu từng cơ chế trong mô hình Terra.", [["/terra/model-lab", "Thử nghiệm mô hình"], ["/terra/replay", "Phát lại cấu hình cố định"], ["/terra/ablation", "Loại bỏ từng cơ chế"], ["/terra/benchmark", "Đối chuẩn"], ["/terra/counterfactual", "Phản thực"]]],
] as const;

export default function Methods() {
  return <div className="shell">
    <ProductNavigation />
    <main className="productHome">
      <h1>Dữ liệu và phương pháp</h1>
      <p className="productIntro">Tìm nguồn dữ liệu, cách mô hình tính kết quả và các công cụ kiểm chứng.</p>
      <div className="presentationTiles">
        {groups.map(([title, description, links]) => <article className="panel" key={title}>
          <h2>{title}</h2>
          <p>{description}</p>
          <ul>{links.map(([href, label]) => <li key={href}><Link href={href}>{label} →</Link></li>)}</ul>
        </article>)}
      </div>
    </main>
  </div>;
}
