"use client";
import {PresentationProgress} from "./PresentationProgress";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const aaveSteps = [["/overview", "Trạng thái thị trường"], ["/scenarios", "Thiết lập kịch bản"], ["/compare", "Kết quả và so sánh"], ["/contagion", "Mạng lưới lây lan"]] as const;
export const terraSteps = [["/terra/historical-data", "Diễn biến khủng hoảng"], ["/terra/historical-fit", "Tái dựng bằng mô hình"], ["/terra/warning-lab", "Cảnh báo rủi ro"], ["/terra/stress-test", "Mô phỏng khủng hoảng"], ["/terra/exit-planner", "Phương án thoát vị thế"]] as const;

export function ProductNavigation() {
  const path = usePathname();
  const terra = path.startsWith("/terra/") && path !== "/terra/demo-runs" && path !== "/saved-results";
  const aave = !terra && path !== "/" && path !== "/methods" && path !== "/terra/demo-runs" && path !== "/saved-results";
  const item = ([href, label]: readonly [string, string]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={path === href ? "active" : ""}>{label}</Link>;
  return <aside className="sidebar productSidebar"><Link href="/" className="brand"><span className="brandMark">DS</span><span><strong>DeFiStress Lab</strong><small>Phòng mô phỏng rủi ro DeFi</small></span></Link><nav aria-label="Điều hướng chính">{item(["/", "Trang chủ"])}<details open={aave} key={`aave-${aave}`}><summary>Mô phỏng Aave – Uniswap</summary>{aaveSteps.map(item)}</details><details open={terra} key={`terra-${terra}`}><summary>Phân tích Terra 2022</summary>{terraSteps.map(item)}</details>{item(["/saved-results", "Kết quả đã lưu"])}{item(["/methods", "Dữ liệu và phương pháp"])}</nav><PresentationProgress/><p className="productFoot">Nhóm 1 · Tiền số và công nghệ Blockchain<br/>TS Lâm Đức Dương</p></aside>;
}

export function WorkflowStepper({ kind }: {kind: "aave" | "terra"}) {
  const path = usePathname();
  const steps = kind === "aave" ? aaveSteps : terraSteps;
  return <nav className="workflowSteps" aria-label="Các bước phân tích">{steps.map(([href,label],i)=><Link key={href} href={href} aria-current={path===href ? "step" : undefined}><span>{String(i+1).padStart(2,"0")}</span>{label}</Link>)}</nav>;
}
