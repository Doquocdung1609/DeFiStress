"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const steps = [
  ["/overview", "Thị trường Aave"], ["/scenarios", "Thiết lập và chạy"],
  ["/compare", "So sánh lượt chạy"], ["/contagion", "Phát lại mạng lưới"],
  ["/terra/historical-data", "Diễn biến Terra"], ["/terra/historical-fit", "Tái dựng"],
  ["/terra/early-warning", "Cảnh báo lịch sử"], ["/terra/warning-lab", "Thử B0–B3"],
  ["/terra/stress-test", "Stress Test"], ["/terra/exit-planner", "Phương án thoát"],
  ["/saved-results", "Lưu và xuất kết quả"],
] as const;

export function PresentationProgress() {
  const path = usePathname();
  const [enabled, setEnabled] = useState(false);
  const [run, setRun] = useState("");
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setEnabled(sessionStorage.getItem("defi-guide") === "on");
      if (path.startsWith("/results/")) sessionStorage.setItem("defi-guide-run", path.split("/")[2]);
      setRun(sessionStorage.getItem("defi-guide-run") ?? "");
    });
    return () => cancelAnimationFrame(frame);
  }, [path]);
  if (!enabled) return null;
  const current = path.startsWith("/results/") ? 1 : steps.findIndex(([href]) => href === path);
  if (current < 0) return null;
  const link = (index: number) => {
    const href = steps[index][0];
    if (href === "/contagion" && run) return href + "?run=" + encodeURIComponent(run);
    const warning = href === "/terra/exit-planner" ? sessionStorage.getItem("defi-guide-warning") : null;
    return warning ? href + "?warning_run=" + encodeURIComponent(warning) : href;
  };
  return <nav className="panel presentationProgress" aria-label="Tiến trình demo">
    <strong>Bước {current + 1}/{steps.length} · {steps[current][1]}</strong>
    <progress max={steps.length} value={current + 1} />
    {current > 0 && <Link href={link(current - 1)}>Quay lại</Link>}
    {current < steps.length - 1 && <Link href={link(current + 1)}>Tiếp tục</Link>}
    <button onClick={() => {
      sessionStorage.removeItem("defi-guide");
      sessionStorage.removeItem("defi-guide-run");
      sessionStorage.removeItem("defi-guide-warning");
      setEnabled(false);
    }}>Thoát hướng dẫn</button>
  </nav>;
}
