"use client";

import Link from "next/link";
import { ProductNavigation, WorkflowStepper } from "../ProductNavigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type {
  TerraBenchmark,
  TerraEarlyWarning,
  TerraExtendedObservation,
  TerraHistoricalFit,
  TerraManifest,
  TerraMechanismCheck,
  TerraObservation,
  TerraReplay,
  TerraStressResult,
} from "@/lib/api";
import { API_URL, api, money } from "@/lib/api";
import { terraStatusLabel } from "@/lib/terra";
import { DemoRunHistory, IllustrativeExitDemo, SyntheticWarningDemo } from "./DemoControls";
import {
  EarlyWarningTimeline,
  ExtendedHistoricalChart,
  FitComparisonChart,
  HistoricalChart,
  ReplayChart,
  StressFanChart,
} from "./TerraCharts";

/* const nav = [
  ["overview", "Overview"],
  ["historical-data", "Historical Data"],
  ["historical-fit", "Historical Fit"],
  ["early-warning", "Early Warning"],
  ["warning-lab", "Synthetic B0–B3"],
  ["exit-planner", "Exit Calculator"],
  ["demo-runs", "Saved Demo Runs"],
  ["stress-test", "Stress Test"],
  ["model-comparison", "Model Comparison"],
  ["mechanism-check", "Mechanism Check"],
  ["data-sources", "Data Sources"],
  ["model-lab", "Advanced · Model Lab"],
  ["replay", "Advanced · Strict Replay"],
  ["ablation", "Advanced · Ablation"],
] as const; */

const defaultRequest = {
  dataset_version: "terra_fixture_v1",
  calibration_start: "2022-05-01T00:00:00Z",
  calibration_end: "2022-05-06T23:59:59Z",
  cutoff_timestamp: "2022-05-06T23:59:59Z",
  evaluation_start: "2022-05-07T00:00:00Z",
  evaluation_end: "2022-05-13T23:59:59Z",
  model_name: "ABM",
  mode: "OUT_OF_SAMPLE_REPLAY",
  seed: 20220506,
  parameters: { reaction_delay_hours: 0, price_impact_coefficient: 0.24 },
};

type Status = {
  default_cutoff: string;
  default_evaluation: string[];
  datasets: TerraManifest[];
  historical_sources: Array<{ source: string; status: string; reason: string }>;
  fixture_warning: string;
};

type Cohorts = { status: string; warning?: string; cohorts: Array<{ cohort: string; anchor_balance: number; share: number }> };
type ExperimentResult = { id: string; status: string; ablation_results?: Array<{ variant: string; metrics: Record<string, number | null> }>; label?: string; historical_replay?: TerraReplay; counterfactual_replay?: TerraReplay };

type DemoData = {
  dataset: { dataset_version: string; status: string; row_count: number; quality_classes: Record<string, string>; quarantined_variables: string[] };
  observations: TerraExtendedObservation[];
};

const defaultStress = {
  withdrawal_pressure: 1,
  liquidity_capacity: 0.55,
  arbitrage_capacity: 0.55,
  confidence_sensitivity: 1,
  outside_holder_exit: 0.004,
  reserve_intervention: 0,
  horizon_hours: 168,
  initial_shock: 0.015,
  redemption_friction: 0.02,
  runs: 100,
  seed: 20220506,
};

export function TerraDashboard({ section }: { section: string }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [datasetVersion, setDatasetVersion] = useState(defaultRequest.dataset_version);
  const [observations, setObservations] = useState<TerraObservation[]>([]);
  const [cohorts, setCohorts] = useState<Cohorts | null>(null);
  const [replay, setReplay] = useState<TerraReplay | null>(null);
  const [benchmark, setBenchmark] = useState<TerraBenchmark | null>(null);
  const [experiment, setExperiment] = useState<ExperimentResult | null>(null);
  const [demoData, setDemoData] = useState<DemoData | null>(null);
  const [historicalFit, setHistoricalFit] = useState<TerraHistoricalFit | null>(null);
  const [earlyWarning, setEarlyWarning] = useState<TerraEarlyWarning | null>(null);
  const [earlyWarningMode, setEarlyWarningMode] = useState<"RETROSPECTIVE" | "CUTOFF_SAFE">("RETROSPECTIVE");
  const [stress, setStress] = useState<TerraStressResult | null>(null);
  const [stressForm, setStressForm] = useState(defaultStress);
  const [mechanism, setMechanism] = useState<TerraMechanismCheck | null>(null);
  const [model, setModel] = useState("ABM");
  const [seed, setSeed] = useState(20220506);
  const [reactionDelay, setReactionDelay] = useState(0);
  const [priceImpact, setPriceImpact] = useState(0.24);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDataset = useCallback(async (version: string) => {
    const encoded = encodeURIComponent(version);
    const [seriesData, cohortData] = await Promise.all([
      api<{ dataset: TerraManifest; observations: TerraObservation[] }>(`/api/v1/terra/timeseries?dataset_version=${encoded}`),
      api<Cohorts>(`/api/v1/terra/wallet-cohorts?dataset_version=${encoded}`),
    ]);
    setObservations(seriesData.observations);
    setCohorts(cohortData);
  }, []);

  const loadEpoch = useRef(0);
  const load = useCallback(async () => {
    const epoch = ++loadEpoch.current;
    if (["warning-lab", "exit-planner", "demo-runs"].includes(section)) return;
    setBusy(true);setError(null);
    try {
      const statusData = await api<Status>("/api/v1/terra/status");
      if(epoch!==loadEpoch.current)return;
      setStatus(statusData);
      const jobs: Promise<unknown>[]=[];
      const fetchPart=<T,>(path:string, setter:(value:T)=>void)=>api<T>(path).then(value=>{if(epoch===loadEpoch.current)setter(value);});
      if(["overview","historical-data","data-sources"].includes(section))jobs.push(fetchPart<DemoData>("/api/v1/terra/demo/historical-data",setDemoData));
      if(["overview","historical-fit","model-comparison"].includes(section))jobs.push(fetchPart<TerraHistoricalFit>("/api/v1/terra/historical-fit/latest",setHistoricalFit));
      if(["historical-fit","mechanism-check"].includes(section))jobs.push(fetchPart<TerraMechanismCheck>("/api/v1/terra/mechanism-check",setMechanism));
      if(section==="early-warning")jobs.push(fetchPart<TerraEarlyWarning>("/api/v1/terra/early-warning?mode=RETROSPECTIVE",setEarlyWarning));
      if(section==="stress-test")jobs.push(fetchPart<TerraStressResult>("/api/v1/terra/stress-test/latest",setStress));
      if(["model-lab","replay","ablation","wallet-dynamics","benchmark","counterfactual"].includes(section)){
        const preferred=preferredDataset(statusData.datasets);setDatasetVersion(preferred.dataset_version);jobs.push(loadDataset(preferred.dataset_version));
      }
      const outcomes=await Promise.allSettled(jobs);
      const failures=outcomes.filter((x):x is PromiseRejectedResult=>x.status==="rejected");
      if(failures.length&&epoch===loadEpoch.current)setError(failures.map(x=>String(x.reason)).join("; "));
    } catch(cause){if(epoch===loadEpoch.current)setError(cause instanceof Error?cause.message:"Không tải được dữ liệu Terra.");}
    finally{if(epoch===loadEpoch.current)setBusy(false);}
  },[loadDataset,section]);
  useEffect(()=>{const invalidate=()=>{loadEpoch.current+=1;};const timer=window.setTimeout(()=>void load(),0);return()=>{window.clearTimeout(timer);invalidate();};},[load]);

  const request = useMemo(() => ({
    ...defaultRequest,
    dataset_version: datasetVersion,
    model_name: model,
    seed,
    parameters: { reaction_delay_hours: reactionDelay, price_impact_coefficient: priceImpact },
  }), [datasetVersion, model, priceImpact, reactionDelay, seed]);

  async function runReplay() {
    await perform(async () => setReplay(await api<TerraReplay>("/api/v1/terra/replays", { method: "POST", body: JSON.stringify(request) })));
  }

  async function runBenchmark() {
    await perform(async () => setBenchmark(await api<TerraBenchmark>("/api/v1/terra/benchmark", { method: "POST", body: JSON.stringify(request) })));
  }

  async function runAblation() {
    await perform(async () => setExperiment(await api<ExperimentResult>("/api/v1/terra/ablation", { method: "POST", body: JSON.stringify(request) })));
  }

  async function runCounterfactual() {
    const body = { ...request, overrides: { reaction_delay_hours: 6, price_impact_coefficient: 0.18 } };
    await perform(async () => setExperiment(await api<ExperimentResult>("/api/v1/terra/counterfactual", { method: "POST", body: JSON.stringify(body) })));
  }

  async function changeEarlyWarningMode(mode: "RETROSPECTIVE" | "CUTOFF_SAFE") {
    setEarlyWarningMode(mode);
    await perform(async () => setEarlyWarning(await api<TerraEarlyWarning>(`/api/v1/terra/early-warning?mode=${mode}`)));
  }

  async function runHistoricalFit() {
    await perform(async () => setHistoricalFit(await api<TerraHistoricalFit>("/api/v1/terra/historical-fit", { method: "POST" })));
  }

  async function runStress(runs: number) {
    const body = { ...stressForm, runs };
    await perform(async () => setStress(await api<TerraStressResult>("/api/v1/terra/stress-test", { method: "POST", body: JSON.stringify(body) })));
  }

  async function perform(action: () => Promise<void>) {
    try {
      setBusy(true);
      setError(null);
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Experiment failed.");
    } finally {
      setBusy(false);
    }
  }

  const manifest = status?.datasets.find((dataset) => dataset.dataset_version === datasetVersion) ?? status?.datasets[0] ?? null;
  return (
    <div className="shell terraShell">
      <ProductNavigation />
      <main>
        <header className="topbar terraTopbar">
          <div><p className="eyebrow">{["warning-lab", "exit-planner", "demo-runs"].includes(section) ? "TERRA · THỬ NGHIỆM GIẢ ĐỊNH" : "TERRA CLASSIC · THÁNG 5/2022"}</p><h1>{title(section)}</h1></div>
          <div className="headerMeta"><span className="modeBadge partial">{["warning-lab","exit-planner","demo-runs"].includes(section)?"Giả định người dùng":"Dữ liệu lịch sử"}</span></div>
        </header>
        {error ? <div className="errorBanner"><strong>Không tải được phần dữ liệu.</strong> {error}<button onClick={() => void load()}>Thử lại</button></div> : null}
        {busy && !status ? <div className="loading"><span />Đang tải dữ liệu…</div> : null}
        {((status && manifest) || ["warning-lab","exit-planner","demo-runs"].includes(section)) ? (
          <section className="content"><WorkflowStepper kind="terra" />

            {section === "model-lab" || section === "replay" || section === "ablation" ? <div className="datasetToolbar">
              <label>
                Advanced legacy dataset
                <select
                  value={datasetVersion}
                  onChange={(event) => {
                    const next = event.target.value;
                    setDatasetVersion(next);
                    setReplay(null);
                    setBenchmark(null);
                    setExperiment(null);
                    void perform(() => loadDataset(next));
                  }}
                >
                  {status?.datasets.map((dataset) => (
                    <option key={dataset.dataset_version} value={dataset.dataset_version}>
                      {dataset.dataset_version} · {terraStatusLabel(dataset.status)}
                    </option>
                  ))}
                </select>
              </label>
            </div> : null}
            {section === "overview" && demoData ? <DemoOverview data={demoData} fit={historicalFit} warning={earlyWarning} stress={stress} /> : null}
            {section === "historical-data" && demoData ? <DemoHistoricalData data={demoData} /> : null}
            {section === "historical-fit" ? <><HistoricalFitScreen fit={historicalFit} busy={busy} onRun={runHistoricalFit} /><details className="panel"><summary>Đối chiếu cơ chế phát hành LUNA</summary><MechanismCheckScreen result={mechanism}/></details></> : null}
            {section === "early-warning" ? <EarlyWarningScreen warning={earlyWarning} mode={earlyWarningMode} busy={busy} onMode={changeEarlyWarningMode} /> : null}
            {section === "warning-lab" ? <><p><Link href="/terra/early-warning">Xem timeline cảnh báo lịch sử →</Link></p><SyntheticWarningDemo /></> : null}
            {section === "exit-planner" ? <IllustrativeExitDemo /> : null}
            {section === "demo-runs" ? <DemoRunHistory /> : null}
            {section === "stress-test" ? <StressTestScreen result={stress} form={stressForm} setForm={setStressForm} busy={busy} onRun={runStress} /> : null}
            {section === "model-comparison" ? <ModelComparisonScreen fit={historicalFit} /> : null}
            {section === "mechanism-check" ? <MechanismCheckScreen result={mechanism} /> : null}
            {section === "data-sources" && demoData ? <DataSourcesScreen data={demoData} sources={status?.historical_sources??[]} /> : null}
            {section === "wallet-dynamics" ? <WalletDynamics cohorts={cohorts} rows={observations} replay={replay} /> : null}
            {section === "model-lab" ? <ModelLab model={model} setModel={setModel} seed={seed} setSeed={setSeed} reactionDelay={reactionDelay} setReactionDelay={setReactionDelay} priceImpact={priceImpact} setPriceImpact={setPriceImpact} busy={busy} onRun={runReplay} replay={replay} /> : null}
            {section === "replay" ? <ReplayScreen replay={replay} busy={busy} onRun={runReplay} /> : null}
            {section === "benchmark" ? <BenchmarkScreen benchmark={benchmark} busy={busy} onRun={runBenchmark} /> : null}
            {section === "ablation" ? <AblationScreen experiment={experiment} busy={busy} onRun={runAblation} /> : null}
            {section === "counterfactual" ? <CounterfactualScreen experiment={experiment} busy={busy} onRun={runCounterfactual} /> : null}
            {section === "provenance" ? <Provenance manifest={manifest!} sources={status?.historical_sources??[]} /> : null}
          </section>
        ) : null}
      </main>
    </div>
  );
}

function DemoOverview({ data, fit, warning, stress }: { data: DemoData; fit: TerraHistoricalFit | null; warning: TerraEarlyWarning | null; stress: TerraStressResult | null }) {
  const latest = data.observations.at(-1);
  return <><SectionLead title="Three questions, three separate layers" text="Terra validates the crisis-modeling workflow against history; Aave V3 remains the contemporary lending–DEX stress-testing case." /><div className="researchFlow"><span>WHAT HAPPENED?</span><b>→</b><span>CAN THE MODEL RECONSTRUCT IT?</span><b>→</b><span>WHAT IF CONDITIONS CHANGE?</span></div><div className="layerGrid"><article className="layerCard"><p className="eyebrow">01 · HISTORICAL FIT</p><h3>Reconstruct the known crisis</h3><p>Jointly compares UST, LUNA and supply paths. This is calibration, not forecasting.</p><strong>{fit ? `UST RMSE ${fit.metrics.ust_price.rmse.toFixed(3)}` : "Loading…"}</strong></article><article className="layerCard"><p className="eyebrow">02 · EARLY WARNING</p><h3>Measure rising risk</h3><p>Retrospective and cutoff-safe scores remain distinct, including failed or late warnings.</p><strong>{warning ? `${warning.leakage_audit.checked_timestamps.toLocaleString()} hourly checks` : "Loading…"}</strong></article><article className="layerCard"><p className="eyebrow">03 · STRESS TEST</p><h3>Change market assumptions</h3><p>Liquidity, arbitrage, confidence, holder exits and reserve support are scenario controls.</p><strong>{stress ? `${stress.runs} seeded runs` : "Loading…"}</strong></article></div><div className="metricGrid wide"><Metric label="Historical hours" value={data.dataset.row_count.toLocaleString()} detail="Mar 1 → May 13" /><Metric label="Latest UST" value={latest ? `$${latest.ust_price.toFixed(3)}` : "—"} /><Metric label="Latest LUNA" value={latest ? `$${latest.luna_price.toFixed(6)}` : "—"} /><Metric label="Nguồn cung LUNA" value={latest?.luna_supply ? new Intl.NumberFormat("en-US", { notation: "compact" }).format(latest.luna_supply) : "—"} /><Metric label="Data status" value="READY" detail="With documented limitations" /><Metric label="Mainnet case" value="Aave V3" detail="Preserved and functional" /></div></>;
}

function DemoHistoricalData({ data }: { data: DemoData }) {
  const rows = data.observations;
  const [range, setRange] = useState("all");
  const [start, setStart] = useState("2022-03-01");
  const [end, setEnd] = useState("2022-05-13");
  const filtered = rows.filter((row) => {
    const date = row.timestamp.slice(0, 10);
    if (range === "may") return date >= "2022-05-01";
    if (range === "crisis") return date >= "2022-05-06";
    if (range === "custom") return date >= start && date <= end;
    return true;
  });
  return <><SectionLead title="Diễn biến khủng hoảng Terra 2022" text="Giá UST và LUNA cho thấy diễn biến mất neo. Dữ liệu thiếu được giữ thành khoảng trống; một số quan sát trước tháng 5 được mang từ tần suất thấp hơn." /><div className="eventStrip"><span>07/05 · UST dưới 0,995 USD</span><span>09/05 · UST dưới 0,95 USD</span><span>11–13/05 · nguồn cung LUNA tăng mạnh</span></div><div className="controls"><label>Khoảng thời gian<select aria-label="Historical chart range" value={range} onChange={(event) => setRange(event.target.value)}><option value="all">Toàn bộ dữ liệu</option><option value="may">Tháng 5/2022</option><option value="crisis">Tuần khủng hoảng</option><option value="custom">Tùy chọn</option></select></label>{range === "custom" && <><label>From<input aria-label="Historical start date" type="date" min="2022-03-01" max="2022-05-13" value={start} onChange={(event) => setStart(event.target.value)} /></label><label>To<input aria-label="Historical end date" type="date" min="2022-03-01" max="2022-05-13" value={end} onChange={(event) => setEnd(event.target.value)} /></label></>}<span>{filtered.length} giờ dữ liệu</span></div><div className="twoCol"><ExtendedHistoricalChart rows={filtered} field="ust_price" title="UST / USD" quality="Quan sát lịch sử; trước tháng 5 có dữ liệu mang từ tần suất thấp" /><ExtendedHistoricalChart rows={filtered} field="luna_price" title="LUNA / USD" quality="Quan sát lịch sử; trước tháng 5 có dữ liệu mang từ tần suất thấp" /></div><details className="panel"><summary>Khám phá cơ chế: Anchor, nguồn cung và bảo chứng</summary><div className="twoCol"><ExtendedHistoricalChart rows={filtered} field="luna_supply" title="Nguồn cung LUNA" quality="OBSERVED MAY 1 ONWARD" /><ExtendedHistoricalChart rows={filtered} field="anchor_total_deposits" title="Anchor deposits" quality="OBSERVED STATE" /><ExtendedHistoricalChart rows={filtered} field="anchor_withdrawal_flow" title="Anchor withdrawal events" quality="OBSERVED MAY 6 ONWARD · MISSING EARLIER" /><ExtendedHistoricalChart rows={filtered} field="backing_ratio" title="Tỷ lệ bảo chứng" quality="Suy ra từ dữ liệu từ 01/05" /></div></details></>;
}

function HistoricalFitScreen({ fit, busy, onRun }: { fit: TerraHistoricalFit | null; busy: boolean; onRun: () => Promise<void> }) {
  if (!fit) return <Empty title="Historical Fit is not built" text="Run the bounded deterministic calibration against the known crisis." action="Build Historical Fit" busy={busy} onRun={onRun} />;
  return <><SectionLead title="Tái dựng diễn biến đã biết" text="Mô hình được hiệu chỉnh trên sự kiện đã biết. Kết quả đo khả năng tái dựng trong mẫu, không thể hiện năng lực dự báo." /><div className="actionRow"><button className="primary" disabled={busy} onClick={() => void onRun()}>{busy ? "Đang hiệu chỉnh…" : "Tái tạo bản tái dựng"}</button><span className="modeBadge partial">Tái dựng trong mẫu</span></div><div className="metricGrid"><Metric label="UST RMSE" value={fit.metrics.ust_price.rmse.toFixed(4)} /><Metric label="Tương quan UST" value={fit.metrics.ust_price.correlation.toFixed(3)} /><Metric label="LUNA log-RMSE" value={fit.metrics.luna_price.log_rmse.toFixed(3)} /><Metric label="Sai số nguồn cung cuối kỳ" value={`${(fit.metrics.luna_supply.final_relative_error * 100).toFixed(2)}%`} /></div><div className="twoCol"><FitComparisonChart fit={fit} field="ust_price" title="Giá UST (USD)" /><FitComparisonChart fit={fit} field="luna_price" title="Giá LUNA (USD)" logarithmic /><FitComparisonChart fit={fit} field="luna_supply" title="Nguồn cung LUNA" logarithmic /></div><details className="panel"><summary>Tham số và phương pháp hiệu chỉnh</summary><header><div><p className="eyebrow">Chi tiết hiệu chỉnh</p><h3>Tham số và giới hạn hiệu chỉnh</h3></div></header><div className="parameterGrid">{Object.entries(fit.parameters).map(([name, value]) => <div key={name}><span>{name.replaceAll("_", " ")}</span><strong>{value.toPrecision(4)}</strong><small>{fit.bounds[name]?.join(" → ")}</small></div>)}</div><p className="researchWarning">Hàm mục tiêu: {fit.objective.formula}. Giá và nguồn cung quan sát tương lai không được dùng làm trạng thái mô phỏng kế tiếp.</p></details></>;
}

function EarlyWarningScreen({ warning, mode, busy, onMode }: { warning: TerraEarlyWarning | null; mode: "RETROSPECTIVE" | "CUTOFF_SAFE"; busy: boolean; onMode: (mode: "RETROSPECTIVE" | "CUTOFF_SAFE") => Promise<void> }) {
  if (!warning) return <div className="loading"><span />Đang tải timeline cảnh báo…</div>;
  return <><SectionLead title="Cảnh báo xuất hiện trước hay sau mất neo?" text="Điểm cảnh báo theo giờ chỉ tổng hợp các thành phần có dữ liệu. Hồi cứu và Cutoff-Safe có phạm vi thông tin khác nhau; kết quả không được coi là dự báo thành công." /><div className="presetRow" role="group" aria-label="Early-warning mode"><button className={mode === "RETROSPECTIVE" ? "selected" : ""} disabled={busy} onClick={() => void onMode("RETROSPECTIVE")}>Hồi cứu</button><button className={mode === "CUTOFF_SAFE" ? "selected" : ""} disabled={busy} onClick={() => void onMode("CUTOFF_SAFE")}>Cutoff-Safe</button></div><EarlyWarningTimeline warning={warning} /><section className="panel"><h3>Các mốc mất neo</h3><div className="tableWrap"><table><thead><tr><th>Mốc UST</th><th>Thời điểm (UTC)</th><th>Cảnh báo cao</th><th>Cảnh báo khủng hoảng</th></tr></thead><tbody>{[["ust_below_0_995","0,995 USD"],["ust_below_0_99","0,99 USD"],["ust_below_0_95","0,95 USD"],["ust_below_0_9","0,90 USD"]].map(([key,label])=><tr key={key}><td>{label}</td><td>{warning.event_markers[key]??"Không có mốc"}</td>{["high","crisis"].map(level=>{const hours=warning.lead_times[key]?.[level]?.lead_time_hours;return <td key={level}>{hours==null?"Không phát hiện":hours>=0?`Sớm ${hours.toFixed(1)} giờ`:`Muộn ${Math.abs(hours).toFixed(1)} giờ`}</td>;})}</tr>)}</tbody></table></div></section><p>Đọc riêng thời điểm mất neo và thời điểm cảnh báo. Cảnh báo đến muộn hoặc không xuất hiện vẫn là kết quả cần giữ; chế độ hồi cứu dùng thông tin đã biết của sự kiện.</p><details className="panel"><summary>Thành phần, trọng số và kiểm tra thông tin tương lai</summary><p>{warning.interpretation}</p><p>Kiểm tra thời điểm: {warning.leakage_audit.checked_timestamps}; vi phạm: {warning.leakage_audit.violations}.</p><div className="parameterGrid">{Object.entries(warning.weights).map(([name,value])=><div key={name}><span>{name.replaceAll("_"," ")}</span><strong>{(value*100).toFixed(0)}%</strong></div>)}</div></details></>;
}

function StressTestScreen({ result, form, setForm, busy, onRun }: { result: TerraStressResult | null; form: typeof defaultStress; setForm: (value: typeof defaultStress) => void; busy: boolean; onRun: (runs: number) => Promise<void> }) {
  const controls: Array<[keyof typeof defaultStress,string,number,number,number]> = [["withdrawal_pressure","Áp lực rút vốn",0,5,.1],["liquidity_capacity","Khả năng thanh khoản",0,2,.05],["arbitrage_capacity","Khả năng arbitrage",0,2,.05],["confidence_sensitivity","Độ nhạy niềm tin",0,5,.1],["outside_holder_exit","Tỷ lệ bán của người nắm giữ ngoài Anchor",0,.1,.001],["reserve_intervention","Can thiệp dự trữ",0,1,.05],["redemption_friction","Ma sát chuyển đổi",0,.2,.005],["initial_shock","Cú sốc ban đầu",0,1,.005],["horizon_hours","Thời gian mô phỏng (giờ)",1,720,1],["seed","Seed",0,2147483647,1]];
  const field=([name,label,min,max,step]:typeof controls[number])=><label className="formField" key={name}>{label}<input aria-label={label} type="number" min={min} max={max} step={step} value={form[name]} onChange={e=>setForm({...form,[name]:Number(e.target.value)})}/></label>;
  const dirty=!!result&&Object.entries(result.scenario).some(([key,value])=>key in form&&key!=="runs"&&form[key as keyof typeof form]!==value);
  const valid=controls.every(([key,,min,max])=>Number.isFinite(form[key])&&form[key]>=min&&form[key]<=max);
  return <><SectionLead title="Nếu điều kiện xấu hơn, diễn biến thay đổi thế nào?" text="Trạng thái khởi đầu lấy từ dữ liệu Terra. Các tham số dưới đây là giả định phản thực; số lần sụp đổ trong mẫu không phải xác suất khủng hoảng thực tế."/><section className="panel"><div className="presetRow">{(["BASELINE","ADVERSE","SEVERE"] as const).map((name,i)=><button key={name} disabled={busy||!result?.preset_definitions[name]} onClick={()=>setForm({...defaultStress,...result!.preset_definitions[name]})}>{["Cơ sở","Bất lợi","Nghiêm trọng"][i]}</button>)}</div><div className="formGrid">{controls.slice(0,3).map(field)}</div><details><summary>Tham số nâng cao</summary><div className="formGrid">{controls.slice(3).map(field)}</div></details><div className="actionRow"><button disabled={busy||!valid} onClick={()=>void onRun(1)}>Chạy một lượt</button><button className="primary" disabled={busy||!valid} onClick={()=>void onRun(30)}>{busy?"Đang mô phỏng…":"Chạy 30 lượt demo"}</button></div></section>{result&&<><p role="status">{dirty?"Cấu hình đã thay đổi. Kết quả dưới đây thuộc cấu hình đã chạy trước; nhấn Chạy để cập nhật.":"Kết quả của cấu hình đã chạy."}</p><details className="panel"><summary>Xem cấu hình của kết quả này</summary><dl className="definition">{controls.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{result.scenario[key]??"—"}</dd></div>)}</dl></details><div className="metricGrid"><Metric label="Trạng thái khởi đầu" value={result.initial_state_timestamp.slice(0,16).replace("T"," ")}/><Metric label="Số lượt mô phỏng" value={String(result.runs)}/><Metric label="Số lượt sụp đổ" value={`${result.summary.collapse_count} / ${result.runs}`}/><Metric label="Trung vị giá UST thấp nhất" value={`$${result.summary.minimum_ust.median.toPrecision(4)}`}/><Metric label="Trung vị giá LUNA thấp nhất" value={`$${result.summary.minimum_luna.median.toPrecision(4)}`}/><Metric label="Trung vị nguồn cung LUNA cuối kỳ" value={new Intl.NumberFormat("vi-VN",{notation:"compact"}).format(result.summary.final_luna_supply.median)}/></div><StressFanChart result={result}/><details className="panel"><summary>Chi tiết cơ chế chuyển đổi phản thực</summary><p>{result.counterfactual_conversion.claim_boundary}</p><code>{result.counterfactual_conversion.formula}</code></details></>}</>;
}

function ModelComparisonScreen({ fit }: { fit: TerraHistoricalFit | null }) {
  return <><SectionLead title="What does each model result establish?" text="The dashboard does not auto-declare a winner. Each layer answers a different research question and carries a different evidence standard." /><section className="panel"><div className="tableWrap"><table><thead><tr><th>Model layer</th><th>Evaluation role</th><th>Main result</th><th>Claim boundary</th></tr></thead><tbody><tr><td>Strict OOS V2</td><td>Frozen pre-crisis replay</td><td>Preserved negative early-warning evidence</td><td>Does not forecast the historical collapse</td></tr><tr><td>Conditional V4</td><td>Post-trigger mechanism replay</td><td>High directional co-movement; misses severity</td><td>Not a prediction</td></tr><tr><td>Historical Fit</td><td>Full-event calibration</td><td>{fit ? `UST RMSE ${fit.metrics.ust_price.rmse.toFixed(4)}` : "Loading…"}</td><td>In-sample reconstruction</td></tr><tr><td>Stress Test</td><td>Counterfactual scenarios</td><td>Assumption-dependent path distribution</td><td>Collapse count is not probability</td></tr></tbody></table></div></section></>;
}

function MechanismCheckScreen({ result }: { result: TerraMechanismCheck | null }) {
  if (!result) return <div className="loading"><span />Loading audited swap evidence…</div>;
  const direct = result.direct_event_output_gross_mint;
  const old = result.old_offchain_approximation;
  return <><SectionLead title="Đối chiếu cơ chế phát hành LUNA" text="Terra Core đốt UST đầu vào và phát hành LUNA bằng đầu ra cộng phí. Phép đối chiếu kiểm tra định danh kế toán, không xác lập nguyên nhân biến động giá." /><div className="metricGrid"><Metric label="Giao dịch swap đã đối chiếu" value={result.raw_swap_rows.toLocaleString()} /><Metric label="Khoảng đối chiếu" value={`${result.validation_window.start.slice(0, 10)} → ${result.validation_window.end.slice(0, 10)}`} detail={`${result.validation_window.aligned_hours} aligned hours`} /><Metric label="Định danh tổng phát hành" value={result.gross_mint_identity} /><Metric label="Tương quan đầu ra sự kiện" value={direct.hourly_correlation.toFixed(6)} /><Metric label="Sai số lũy kế đầu ra trực tiếp" value={`${(direct.final_cumulative_relative_error * 100).toFixed(2)}%`} /></div><section className="panel"><div className="comparisonCallout"><div><span>Xấp xỉ ngoài chuỗi trước đây</span><strong>{(old.final_cumulative_relative_error * 100).toFixed(2)}% sai số lũy kế</strong></div><b>→</b><div><span>Đầu ra trực tiếp từ sự kiện</span><strong>{(direct.final_cumulative_relative_error * 100).toFixed(2)}% sai số lũy kế</strong></div></div><p className="researchWarning">Đầu ra sự kiện hỗ trợ phép đối chiếu tổng phát hành. Tương quan với thay đổi nguồn cung ròng không chứng minh việc phát hành là nguyên nhân duy nhất của biến động giá.</p></section></>;
}

function DataSourcesScreen({ data, sources }: { data: DemoData; sources: Status["historical_sources"] }) {
  return <><SectionLead title="Where does the evidence come from?" text="Observed, derived, proxy and unavailable channels remain visibly separate. Unavailable sources are limitations, not application failures." /><section className="panel"><header><div><p className="eyebrow">EXTENDED DATASET</p><h3>{data.dataset.dataset_version}</h3></div><span className="modeBadge partial">{data.dataset.status}</span></header><div className="sourceGrid">{Object.entries(data.dataset.quality_classes).map(([name, quality]) => <div className="sourceCard" key={name}><span className="modeBadge configured">{quality}</span><strong>{name.replaceAll("_", " ")}</strong></div>)}</div></section><section className="panel"><header><div><p className="eyebrow">UNAVAILABLE / SECONDARY CHANNELS</p><h3>Kept outside the primary historical fit</h3></div></header>{sources.slice(1).map((source) => <div className="quality" key={source.source}><strong>{source.status} · {source.source}</strong>{source.reason}</div>)}<div className="quality"><strong>UNAVAILABLE · Terra DEX depth</strong>No audited historical liquidity/depth series is available; stress controls are scenario assumptions.</div><div className="quality"><strong>UNAVAILABLE · LFG peg-defense flow</strong>Available reserve transfers do not identify actual peg-defense intervention.</div></section><section className="panel"><header><div><p className="eyebrow">QUARANTINED</p><h3>Legacy duplicate mappings excluded</h3></div></header><div className="runChips">{data.dataset.quarantined_variables.map((name) => <span key={name}>{name}</span>)}</div></section></>;
}

function Overview({ manifest, latest, sources }: { manifest: TerraManifest; latest?: TerraObservation; sources: Status["historical_sources"] }) {
  return <><SectionLead title="TerraUSD / LUNA — Tháng 5/2022" text="Can models frozen before the collapse reproduce the subsequent nonlinear dynamics without seeing evaluation-period ground truth?" /><div className="researchFlow"><span>PRE-CRISIS DATA</span><b>→</b><span>FREEZE AT T0</span><b>→</b><span>REPLAY</span><b>→</b><span>GROUND TRUTH</span><b>→</b><span>VALIDATION</span></div><div className="metricGrid wide"><Metric label="Calibration cutoff" value="May 06 · 23:59 UTC" detail="Configurable T0" /><Metric label="Evaluation" value="May 07 → May 13" detail="168 hourly observations" /><Metric label="Data status" value={manifest.status} detail="Read this badge before presenting" /><Metric label="Giá UST (USD)" value={latest ? `$${latest.ust_price.toFixed(3)}` : "—"} detail="Latest selected dataset row" /><Metric label="Giá LUNA (USD)" value={latest ? `$${latest.luna_price.toFixed(4)}` : "—"} /><Metric label="Backing ratio" value={latest ? latest.backing_ratio.toFixed(3) : "—"} detail="Risk indicator, not a guarantee" /></div><section className="panel"><header><div><p className="eyebrow">SOURCE AVAILABILITY</p><h3>Canonical-on-chain first</h3></div></header><div className="sourceGrid">{sources.map((source) => <div className="sourceCard" key={source.source}><span className={`modeBadge ${source.status.toLowerCase()}`}>{source.status}</span><strong>{source.source}</strong><p>{source.reason}</p></div>)}</div></section></>;
}

function HistoricalData({ rows, manifest }: { rows: TerraObservation[]; manifest: TerraManifest }) {
  const source = manifest.status === "FIXTURE" ? "Synthetic fixture" : "Dataset manifest";
  return <><SectionLead title="Historical Data" text="Every chart carries its source status. Fixture charts demonstrate the software and must not be cited as historical evidence." /><div className="twoCol"><HistoricalChart rows={rows} field="ust_price" title="UST / USD" source={source} /><HistoricalChart rows={rows} field="luna_price" title="LUNA / USD" source={source} /><HistoricalChart rows={rows} field="ust_supply" title="UST supply" source={source} /><HistoricalChart rows={rows} field="luna_supply" title="Nguồn cung LUNA" source={source} /><HistoricalChart rows={rows} field="anchor_total_deposits" title="Anchor deposits" source={source} /><HistoricalChart rows={rows} field="anchor_withdrawal_flow" title="Anchor withdrawals" source={source} /><HistoricalChart rows={rows} field="backing_ratio" title="Backing ratio" source={source} /><HistoricalChart rows={rows} field="terra_dex_liquidity" title="Terra DEX liquidity" source={source} /></div></>;
}

function WalletDynamics({ cohorts, rows, replay }: { cohorts: Cohorts | null; rows: TerraObservation[]; replay: TerraReplay | null }) {
  return <><SectionLead title="Wallet and Run Dynamics" text="Addresses are pseudonymized by default. The bundled cohort split is synthetic and explicitly labelled." />{cohorts ? <section className="panel"><header><div><p className="eyebrow">{cohorts.status}</p><h3>Anchor balances by cohort</h3></div></header>{cohorts.warning ? <p className="researchWarning">{cohorts.warning}</p> : null}<div className="cohortGrid">{cohorts.cohorts.map((row) => <Metric key={row.cohort} label={row.cohort} value={money(row.anchor_balance)} detail={`${(row.share * 100).toFixed(0)}% modeled share`} />)}</div></section> : null}<div className="twoCol"><HistoricalChart rows={rows} field="anchor_withdrawal_flow" title="Aggregate withdrawals" source="Fixture cohort layer" /><HistoricalChart rows={rows} field="top10_anchor_share" title="Top-10 holder concentration" source="Fixture cohort layer" /></div>{replay ? <section className="panel"><header><div><p className="eyebrow">WHY DID THIS HAPPEN?</p><h3>Representative agent explanations</h3></div></header><div className="eventList">{replay.agent_events.slice(0, 12).map((event, index) => <div key={`${String(event.timestamp)}-${index}`}><span>{String(event.timestamp).slice(5, 16)}</span><strong>{String(event.cohort)}</strong><code>{String(event.action)}</code><b>{money(Number(event.amount))}</b></div>)}</div></section> : null}</>;
}

function ModelLab(props: { model: string; setModel: (value: string) => void; seed: number; setSeed: (value: number) => void; reactionDelay: number; setReactionDelay: (value: number) => void; priceImpact: number; setPriceImpact: (value: number) => void; busy: boolean; onRun: () => Promise<void>; replay: TerraReplay | null }) {
  return <><SectionLead title="Model Lab" text="All calibration inputs are frozen at or before T0. Post-cutoff observations remain inaccessible until validation." /><section className="panel"><header><div><p className="eyebrow">TERRA MAY 2022 HISTORICAL REPLAY</p><h3>Experiment configuration</h3></div></header><div className="formGrid"><label className="formField">Model<select value={props.model} onChange={(event) => props.setModel(event.target.value)}><option>THRESHOLD</option><option>HAZARD</option><option>SYSTEM_DYNAMICS</option><option>ABM</option></select></label><label className="formField">Seed<input type="number" value={props.seed} onChange={(event) => props.setSeed(Number(event.target.value))} /></label><label className="formField">Reaction delay (hours)<input type="number" min="0" max="72" value={props.reactionDelay} onChange={(event) => props.setReactionDelay(Number(event.target.value))} /></label><label className="formField">Price-impact coefficient<input type="number" min="0" max="2" step="0.01" value={props.priceImpact} onChange={(event) => props.setPriceImpact(Number(event.target.value))} /></label></div><div className="definition"><div><dt>Cutoff</dt><dd>2022-05-06 23:59:59 UTC</dd></div><div><dt>Evaluation</dt><dd>2022-05-07 → 2022-05-13 UTC</dd></div><div><dt>Mode</dt><dd>OUT_OF_SAMPLE_REPLAY</dd></div></div><button className="primary" disabled={props.busy} onClick={() => void props.onRun()}>{props.busy ? "Running…" : "Run Terra Tháng 5/2022 Historical Replay"}</button></section>{props.replay ? <RunSummary replay={props.replay} /> : null}</>;
}

function ReplayScreen({ replay, busy, onRun }: { replay: TerraReplay | null; busy: boolean; onRun: () => Promise<void> }) {
  if (!replay) return <Empty title="No replay yet" text="Run the default cutoff-safe ABM preset, then reveal ground truth and validation metrics." action="Run historical replay" busy={busy} onRun={onRun} />;
  return <><RunSummary replay={replay} /><div className="twoCol"><ReplayChart replay={replay} field="ust_price" title="Actual vs simulated UST" /><ReplayChart replay={replay} field="luna_price" title="Actual vs simulated LUNA" /><ReplayChart replay={replay} field="luna_supply" title="Nguồn cung LUNA" /><ReplayChart replay={replay} field="anchor_withdrawal_flow" title="Anchor withdrawals" /><ReplayChart replay={replay} field="backing_ratio" title="Backing ratio" /></div><a className="download" href={`${API_URL}/api/v1/terra/export/${replay.id}`}>Download reproducible experiment ZIP</a></>;
}

function BenchmarkScreen({ benchmark, busy, onRun }: { benchmark: TerraBenchmark | null; busy: boolean; onRun: () => Promise<void> }) {
  return <><SectionLead title="Model Benchmark" text="Models share one cutoff and ground truth. Metrics are neutral; no composite score or automatic winner is used." /><button className="primary" disabled={busy} onClick={() => void onRun()}>{busy ? "Running four models…" : "Run all four model families"}</button>{benchmark ? <section className="panel benchmarkPanel"><div className="tableWrap"><table><thead><tr><th>Model</th><th>UST RMSE</th><th>LUNA RMSE</th><th>Supply error</th><th>Withdrawal RMSE</th><th>Depeg timing</th><th>Death spiral timing</th><th>Runtime</th></tr></thead><tbody>{benchmark.benchmark_results.map((row) => <tr key={String(row.model)}><td><strong>{String(row.model)}</strong></td><td>{formatMetric(row.RMSE_UST)}</td><td>{formatMetric(row.RMSE_LUNA)}</td><td>{formatMetric(row.supply_error)}</td><td>{formatMetric(row.withdrawal_error)}</td><td>{formatHours(row.depeg_timing_error)}</td><td>{formatHours(row.death_spiral_timing_error)}</td><td>{formatMetric(row.runtime_seconds)}s</td></tr>)}</tbody></table></div><p className="researchWarning">{benchmark.interpretation}</p></section> : null}</>;
}

function AblationScreen({ experiment, busy, onRun }: { experiment: ExperimentResult | null; busy: boolean; onRun: () => Promise<void> }) {
  return <><SectionLead title="Ablation Study" text="Remove one mechanism at a time while holding the dataset, cutoff, seed, and validation definitions fixed." /><button className="primary" disabled={busy} onClick={() => void onRun()}>{busy ? "Running variants…" : "Run six ABM variants"}</button>{experiment?.ablation_results ? <section className="panel"><div className="tableWrap"><table><thead><tr><th>Variant</th><th>UST RMSE</th><th>Withdrawal RMSE</th><th>Death spiral timing</th></tr></thead><tbody>{experiment.ablation_results.map((row) => <tr key={row.variant}><td>{row.variant}</td><td>{formatMetric(row.metrics.RMSE_UST)}</td><td>{formatMetric(row.metrics.RMSE_WITHDRAWAL)}</td><td>{formatHours(row.metrics.death_spiral_timing_error_hours)}</td></tr>)}</tbody></table></div></section> : null}</>;
}

function CounterfactualScreen({ experiment, busy, onRun }: { experiment: ExperimentResult | null; busy: boolean; onRun: () => Promise<void> }) {
  const counterfactual = experiment?.counterfactual_replay;
  return <><SectionLead title="Counterfactual" text="What if large holders reacted six hours later and liquidity impact were lower? This changes assumptions, never historical ground truth." /><section className="panel counterfactualCallout"><p className="eyebrow">WHAT-IF CONTROLS</p><h3>Reaction delay +6h · price impact 0.18</h3><p>Historical replay is preserved beside the altered simulation.</p><button className="primary" disabled={busy} onClick={() => void onRun()}>{busy ? "Running…" : "Run counterfactual"}</button></section>{experiment?.label ? <div className="fixtureBanner"><strong>COUNTERFACTUAL</strong>{experiment.label}</div> : null}{counterfactual ? <div className="twoCol"><ReplayChart replay={counterfactual} field="ust_price" title="Counterfactual UST vs ground truth" /><ReplayChart replay={counterfactual} field="luna_supply" title="Counterfactual Nguồn cung LUNA" /></div> : null}</>;
}

function Provenance({ manifest, sources }: { manifest: TerraManifest; sources: Status["historical_sources"] }) {
  return <><SectionLead title="Data Provenance" text="Every dataset is versioned, hashed, quality-checked, and linked to source metadata. Unavailable sources remain visible." /><section className="panel"><dl className="definition"><div><dt>Status</dt><dd>{manifest.status}</dd></div><div><dt>Version</dt><dd>{manifest.dataset_version}</dd></div><div><dt>Rows</dt><dd>{manifest.row_count}</dd></div><div><dt>Time range</dt><dd>{manifest.start_timestamp} → {manifest.end_timestamp}</dd></div><div><dt>Dataset hash</dt><dd>{manifest.dataset_hash}</dd></div><div><dt>Transform</dt><dd>{manifest.transformation_version}</dd></div><div><dt>Git commit</dt><dd>{manifest.git_commit}</dd></div></dl></section><section className="panel"><header><div><p className="eyebrow">QUALITY REPORT</p><h3>Validation and missingness</h3></div></header><pre>{JSON.stringify(manifest.quality_report, null, 2)}</pre></section><section className="panel"><header><div><p className="eyebrow">INTEGRATION BOUNDARIES</p><h3>Historical source status</h3></div></header>{sources.map((source) => <div className="quality" key={source.source}><strong>{source.status} · {source.source}</strong>{source.reason}</div>)}</section></>;
}

function RunSummary({ replay }: { replay: TerraReplay }) {
  return <section className="panel runSummary"><header><div><p className="eyebrow">{replay.metadata.mode}</p><h3>{replay.model.name} replay complete</h3></div><span className="modeBadge real">LEAKAGE {replay.metadata.leakage_check_status.status}</span></header><div className="metricGrid"><Metric label="Early-warning risk" value={`${replay.early_warning.score.toFixed(0)} / 100`} detail="Model-implied signal" /><Metric label="UST RMSE" value={formatMetric(replay.validation_metrics.RMSE_UST)} /><Metric label="LUNA RMSE" value={formatMetric(replay.validation_metrics.RMSE_LUNA)} /><Metric label="Death spiral timing" value={formatHours(replay.validation_metrics.death_spiral_timing_error_hours)} /></div><div className="contributionGrid">{Object.entries(replay.early_warning.contributions).map(([name, value]) => <div key={name}><span>{name.replaceAll("_", " ")}</span><strong>+{value.toFixed(1)}</strong></div>)}</div><p className="researchWarning">{replay.early_warning.label}. Dataset status: {replay.dataset.status}.</p></section>;
}

function SectionLead({ title: heading, text }: { title: string; text: string }) { return <div className="sectionLead"><div><h2>{heading}</h2><p>{text}</p></div></div>; }
function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) { return <article className="metricCard"><p>{label}</p><strong>{value}</strong>{detail ? <small>{detail}</small> : null}</article>; }
function Empty({ title: heading, text, action, busy, onRun }: { title: string; text: string; action: string; busy: boolean; onRun: () => Promise<void> }) { return <div className="emptyState"><div className="pulse"><i /></div><p className="eyebrow">HISTORICAL REPLAY</p><h2>{heading}</h2><p>{text}</p><button className="primary" disabled={busy} onClick={() => void onRun()}>{action}</button></div>; }
function title(section: string) { return ({ overview: "Tổng quan Terra", "historical-data": "Diễn biến khủng hoảng", "historical-fit": "Tái dựng diễn biến", "early-warning": "Cảnh báo lịch sử", "warning-lab": "Thử nghiệm cảnh báo B0–B3", "exit-planner": "Phương án thoát vị thế", "demo-runs": "Saved Demo Runs", "stress-test": "Mô phỏng khủng hoảng", "model-comparison": "Model Comparison", "mechanism-check": "Mechanism Check", "data-sources": "Data Sources", "wallet-dynamics": "Wallet / Run Dynamics", "model-lab": "Model Lab", replay: "Strict Historical Replay", benchmark: "Model Benchmark", ablation: "Ablation Study", counterfactual: "Counterfactual", provenance: "Data Provenance" } as Record<string, string>)[section] ?? "Research Overview"; }
function formatMetric(value: unknown) { return typeof value === "number" && Number.isFinite(value) ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(value) : "—"; }
function formatHours(value: unknown) { return typeof value === "number" && Number.isFinite(value) ? `${value > 0 ? "+" : ""}${value.toFixed(1)}h` : "Không phát hiện"; }


function preferredDataset(datasets: TerraManifest[]): TerraManifest {
  const priority: TerraManifest["status"][] = ["REAL_HISTORICAL", "PARTIAL", "QUALITY_WARNING", "FIXTURE", "UNAVAILABLE"];
  for (const status of priority) {
    const match = datasets.find((dataset) => dataset.status === status);
    if (match) return match;
  }
  throw new Error("No Terra research dataset is available.");
}
