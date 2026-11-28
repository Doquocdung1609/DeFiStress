import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const web = process.env.V43_FRONTEND_URL ?? "http://localhost:3103";
const api = process.env.V43_BACKEND_URL ?? "http://localhost:8103";
const out = process.env.V43_EVIDENCE_DIR ?? "v43-visual-evidence";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
page.setDefaultTimeout(16000);
const report = { web, api, checks: [], pageErrors: [], screens: [], runs: {} };
page.on("pageerror", error => report.pageErrors.push(error.message));
page.on("console", message => {
  if (message.type() === "error" && /access-control|CORS/i.test(message.text())) report.pageErrors.push(message.text());
});

async function check(name, test) {
  try {
    await test();
    report.checks.push({ name, status: "PASS" });
    console.log("PASS", name);
  } catch (error) {
    report.checks.push({ name, status: "FAIL", error: String(error) });
    console.error("FAIL", name, String(error));
  }
}

async function open(route) {
  const response = await page.goto(web + route);
  assert.equal(response?.status(), 200, route);
  await page.locator("main h1").first().waitFor();
}

async function capture(id, width = 1366) {
  await page.setViewportSize({ width, height: width === 1920 ? 1080 : 768 });
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.locator("main h1").first().isVisible());
  const name = id + "-" + width + ".png";
  await page.screenshot({ path: join(out, name), fullPage: true, animations: "disabled" });
  report.screens.push({ id, url: page.url(), width, file: name });
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  assert.ok(dimensions.content <= dimensions.viewport + 1, `${id}: width ${dimensions.content} / viewport ${dimensions.viewport}`);
}

const button = name => page.getByRole("button", { name, exact: true });
const link = name => page.getByRole("link", { name, exact: true });
const heading = text => page.getByRole("heading", { name: text, exact: true });
const guide = () => page.getByRole("navigation", { name: "Tiến trình demo" });

async function postFromPage(endpoint, action) {
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith(endpoint) && r.request().method() === "POST"),
    action(),
  ]);
  assert.ok(response.ok(), endpoint + " returned " + response.status());
  return response.json();
}

async function warn(preset) {
  await button(preset).click();
  const result = await postFromPage("/terra/demo/warnings", () => button("Chạy B0–B3").click());
  await page.locator(".warningModelGrid").waitFor();
  return result;
}

try {
  await check("01 Trang chủ và chuỗi UST", async () => {
    await open("/");
    await page.locator(".homeTrend .recharts-line").waitFor();
    await capture("01-home");
    await capture("01-home", 1920);
  });
  await check("02–04 Snapshot, phân trang vị thế, phí pool", async () => {
    await open("/overview");
    await heading("Phạm vi nghiên cứu").waitFor();
    assert.equal(await page.locator(".presentationNumber").innerText(), "109 / 454");
    await capture("02-overview");
    await open("/positions");
    for (const [id, amount] of [["e8b376f72d49", "0,09 USD"], ["dedd0d098e47", "0,02 USD"], ["a586240b4488", "0,02 USD"]]) {
      await page.getByLabel("Tìm người vay").fill("borrower-" + id);
      await page.getByRole("row").filter({ hasText: id }).getByText(amount, { exact: true }).waitFor();
    }
    await page.getByLabel("Tìm người vay").fill("");
    await page.getByLabel("Ngưỡng HF").selectOption("all");
    await button("Trang sau").click();
    await page.getByText("Trang 2/23 · 454 danh mục").waitFor();
    await capture("03-positions");
    await open("/liquidity");
    await page.getByText("0,30%", { exact: true }).first().waitFor();
    await capture("04-liquidity");
  });
  await check("05–06 Kịch bản cực đoan chạy engine và chuẩn hai vòng", async () => {
    await open("/guided-demo");
    await capture("18-guided-demo");
    await link("Bắt đầu chặng 1 →").click();
    await guide().getByRole("link", { name: "Tiếp tục" }).click();
    await page.getByRole("button", { name: /Căng thẳng cực đoan/ }).click();
    assert.equal(await page.getByLabel("Mức giảm giá WETH (%)", { exact: true }).inputValue(), "40");
    await capture("05-scenario");
    await button("Chạy kịch bản hai vòng trên snapshot chuẩn").click();
    await page.waitForURL("**/results/**");
    const id = page.url().split("/").at(-1);
    await heading("Thanh lý trực tiếp và bổ sung").waitFor();
    const result = await (await page.request.get(api + "/api/v1/runs/" + id)).json();
    const scenarios = await (await page.request.get(api + "/api/v1/scenarios")).json();
    assert.equal(scenarios.find(scenario => scenario.id === result.scenario_id)?.snapshot_id, "real-18843e5d109b092f268a");
    assert.equal(result.result.metrics.cascade_depth, 2);
    assert.equal(result.result.metrics.total_liquidated_debt_usdc, 38434.7734755);
    report.runs.cascade = id;
    report.cascade = result.result.metrics;
    await capture("06-result");
    await capture("06-result", 1920);
  });
  await check("07 Compare tạo ba lượt mới cùng snapshot", async () => {
    await open("/compare");
    const result = await postFromPage("/api/v1/runs/compare", () => button("Chạy và so sánh ba kịch bản").click());
    assert.equal(result.runs.length, 3);
    assert.equal(new Set(result.runs.map(row => row.run_id)).size, 3);
    report.runs.compare = result.runs.map(row => row.run_id);
    await heading("Đối chiếu cấu hình và kết quả").waitFor();
    await capture("07-compare");
  });
  await check("08/25 Phát lại hai vòng và giữ run ID", async () => {
    await page.goto(web + "/compare");
    await guide().getByRole("link", { name: "Tiếp tục" }).click();
    await page.waitForURL(url => url.pathname === "/contagion");
    assert.equal(new URL(page.url()).searchParams.get("run"), report.runs.cascade);
    await button("Bước sau").click();
    await button("Bước sau").click();
    assert.match(await page.locator(".pathNarrative").innerText(), /Vòng 2/);
    await capture("25-guided-graph");
    await guide().getByRole("button", { name: "Thoát hướng dẫn" }).click();
    await capture("08-graph", 1920);
  });
  await check("09 Monte Carlo quy mô demo", async () => {
    await open("/scenarios");
    await page.getByText("Cấu hình nâng cao · vốn, độ trễ, seed, số bước", { exact: true }).click();
    await page.getByLabel("Số lượt Monte Carlo", { exact: true }).fill("6");
    await button("Monte Carlo").click();
    await page.waitForURL("**/results/**");
    await page.getByText("Số lượt mô phỏng", { exact: true }).waitFor();
    const id = page.url().split("/").at(-1);
    const result = await (await page.request.get(api + "/api/v1/runs/" + id)).json();
    assert.equal(result.result.monte_carlo.distributions.bad_debt.length, 6);
    report.runs.monteCarlo = id;
    await capture("09-monte-carlo");
  });
  await check("10–12 Lịch sử, tái dựng và cảnh báo Cutoff-Safe", async () => {
    await open("/terra/historical-data");
    await page.getByLabel("Historical chart range").waitFor();
    await capture("10-terra-history");
    await open("/terra/historical-fit");
    await page.getByText("Tương quan UST", { exact: true }).waitFor();
    await capture("11-terra-fit");
    await open("/terra/early-warning");
    await button("Cutoff-Safe").click();
    await page.getByText("Các mốc mất neo", { exact: true }).waitFor();
    await capture("12-terra-historical-warning");
  });
  await check("13/26 B0–B3 và dữ liệu thiếu", async () => {
    await open("/terra/warning-lab");
    const warning = await warn("Cần theo dõi");
    assert.equal(warning.models.B1.level, "HIGH");
    assert.equal(warning.models.B2.level, "HIGH");
    assert.equal(warning.models.B3.level, "WATCH");
    assert.equal(Number(warning.models.B3.score.numerator) / Number(warning.models.B3.score.denominator), 0.5);
    report.runs.warning = warning.id;
    await capture("13-warning-lab");
    const missing = await warn("Thiếu dữ liệu");
    assert.equal(missing.models.B3.level, "ABSTAIN");
    assert.equal(missing.models.B3.score, null);
    await capture("26-warning-missing");
  });
  await check("14 Stress Test Terra mới", async () => {
    await open("/terra/stress-test");
    await button("Bất lợi").click();
    const result = await postFromPage("/terra/stress-test", () => button("Chạy 30 lượt demo").click());
    assert.equal(result.runs, 30);
    await page.getByText("Số lượt sụp đổ", { exact: true }).waitFor();
    await capture("14-stress-test");
  });
  await check("15/27 Warning → Exit và khả năng bán chưa biết", async () => {
    await open("/terra/exit-planner?warning_run=" + report.runs.warning);
    await page.getByText("Đã liên kết cảnh báo tổng hợp", { exact: true }).waitFor();
    assert.equal(await page.getByLabel("Warning price", { exact: true }).inputValue(), "0.99");
    await page.getByLabel("Chọn tình huống thanh khoản").selectOption("partial");
    const exit = await postFromPage("/terra/demo/exits", () => button("Tính phương án").click());
    assert.equal(Number(exit.calculation.net_usd), 465.6);
    assert.equal(Number(exit.calculation.modeled_loss_usd), 128.4);
    assert.equal(exit.source_warning.run_id, report.runs.warning);
    report.runs.exit = exit.id;
    await page.locator(".exitCostTable").waitFor();
    await capture("15-exit");
    await page.getByLabel("Chọn tình huống thanh khoản").selectOption("unknown");
    const unknown = await postFromPage("/terra/demo/exits", () => button("Tính phương án").click());
    assert.equal(unknown.execution_status, "NOT_VERIFIABLE");
    assert.equal(unknown.calculation.net_usd, null);
    await page.getByText("Chưa thể xác minh", { exact: true }).waitFor();
    await capture("27-exit-unknown");
  });
  await check("16 Lịch sử, mở trực tiếp và ZIP", async () => {
    await open("/saved-results");
    await button("Cảnh báo Terra").click();
    await link("Mở kết quả").first().waitFor();
    await capture("16-saved-results");
    await open("/terra/demo-runs?run=" + report.runs.warning);
    await heading("Cảnh báo B0–B3 đã lưu").waitFor();
    const exportUrl = await link("Tải kết quả ZIP").getAttribute("href");
    const response = await page.request.get(exportUrl);
    assert.ok(response.ok());
    assert.equal((await response.body()).subarray(0, 2).toString(), "PK");
    await page.reload();
    await heading("Cảnh báo B0–B3 đã lưu").waitFor();
  });
  const researchScreens = [
    ["17-methods", "/methods", null],
    ["19a-provenance", "/provenance", ".definition"],
    ["19b-validation", "/validation", ".validationGrid"],
    ["20-terra-sources", "/terra/data-sources", ".content .panel"],
    ["21a-model-comparison", "/terra/model-comparison", ".content .panel"],
    ["21b-mechanism-check", "/terra/mechanism-check", ".content .panel"],
    ["22a-model-lab", "/terra/model-lab", ".content .panel"],
    ["22b-replay", "/terra/replay", ".content .emptyState, .content .panel"],
    ["23-ablation", "/terra/ablation", ".content .emptyState, .content .panel"],
    ["24a-benchmark", "/terra/benchmark", ".content .emptyState, .content .panel"],
    ["24b-counterfactual", "/terra/counterfactual", ".content .panel"],
  ];
  for (const [id, route, selector] of researchScreens) await check(id, async () => {
    await open(route);
    if (selector) await page.locator(selector).first().waitFor();
    await capture(id);
  });
  await check("Không có JavaScript hoặc CORS errors", async () => assert.deepEqual(report.pageErrors, []));
} finally {
  await writeFile(join(out, "browser-qa.json"), JSON.stringify(report, null, 2) + "\n");
  await browser.close();
}
if (report.checks.some(check => check.status === "FAIL")) process.exitCode = 1;
