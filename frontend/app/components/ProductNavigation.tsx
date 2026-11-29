"use client";
import {PresentationProgress} from "./PresentationProgress";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const aaveSteps = [["/overview", "Trạng thái thị trường"], ["/scenarios", "Thiết lập kịch bản"], ["/compare", "Kết quả và so sánh"], ["/contagion", "Mạng lưới lây lan"]] as const;
export const terraSteps = [["/terra/historical-data", "Diễn biến khủng hoảng"], ["/terra/historical-fit", "Tái dựng bằng mô hình"], ["/terra/warning-lab", "Cảnh báo rủi ro"], ["/terra/stress-test", "Mô phỏng khủng hoảng"], ["/terra/exit-planner", "Phương án thoát vị thế"]] as const;

function activeStep(path: string) {
  if (path.startsWith("/results/")) return "/compare";
  if (["/positions", "/liquidity"].includes(path)) return "/overview";
  if (path === "/terra/early-warning") return "/terra/warning-lab";
  if (path === "/terra/mechanism-check") return "/terra/historical-fit";
  if (path === "/simulator") return "/scenarios";
  return path;
}

export function ProductNavigation() {
  const path = activeStep(usePathname());
  const item = ([href, label]: readonly [string, string]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={path === href ? "active" : ""}>{label}</Link>;
  return <aside className="sidebar productSidebar"><Link href="/" className="brand"><span className="brandMark">DS</span><span><strong>DeFiStress Lab</strong><small>Phòng mô phỏng rủi ro DeFi</small></span></Link><nav aria-label="Điều hướng chính">{item(["/", "Trang chủ"])}<details open><summary>Aave – Uniswap</summary>{aaveSteps.map(item)}</details><details open><summary>Terra 2022</summary>{terraSteps.map(item)}</details>{item(["/saved-results", "Kết quả đã lưu"])}{item(["/methods", "Dữ liệu và phương pháp"])}{item(["/guided-demo", "Trình diễn"])}</nav><PresentationProgress/><p className="productFoot">Nhóm 1 · Tiền số và công nghệ Blockchain<br/>TS Lâm Đức Dương</p></aside>;
}

export function WorkflowStepper({ kind }: {kind: "aave" | "terra"}) {
  const path = activeStep(usePathname());
  const steps = kind === "aave" ? aaveSteps : terraSteps;
  return <nav className="workflowSteps" aria-label="Các bước phân tích">{steps.map(([href,label],i)=><Link key={href} href={href} aria-current={path===href ? "step" : undefined}><span>{String(i+1).padStart(2,"0")}</span>{label}</Link>)}</nav>;
}
