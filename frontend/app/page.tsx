import Link from "next/link";
import { ProductNavigation } from "./components/ProductNavigation";
import { HomeTerraTrend } from "./components/HomeTerraTrend";

export default function Home() {
  return <div className="shell">
    <ProductNavigation />
    <main className="productHome">
      <header className="presentationHero homeHero">
        <div>
        <p className="eyebrow">PHÒNG MÔ PHỎNG RỦI RO TÀI CHÍNH PHI TẬP TRUNG</p>
        <h1>Hiểu rủi ro.<br />Mô phỏng phản ứng.</h1>
        <p>Khám phá vòng phản hồi thanh lý trên Aave–Uniswap và phân tích diễn biến khủng hoảng Terra 2022.</p>
        <Link className="primary" href="/guided-demo">Bắt đầu trình diễn</Link>
        </div>
        <div className="heroRisk" aria-label="Các yếu tố của rủi ro hệ thống">
          <span>Giá</span><strong>Rủi ro hệ thống</strong><span>Dư nợ</span>
          <span>Tác nhân</span><span>Thanh khoản</span>
        </div>
      </header>
      <div className="caseCards">
        <article>
          <h2>Thanh lý dây chuyền</h2>
          <span>Aave V3 và Uniswap V3</span>
          <div className="homeMechanism">
            <div className="presentationFlow"><span>WETH giảm giá</span> → <span>Aave xét thanh lý</span> → <span>Bán WETH trên Uniswap</span></div>
            <p>↳ Phản hồi giá có điều kiện</p>
          </div>
          <p>Quan sát tác động giá và phản hồi định giá có điều kiện.</p>
          <Link className="primary" href="/overview">Bắt đầu mô phỏng →</Link>
        </article>
        <article>
          <h2>Khủng hoảng Terra 2022</h2>
          <span>Giá UST lịch sử · USD</span>
          <HomeTerraTrend />
          <p>Quan sát mất neo, tái dựng cơ chế và đánh giá phương án ứng phó.</p>
          <Link className="primary" href="/terra/historical-data">Khám phá Terra →</Link>
        </article>
      </div>
      <section className="panel">
        <h2>Từ dữ liệu đến kết quả</h2>
        <div className="presentationFlow"><span>Dữ liệu</span> → <span>Thiết lập</span> → <span>Mô phỏng</span> → <span>Giải thích</span> → <span>Lưu và xuất</span></div>
      </section>
    </main>
  </div>;
}
