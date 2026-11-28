"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {useSearchParams} from "next/navigation";

import { warningScoreLabel, sixtyPercentQuantity } from "@/lib/product";
import { API_URL, api, percent } from "@/lib/api";
import { exitFillPercent, formatFinancial, warningStatus } from "@/lib/visualization";

type Ratio = { numerator: string; denominator: string };
type Model = {
  level: string; score: Ratio | null; reasons?: string[]; output_hash: string;
  context: { decision_at: string; information_cutoff: string; issued_at: string };
  signals: Array<{ signal_id: string; role: string; value: Ratio }>;
  slots: Array<{ component: string; expected_at: string; selected: null | {
    observation_id: string; measurement: { value: string }; provenance: { source_id: string; origin: string };
  } }>;
  configuration: { thresholds: Array<[string, Ratio]> };
  input_lineage_hash: string;
};
type WarningRun = { id: string; mode: "SYNTHETIC_WARNING"; status: string; origin: string; models: Record<string, Model>; assumptions: Record<string, unknown> };
type ExitRun = { id: string; mode: "ILLUSTRATIVE_EXIT"; status: string; execution_status: string; calculation: Record<string, string | number | null>; assumptions: Record<string, unknown> };
type DemoRun = WarningRun | ExitRun;
type RunIndex = { id: string; experiment_type: string; status: string; created_at: string };
const modelDescriptions: Record<string, string> = {
  B0: "Đường cơ sở.",
  B1: "Tín hiệu lệch neo UST.",
  B2: "Tín hiệu suy giảm LUNA.",
  B3: "Điểm rủi ro tổng hợp.",
};

function ResultLink({ id }: { id: string }) {
  return <div className="exportLinks"><a href={`${API_URL}/api/v1/terra/demo/runs/${id}/export`}>Tải kết quả ZIP</a><a href={`/terra/demo-runs?run=${encodeURIComponent(id)}`}>Mở kết quả đã lưu</a></div>;
}

const subscribeHydration=()=>()=>{};
export function SyntheticWarningDemo() {
  const hydrated=useSyncExternalStore(subscribeHydration,()=>true,()=>false);
  const [ust, setUst] = useState("0.99");
  const [lunaBefore, setLunaBefore] = useState("100");
  const [lunaNow, setLunaNow] = useState("90");
  const [delay, setDelay] = useState(0);
  const [run, setRun] = useState<WarningRun | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function preset(name: "NORMAL" | "WATCH" | "HIGH" | "MISSING" | "LATE") {
    setUst(name === "MISSING" ? "" : name === "NORMAL" ? "1" : name === "HIGH" ? "0.96" : "0.99");
    setLunaBefore("100");
    setLunaNow(name === "NORMAL" ? "100" : name === "HIGH" ? "50" : "90");
    setDelay(name === "LATE" ? 1 : 0);
    setRun(null);
  }
  async function execute() {
    setBusy(true); setError(""); setRun(null);
    try {
      const body = { ust_price: ust || null, luna_previous_price: lunaBefore || null, luna_current_price: lunaNow || null, ust_delay_minutes: delay };
      const result = await api<WarningRun>("/api/v1/terra/demo/warnings", { method: "POST", body: JSON.stringify(body) });
      setRun(result);
      if (sessionStorage.getItem("defi-guide") === "on") {
        if (typeof result.assumptions.ust_price === "string" && result.models.B3?.level !== "ABSTAIN") {
          sessionStorage.setItem("defi-guide-warning", result.id);
        } else {
          sessionStorage.removeItem("defi-guide-warning");
        }
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không chạy được mô hình."); }
    finally { setBusy(false); }
  }
  return <>
    <div className="sectionLead"><div><p className="eyebrow">TÌNH HUỐNG GIẢ ĐỊNH</p><h2>Thị trường đang có mức rủi ro như thế nào?</h2><p>Giá do bạn nhập là dữ liệu tổng hợp. Bốn mô hình chạy với cùng mốc thời gian và nguồn; đầu vào thiếu hoặc đến trễ sẽ hiện ABSTAIN.</p></div></div>
    <div className="twoCol">
    <section className="panel"><h3>Thử một tình huống giả định</h3><div className="presetRow" role="group" aria-label="Tình huống cảnh báo giả định">{(["NORMAL", "WATCH", "HIGH", "MISSING", "LATE"] as const).map((name) => <button key={name} disabled={busy||!hydrated} onClick={() => preset(name)}>{({NORMAL:"Bình thường",WATCH:"Cần theo dõi",HIGH:"Rủi ro cao",MISSING:"Thiếu dữ liệu",LATE:"Dữ liệu đến trễ"})[name]}</button>)}</div><div className="formGrid">
      <label className="formField">UST/USD (để trống = thiếu)<input disabled={busy||!hydrated} aria-label="UST price" value={ust} onChange={(e) => {setRun(null);setUst(e.target.value);}} inputMode="decimal" /></label>
      <label className="formField">LUNA/USD giờ trước<input disabled={busy||!hydrated} aria-label="LUNA previous price" value={lunaBefore} onChange={(e) => {setRun(null);setLunaBefore(e.target.value);}} inputMode="decimal" /></label>
      <label className="formField">LUNA/USD giờ này<input disabled={busy||!hydrated} aria-label="LUNA current price" value={lunaNow} onChange={(e) => {setRun(null);setLunaNow(e.target.value);}} inputMode="decimal" /></label>
      <label className="formField">UST công bố trễ (phút)<input disabled={busy||!hydrated} aria-label="UST delay minutes" type="number" min="0" max="60" value={delay} onChange={(e) => {setRun(null);setDelay(Number(e.target.value));}} /></label>
    </div><div className="actionRow"><button className="primary" disabled={busy||!hydrated} onClick={() => void execute()}>{busy ? "Đang tính…" : "Chạy B0–B3"}</button></div></section>
    <WarningGauge model={run?.models.B3} />
    </div>
    {error && <p role="alert" className="researchWarning">{error}</p>}
    {run && <><div className="metricGrid warningModelGrid">{Object.entries(run.models).map(([name, model]) => { const status = warningStatus(model.level); return <article className={`metricCard warningModel ${status.tone}`} key={name}><p>{name} · {modelDescriptions[name] ?? "Mô hình cảnh báo."}</p><span className={`warningBadge ${status.tone}`} role="status">{status.label}</span><small>{status.description}</small><strong className="warningScore">{model.score ? warningScoreLabel(name, model.score) : "Không có điểm số"}</strong>{name==="B3"&&model.score&&<progress aria-label="Mức rủi ro B3" max={100} value={100*Number(model.score.numerator)/Number(model.score.denominator)}/>}<small>{model.score ? "Điểm theo tỷ lệ backend trả về" : "Không đủ chứng cứ để chấm điểm"} · {model.signals.length} tín hiệu</small></article>; })}</div><section className="panel"><details><summary>Thông tin lượt chạy</summary><p>{run.id} · {run.status} · {run.origin}</p></details><p className="researchWarning">Chỉ kiểm thử điều khiển tổng hợp. Không phải dự báo lịch sử Terra 2022.</p>{Object.entries(run.models).map(([name, model]) => { const status = warningStatus(model.level); return <details key={name} className="demoDetails"><summary>{name} · <span className={`warningText ${status.tone}`}>{status.label}</span> · đóng góp, ngưỡng và nguồn</summary><p>{status.description} Quyết định: {model.context.decision_at} · cutoff: {model.context.information_cutoff} · phát cảnh báo: {model.context.issued_at}</p><p>Tín hiệu: {model.signals.map((signal) => `${signal.signal_id} ${signal.value.numerator}/${signal.value.denominator}`).join(" · ") || "Không có"}</p><p>Ngưỡng: {model.configuration.thresholds.map(([key, value]) => `${key} ${value.numerator}/${value.denominator}`).join(" · ")}</p><p>Quan sát chọn: {model.slots.map((slot) => slot.selected ? `${slot.component} ${slot.selected.measurement.value} (${slot.selected.provenance.source_id}, ${slot.selected.provenance.origin})` : `${slot.component}: thiếu ở ${slot.expected_at}`).join(" · ")}</p><p>Lý do: {model.reasons?.join(", ") || "Không có"}</p><code>Lineage: {model.input_lineage_hash}<br />Output: {model.output_hash}</code></details>; })}<ResultLink id={run.id} />{typeof run.assumptions.ust_price === "string" && run.models.B3?.level !== "ABSTAIN" ? <p><a href={`/terra/exit-planner?warning_run=${encodeURIComponent(run.id)}`}>Đánh giá phương án thoát từ cảnh báo tổng hợp này</a></p> : null}</section></>}
  </>;
}

function WarningGauge({ model }: { model?: Model }) {
  const status = model ? warningStatus(model.level) : null;
  const value = model?.score ? 100 * Number(model.score.numerator) / Number(model.score.denominator) : null;
  const score = value != null && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
  return <section className="panel warningGauge">
    <h3>Điểm tổng hợp B3</h3>
    {model ? <>
      {score == null ? <p className="presentationNumber">— / 100</p> :
        <div className={`gaugeDisplay ${status?.tone}`}>
          <svg viewBox="0 0 240 132" aria-hidden="true">
            <path d="M 20 120 A 100 100 0 0 1 220 120" pathLength="100" />
            {score > 0 && <path d="M 20 120 A 100 100 0 0 1 220 120" pathLength="100" strokeDasharray={`${score} 100`} />}
          </svg>
          <strong>{score.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}<small>/ 100 điểm</small></strong>
        </div>}
      <span className={`warningBadge ${status?.tone}`}>{status?.label}</span>
      <p>{status?.description}</p>
    </> : <p>Chạy B0–B3 để xem điểm tổng hợp theo đầu vào đang chọn.</p>}
  </section>;
}

export function IllustrativeExitDemo() {
  const warningId = useSearchParams().get("warning_run");
  return <ExitPlanner key={warningId ?? "manual"} warningId={warningId} />;
}

function ExitPlanner({ warningId }: { warningId: string | null }) {
  const [prefill,setPrefill]=useState("PENDING");
  const [quantity, setQuantity] = useState("1000");
  const [warningTime, setWarningTime] = useState("2030-01-01T03:00:00Z");
  const [warningPrice, setWarningPrice] = useState("1");
  const [price, setPrice] = useState("0.8");
  const [capacity, setCapacity] = useState("");
  const [capacityMode,setCapacityMode]=useState("unknown");
  const [fee, setFee] = useState("1");
  const [slippage, setSlippage] = useState("2");
  const [latency, setLatency] = useState(15);
  const [run, setRun] = useState<ExitRun | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sourceWarning, setSourceWarning] = useState("");
  useEffect(() => {
    let active=true;
    const work=async()=>{
      if(!warningId){if(active)setPrefill("READY");return;}
      try{
        const saved=await api<WarningRun>(`/api/v1/terra/demo/runs/${encodeURIComponent(warningId)}`);
        if(!active)return;
        const selectedPrice=saved.assumptions.ust_price;
        if(saved.mode!=="SYNTHETIC_WARNING"||saved.origin!=="SYNTHETIC"||saved.status!=="COMPLETE"||typeof selectedPrice!=="string"||saved.models.B3.level==="ABSTAIN")throw new Error("Cảnh báo không đủ dữ liệu hoặc không tương thích.");
        setWarningPrice(selectedPrice);setWarningTime(saved.models.B3.context.decision_at);setSourceWarning(saved.id);setRun(null);setError("");
      }catch(cause){if(active){setSourceWarning("");setError(`Không liên kết được cảnh báo nguồn: ${String(cause)}. Các giá trị hiện tại là giả định độc lập.`);}}
      finally{if(active)setPrefill("READY");}
    };
    const timer=window.setTimeout(()=>{setPrefill("PENDING");void work();},0);
    return()=>{active=false;window.clearTimeout(timer);};
  }, [warningId]);
  async function execute() {
    if(prefill==="PENDING")return;
    setBusy(true); setError(""); setRun(null);
    try {
      const body = { source_warning_run_id: sourceWarning || null, quantity_ust: quantity, warning_timestamp: warningTime, warning_price_usd: warningPrice, price_usd: price, capacity_ust: capacityMode === "full" ? quantity : capacityMode === "partial" ? sixtyPercentQuantity(quantity) : capacityMode === "custom" ? capacity || null : null, fee_percent: fee, slippage_percent: slippage, latency_minutes: latency };
      setRun(await api<ExitRun>("/api/v1/terra/demo/exits", { method: "POST", body: JSON.stringify(body) }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không tính được kế hoạch."); }
    finally { setBusy(false); }
  }
  return <><div className="sectionLead"><div><p className="eyebrow">Phương án giả định</p><h2>Ước tính thoát vị thế</h2><p>Công cụ tính theo giả định bạn nhập. Không có dữ liệu độ sâu thị trường hoặc cam kết khớp lệnh.</p>{prefill==="PENDING"&&<p role="status">Đang lấy thông tin cảnh báo nguồn…</p>}{sourceWarning ? <details><summary>Đã liên kết cảnh báo tổng hợp</summary><p>Mã lượt: {sourceWarning}. Giá bán, khả năng bán và chi phí do bạn giả định.</p></details> : null}</div></div><div className="twoCol exitLayout"><section className="panel exitSection"><h3>Vị thế và giả định bán</h3><label className="formField">Chọn tình huống thanh khoản<select disabled={busy||prefill==="PENDING"} value={capacityMode} onChange={e=>{setRun(null);setCapacityMode(e.target.value);}}><option value="unknown">Chưa biết khả năng bán</option><option value="full">Có thể bán toàn bộ vị thế</option><option value="partial">Chỉ có thể bán 60% vị thế</option><option value="custom">Tùy chỉnh số UST có thể bán</option></select></label><p>Khả năng bán là giả định đầu vào.</p><div className="formGrid">
    <label className="formField">Tổng vị thế muốn bán (UST)<input disabled={busy||prefill==="PENDING"} aria-label="UST quantity" value={quantity} onChange={(e) => {setRun(null);setQuantity(e.target.value);}} inputMode="decimal" /></label>
    <label className="formField">Mốc cảnh báo giả định (UTC, ISO 8601)<input disabled={busy||prefill==="PENDING"} aria-label="Warning timestamp" readOnly={Boolean(sourceWarning)} value={warningTime} onChange={(e) => {setRun(null);setWarningTime(e.target.value);}} /></label>
    <label className="formField">Giá UST lúc cảnh báo (USD/UST)<input disabled={busy||prefill==="PENDING"} aria-label="Warning price" readOnly={Boolean(sourceWarning)} value={warningPrice} onChange={(e) => {setRun(null);setWarningPrice(e.target.value);}} inputMode="decimal" /></label>

    <label className="formField">Giá thực thi giả định (USD/UST)<input disabled={busy||prefill==="PENDING"} aria-label="Exit price" value={price} onChange={(e) => {setRun(null);setPrice(e.target.value);}} inputMode="decimal" /></label>
    <label className="formField">Dung lượng khớp giả định (UST; để trống nếu không biết)<input disabled={busy||prefill==="PENDING"||capacityMode!=="custom"} aria-label="Assumed capacity" value={capacityMode==="full"?quantity:capacityMode==="partial"?(sixtyPercentQuantity(quantity)??""):capacityMode==="custom"?capacity:""} onChange={(e) => {setRun(null);setCapacity(e.target.value);}} inputMode="decimal" /></label>
    <label className="formField">Phí (%)<input disabled={busy||prefill==="PENDING"} aria-label="Fee percent" value={fee} onChange={(e) => {setRun(null);setFee(e.target.value);}} inputMode="decimal" /></label>
    <label className="formField">Trượt giá (%)<input disabled={busy||prefill==="PENDING"} aria-label="Slippage percent" value={slippage} onChange={(e) => {setRun(null);setSlippage(e.target.value);}} inputMode="decimal" /></label>
    <label className="formField">Độ trễ (phút)<input disabled={busy||prefill==="PENDING"} aria-label="Latency minutes" type="number" min="0" value={latency} onChange={(e) => {setRun(null);setLatency(Number(e.target.value));}} /></label>
  </div><div className="actionRow"><button className="primary" disabled={busy||prefill==="PENDING"} onClick={() => void execute()}>{busy ? "Đang tính…" : "Tính phương án"}</button></div></section>
    {error && <p role="alert" className="researchWarning">{error}</p>}
    {run ? (() => { const filled = run.calculation.filled_ust; const unfilled = run.calculation.unfilled_ust; const fillPercent = exitFillPercent(filled, unfilled); const assumptions = run.assumptions; const priceAssumption = assumptions.price_usd; const priceValue = typeof priceAssumption === "string" || typeof priceAssumption === "number" ? priceAssumption : null; const statusLabel = run.execution_status === "NOT_VERIFIABLE" ? "Chưa thể xác minh" : run.execution_status === "CAPACITY_ASSUMED_PARTIAL" ? "Khớp một phần theo dung lượng giả định" : "Khớp toàn bộ theo dung lượng giả định"; return <section className="panel exitResult"><h3>Khả năng thu hồi theo giả định</h3><p className={`executionStatus ${run.execution_status === "NOT_VERIFIABLE" ? "abstain" : "watch"}`} role="status">{statusLabel}</p>{run.execution_status === "NOT_VERIFIABLE" ? <p className="researchWarning">Chưa cung cấp khả năng bán, nên số lượng khớp, doanh thu và tiền ròng không thể xác minh.</p> : null}<div className="metricGrid exitMetricGrid"><article className="metricCard"><p>Có thể bán (UST)</p><strong>{filled ?? "Không thể xác minh"}</strong></article><article className="metricCard"><p>Phần còn lại (UST)</p><strong>{unfilled ?? "Không thể xác minh"}</strong></article><article className="metricCard"><p>Giá thực thi (USD/UST)</p><strong>{formatFinancial(priceValue)}</strong></article><article className="metricCard"><p>Tiền ròng thu về (USD)</p><strong>{formatFinancial(run.calculation.net_usd)}</strong></article></div>{fillPercent == null ? null : <div className="fillVisualization"><div className="fillHeading"><strong>Phân bổ vị thế</strong><span>{percent(fillPercent, false)} có thể bán</span></div><progress aria-label="Tỷ lệ vị thế đã khớp" max={100} value={fillPercent} /><div className="fillLegend"><span><i className="filledKey" />Có thể bán: {filled} UST</span><span><i className="unfilledKey" />Còn lại: {unfilled} UST</span></div></div>}<div className="tableWrap exitCostTable"><table><thead><tr><th>Khoản mục</th><th>Giá trị</th></tr></thead><tbody><tr><td>Giá trị bán trước chi phí</td><td>{formatFinancial(run.calculation.gross_usd)}</td></tr><tr><td>Phí giao dịch</td><td>{formatFinancial(run.calculation.fee_usd)}</td></tr><tr><td>Chi phí trượt giá</td><td>{formatFinancial(run.calculation.slippage_usd)}</td></tr><tr><td><strong>Tiền thu ròng</strong></td><td><strong>{formatFinancial(run.calculation.net_usd)}</strong></td></tr><tr><td>Lỗ mô hình trên phần đã thoát (USD)</td><td>{formatFinancial(run.calculation.modeled_loss_usd)}</td></tr></tbody></table></div><p>Thời điểm thực thi giả định: {String(run.calculation.estimated_execution_time ?? "—")} · Độ trễ: {String(run.calculation.latency_minutes ?? "—")} phút · Thay đổi giá: {run.calculation.price_move_percent == null ? "—" : percent(Number(run.calculation.price_move_percent), false)}</p><p className="researchWarning">Kết quả chỉ minh họa theo dữ liệu API; không có đảm bảo thanh khoản, giá hay thời gian thực thi.</p><ResultLink id={run.id} /></section>; })() : <section className="panel exitResult"><h3>Khả năng thu hồi theo giả định</h3><p>Nhập vị thế và điều kiện bán, rồi tính phương án để xem phần còn lại và tiền thu ròng.</p></section>}
    </div>
  </>;
}

export function DemoRunHistory() {
  const [rows, setRows] = useState<RunIndex[]>([]);
  const [selected, setSelected] = useState<DemoRun | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("run");
    void api<RunIndex[]>("/api/v1/terra/demo/runs").then(setRows).catch((cause) => setError(String(cause)));
    if (id) void api<DemoRun>(`/api/v1/terra/demo/runs/${encodeURIComponent(id)}`).then(setSelected).catch((cause) => setError(String(cause)));
  }, []);
  return <><div className="sectionLead"><div><p className="eyebrow">Kết quả đã lưu</p><h2>Lịch sử chạy demo</h2><p>Kết quả được lưu trong cơ sở dữ liệu cục bộ và có thể xuất thành ZIP.</p></div></div>{error && <p role="alert">{error}</p>}{rows.length === 0 ? <p>Chưa có kết quả. Hãy chạy cảnh báo hoặc phương án thoát.</p> : <section className="panel"><div className="tableWrap"><table><thead><tr><th>Thời gian UTC</th><th>Loại</th><th>Trạng thái</th><th>Kết quả</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.created_at}</td><td>{row.experiment_type==="WARNING_SYNTHETIC"?"Cảnh báo B0–B3":"Phương án thoát vị thế"}</td><td>{row.status==="COMPLETE"?"Đã hoàn thành":row.status}</td><td><button onClick={() => void api<DemoRun>(`/api/v1/terra/demo/runs/${row.id}`).then(setSelected).catch((cause) => setError(String(cause)))}>Xem</button></td></tr>)}</tbody></table></div></section>}{selected && <section className="panel"><h3>{selected.mode==="SYNTHETIC_WARNING"?"Cảnh báo B0–B3 đã lưu":"Phương án thoát vị thế đã lưu"}</h3>{selected.mode==="SYNTHETIC_WARNING"?<div className="metricGrid">{Object.entries(selected.models).map(([name,model])=><article className="metricCard" key={name}><p>{name}</p><strong>{warningStatus(model.level).label}</strong><small>{model.score?warningScoreLabel(name,model.score):"Chưa đủ dữ liệu đánh giá"}</small></article>)}</div>:<div className="metricGrid">{[["filled_ust","Có thể bán (UST)"],["unfilled_ust","Còn lại (UST)"],["net_usd","Tiền ròng (USD)"],["modeled_loss_usd","Lỗ mô hình trên phần bán (USD)"]].map(([key,label])=><article className="metricCard" key={key}><p>{label}</p><strong>{selected.calculation[key]==null?"Không thể xác minh":String(selected.calculation[key])}</strong></article>)}</div>}<details><summary>Dữ liệu, cấu hình và nguồn của lượt chạy</summary><pre>{JSON.stringify(selected,null,2)}</pre></details><ResultLink id={selected.id} /></section>}</>;
}
