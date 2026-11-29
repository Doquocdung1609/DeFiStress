"use client";

import Link from "next/link";
import { ProductNavigation } from "../components/ProductNavigation";

const stages = [
  ["/overview", "Aave: trạng thái thị trường", "Chọn snapshot và đọc mức an toàn khoản vay."],
  ["/scenarios", "Thiết lập và chạy", "Tạo cú sốc, chạy mô phỏng và đọc kết quả."],
  ["/compare", "So sánh và phát lại", "So sánh các lượt cùng snapshot và mở mạng lưới."],
  ["/terra/historical-data", "Terra: lịch sử và tái dựng", "Quan sát UST, LUNA và đối chiếu với mô hình."],
  ["/terra/early-warning", "Cảnh báo và stress", "Đọc cảnh báo hồi cứu, thử B0–B3 và mô phỏng khủng hoảng."],
  ["/terra/exit-planner", "Thoát vị thế và lưu", "Ước tính tiền thu ròng và tải kết quả ZIP."],
] as const;

function beginGuide() {
  sessionStorage.setItem("defi-guide", "on");
  sessionStorage.removeItem("defi-guide-run");
  sessionStorage.removeItem("defi-guide-warning");
}

export default function Demo() {
  return <div className="shell">
    <ProductNavigation />
    <main className="productHome">
      <h1>Trình diễn DeFiStress</h1>
      <section className="presentationHero">
        <p className="eyebrow">Trình diễn có hướng dẫn</p>
        <h2>Từ cú sốc đến phản ứng dây chuyền</h2>
        <p>Sáu chặng để quan sát một lượt mô phỏng Aave–Uniswap và khám phá ca lịch sử Terra.</p>
        <Link className="primary" href="/overview" onClick={beginGuide}>Bắt đầu chặng 1 →</Link>
      </section>
      <div className="presentationTiles">
        {stages.map(([href, title, description], index) => <article className="panel" key={href}>
          <p className="eyebrow">Chặng {index + 1}</p>
          <h3>{title}</h3><p>{description}</p>
          <Link className="secondaryLink" href={href} onClick={beginGuide}>Mở chặng →</Link>
        </article>)}
      </div>
    </main>
  </div>;
}
