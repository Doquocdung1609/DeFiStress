import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dashboard = readFileSync(new URL("../app/components/terra/TerraDashboard.tsx", import.meta.url), "utf8");

describe("Terra presentation dashboard", () => {
  it("renders the historical workflow with Vietnamese interpretation limits", () => {
    expect(dashboard).toContain("Historical Fit");
    expect(dashboard).toContain("Early Warning");
    expect(dashboard).toContain("Stress Test");
    expect(dashboard).toContain("Diễn biến khủng hoảng Terra 2022");
    expect(dashboard).toContain("không phải xác suất khủng hoảng thực tế");
  });

  it("keeps fixture cohorts out of the historical evidence page", () => {
    const historicalStart = dashboard.indexOf("function DemoHistoricalData");
    const historicalEnd = dashboard.indexOf("function HistoricalFitScreen");
    const historicalPage = dashboard.slice(historicalStart, historicalEnd);
    expect(historicalPage).not.toContain("Fixture cohort");
    expect(historicalPage).toContain("thiếu dữ liệu trước đó");
  });
});
