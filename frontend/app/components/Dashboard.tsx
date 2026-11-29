"use client";

import cascadeDemo from "@/lib/cascade-demo.json";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  API_URL,
  HealthStatus,
  Position,
  Run,
  Snapshot,
  SnapshotSummary,
  api,
  money,
  tokenQuantity,
  poolFee,
  percent,
} from "@/lib/api";
import {
  persistSnapshotSelection,
  resolveSnapshotSelection,
  shouldShowFixtureBanner,
  shouldShowMainnetBanner,
} from "@/lib/snapshot-selection";
import { formatHealthFactor, healthFactorStatus } from "@/lib/visualization";
import { ScenarioComparison } from "./ScenarioComparison";
import { ScenarioConfiguration } from "./ScenarioConfiguration";
import { professorPreset, type ScenarioForm } from "@/lib/scenario";
import { ProductNavigation, WorkflowStepper } from "./ProductNavigation";
import { belowHealthLimit, savedRunIds, priceImpactMetrics, type SavedScenario } from "@/lib/product";
import { ContagionGraph } from "./ContagionGraph";

/* const nav = [
  ["overview", "Overview"],
  ["positions", "Positions"],
  ["liquidity", "Liquidity"],
  ["scenarios", "Scenarios"],
  ["simulator", "Simulator"],
  ["contagion", "Mạng lưới lây lan"],
  ["compare", "Compare"],
  ["validation", "Validation"],
  ["provenance", "Provenance"],
] as const; */

type Liquidity = {
  pool: Record<string, unknown>;
  pools: Array<Record<string, unknown>>;
  spot_price: number;
  depth_usdc: Record<string, number>;
  quality_flags: Snapshot["data_quality_flags"];
};

export function Dashboard({ section, runId }: { section: string; runId?: string }) {
  const router = useRouter();
  const executionLock=useRef(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [snapshots, setSnapshots] = useState<SnapshotSummary[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [liquidity, setLiquidity] = useState<Liquidity | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [graphRunId,setGraphRunId]=useState<string|undefined>();
  const [run, setRun] = useState<Run | null>(null);
  const [scenario, setScenario] = useState<ScenarioForm>(professorPreset);
  function updateScenario(value: ScenarioForm) {
    setScenario(value);
    window.localStorage.setItem("defi-scenario-draft-v42", JSON.stringify(value));
  }
  useEffect(()=>{
    const timer=window.setTimeout(()=>{
      try {
        const saved:unknown=JSON.parse(window.localStorage.getItem("defi-scenario-draft-v42") ?? "null");
        if (saved && typeof saved === "object" && !Array.isArray(saved)) {
          const record=saved as Record<string,unknown>;
          if(Object.entries(professorPreset).every(([key,value])=>typeof record[key]===typeof value && (typeof value!=="number" || Number.isFinite(record[key])))) setScenario(record as ScenarioForm);
        }
      }catch { /* Invalid saved drafts do not prevent a fresh scenario. */ }
    },0);return ()=>window.clearTimeout(timer);
  },[]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activity, setActivity] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  const activateSnapshot = useCallback(async (selected: Snapshot, persist = true, isCurrent:()=>boolean=()=>true) => {
    const [positionData, liquidityData] = await Promise.all([
      api<{ positions: Position[] }>(`/api/v1/snapshots/${selected.id}/positions`),
      api<Liquidity>(`/api/v1/snapshots/${selected.id}/liquidity`),
    ]);
    if(!isCurrent())return;
    setSnapshot(selected);
    setPositions(positionData.positions);
    setLiquidity(liquidityData);
    if (persist) persistSnapshotSelection(window.localStorage, selected.id);
  }, []);

  const refreshSnapshotOptions = useCallback(async () => {
    const available = await api<SnapshotSummary[]>("/api/v1/snapshots");
    setSnapshots(available);
    return available;
  }, []);

  const loadSnapshot = useCallback(async () => {
    try {
      setBusy(true);
      setActivity("Đang tìm snapshot đã lưu…");
      setError(null);
      const savedId = window.localStorage.getItem("defi-snapshot-id");
      let selected: Snapshot | null = null;
      let staleSavedId = false;
      const graphSource = section === "contagion" ? new URLSearchParams(window.location.search).get("run") : null;
      if (graphSource) {
        const graphRun=await api<Run>(`/api/v1/runs/${encodeURIComponent(graphSource)}`);
        const scenarios=await api<SavedScenario[]>("/api/v1/scenarios");
        const bound=scenarios.find(x=>x.id===graphRun.scenario_id);
        if(!bound)throw new Error("Không tìm thấy snapshot nguồn của mạng lưới.");
        selected=await api<Snapshot>(`/api/v1/snapshots/${bound.snapshot_id}`);
        setGraphRunId(graphSource);
      }
      if (savedId && !selected) {
        try {
          selected = await api<Snapshot>(`/api/v1/snapshots/${savedId}`);
        } catch {
          window.localStorage.removeItem("defi-snapshot-id");
          staleSavedId = true;
        }
      }
      const [available, healthData] = await Promise.all([
        refreshSnapshotOptions(),
        api<HealthStatus>("/api/v1/health"),
      ]);
      setHealth(healthData);
      if (!selected) {
        const decision = resolveSnapshotSelection(available, savedId, healthData.can_create_real_snapshot);
        staleSavedId ||= decision.staleSavedId;
        if (decision.snapshot) {
          selected = await api<Snapshot>(`/api/v1/snapshots/${decision.snapshot.id}`);
        } else if (decision.shouldCreateFixture) {
          selected = await api<Snapshot>("/api/v1/snapshots", {
            method: "POST",
            body: JSON.stringify({ mode: "FIXTURE" }),
          });
          await refreshSnapshotOptions();
        }
      }
      if (selected) {
        await activateSnapshot(selected);
        setNotice(
          staleSavedId
            ? `Previously selected snapshot is no longer available. Using ${sourceLabel(selected.mode)}.`
            : selected.mode === "FIXTURE" && !healthData.can_create_real_snapshot
              ? "Chưa có snapshot Mainnet trong database này. Đang dùng dữ liệu giả định; có thể nhập artifact Mainnet đã lưu."
              : null,
        );
      } else {
        setSnapshot(null);
        setPositions([]);
        setLiquidity(null);
        setNotice(
          staleSavedId
            ? "Previously selected snapshot is no longer available. No Mainnet snapshot is currently loaded."
            : "Mainnet sources are configured. No Mainnet snapshot is currently loaded.",
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The API is unavailable.");
    } finally {
      setActivity(null);
      setBusy(false);
    }
  }, [activateSnapshot, refreshSnapshotOptions, section]);

  async function chooseSnapshot(snapshotId: string) {
    try {
      setBusy(true);
      setActivity("Đang tải snapshot đã chọn…");
      setError(null);
      const selected = await api<Snapshot>(`/api/v1/snapshots/${snapshotId}`);
      await activateSnapshot(selected);
      setNotice(`Selected ${sourceLabel(selected.mode)} at block ${selected.block_number.toLocaleString()}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The selected snapshot could not be loaded.");
    } finally {
      setActivity(null);
      setBusy(false);
    }
  }

  async function createFreshMainnet() {
    try {
      setBusy(true);
      setActivity("Building coordinated Mainnet snapshot…");
      setError(null);
      const selected = await api<Snapshot>("/api/v1/snapshots", {
        method: "POST",
        body: JSON.stringify({ mode: "REAL_MAINNET" }),
      });
      await activateSnapshot(selected);
      await refreshSnapshotOptions();
      setNotice(`Created and selected REAL MAINNET snapshot at block ${selected.block_number.toLocaleString()}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Mainnet snapshot could not be created.");
    } finally {
      setActivity(null);
      setBusy(false);
    }
  }

  async function useFixture() {
    try {
      setBusy(true);
      setActivity("Đang tải dữ liệu giả định…");
      setError(null);
      const existing = snapshots.find((item) => item.mode === "FIXTURE");
      const selected = existing
        ? await api<Snapshot>(`/api/v1/snapshots/${existing.id}`)
        : await api<Snapshot>("/api/v1/snapshots", {
            method: "POST",
            body: JSON.stringify({ mode: "FIXTURE" }),
          });
      await activateSnapshot(selected);
      await refreshSnapshotOptions();
      setNotice("Fixture data are synthetic and must not be cited as Mainnet evidence.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Fixture dataset could not be loaded.");
    } finally {
      setActivity(null);
      setBusy(false);
    }
  }

  async function importMainnetArtifact() {
    try {
      setBusy(true);
      setActivity("Đang nhập snapshot Mainnet đã kiểm chứng…");
      setError(null);
      const result = await api<{ imported: boolean; snapshot: SnapshotSummary }>(
        "/api/v1/snapshots/import-mainnet-artifact",
        { method: "POST" },
      );
      await refreshSnapshotOptions();
      const selected = await api<Snapshot>(`/api/v1/snapshots/${result.snapshot.id}`);
      await activateSnapshot(selected);
      setNotice(
        result.imported
          ? "Đã nhập và chọn snapshot Mainnet đã kiểm chứng."
          : "Đã chọn snapshot Mainnet có sẵn.",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Mainnet artifact could not be imported.");
    } finally {
      setActivity(null);
      setBusy(false);
    }
  }

  const loadRun = useCallback(async (id: string, isCurrent:()=>boolean=()=>true) => {
    const current = await api<Run>(`/api/v1/runs/${id}`);
    const scenarios = await api<SavedScenario[]>("/api/v1/scenarios");
    const bound = scenarios.find(item => item.id === current.scenario_id);
    if (!bound) throw new Error("Không tìm thấy cấu hình nguồn của lượt chạy. Không thể gắn kết quả với một snapshot khác.");
    const source = await api<Snapshot>(`/api/v1/snapshots/${bound.snapshot_id}`);
    if(!isCurrent())return current;
    await activateSnapshot(source, false,isCurrent);
    if(!isCurrent())return current;
    setRun(current);
    setBusy(false);
    return current;
  }, [activateSnapshot]);

  useEffect(() => {
    if (runId) return;
    const timer = window.setTimeout(() => void loadSnapshot(), 0);
    return () => window.clearTimeout(timer);
  }, [loadSnapshot, runId]);

  useEffect(() => {
    if (!runId) return;
    let active = true;
    const poll = async () => {
      try {
        const current = await loadRun(runId,()=>active);
        if (active && (current.status === "PENDING" || current.status === "RUNNING")) {
          window.setTimeout(poll, 1200);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Run could not be loaded.");
      }
    };
    void poll();
    return () => {
      active = false;
    };
  }, [loadRun, runId]);

  async function execute(mode: "DETERMINISTIC" | "MONTE_CARLO", demo = false) {
    if (!snapshot||executionLock.current || (demo && snapshot.id !== cascadeDemo.snapshot_id)) return;
    executionLock.current=true;
    try {
      setBusy(true);
      setError(null);
      const created = await api<{ id: string }>("/api/v1/scenarios", {
        method: "POST",
        body: JSON.stringify({ snapshot_id: snapshot.id, ...(demo ? cascadeDemo.config : scenario) }),
      });
      const started = await api<Run>("/api/v1/runs", {
        method: "POST",
        body: JSON.stringify({ scenario_id: created.id, mode }),
      });
      const ids = savedRunIds(window.localStorage.getItem("defi-run-ids"));
      window.localStorage.setItem("defi-run-ids", JSON.stringify([started.id, ...ids.filter((id) => id !== started.id)].slice(0, 12)));
      router.push(`/results/${started.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The simulation could not start.");
      setBusy(false);
    } finally {executionLock.current=false;}
  }

  return (
    <div className="shell">
      <ProductNavigation />
      <main>
        <header className="topbar">
          <div>
            <p className="eyebrow">AAVE V3 × UNISWAP V3</p>
            <h1>{title(section)}</h1>
          </div>
          <div className="headerMeta">
            <span className={`modeBadge sourceBadge ${snapshotBadge(snapshot).tone}`}>
              <strong>{snapshotBadge(snapshot).label}</strong>
              <small>{snapshotBadge(snapshot).detail}</small>{snapshot&&<small>Block {snapshot.block_number.toLocaleString("vi-VN")}</small>}
            </span>
            <span className="safety">Mô phỏng · Không gửi giao dịch blockchain</span>
          </div>
        </header>
        {error && (
          <div className="errorBanner">
            <strong>Request failed.</strong> {error}
            <button onClick={() => void loadSnapshot()}>Retry</button>
          </div>
        )}
        {busy && !snapshot ? <Loading /> : null}
        {!busy || snapshot ? (
          <section className="content"><WorkflowStepper kind="aave" />
            {!runId && <details className="panel"><summary>Đổi nguồn dữ liệu</summary><DataSourceSelector
              snapshots={snapshots}
              selectedId={snapshot?.id ?? null}
              health={health}
              busy={busy}
              onSelect={chooseSnapshot}
              onCreateMainnet={createFreshMainnet}
              onUseFixture={useFixture}
              onImportArtifact={importMainnetArtifact}
            /></details>}
            {notice && <div className="noticeBanner" role="status">{notice}</div>}
            {activity && <div className="activityBanner"><span />{activity}</div>}
            {shouldShowFixtureBanner(snapshot?.mode ?? null) && (
              <div className="fixtureBanner"><strong>Dữ liệu giả định</strong> · Dùng để thử quy trình mô phỏng; không phải quan sát Mainnet.</div>
            )}
            {snapshot && shouldShowMainnetBanner(snapshot.mode) && <details className="panel"><summary>Thông tin snapshot Ethereum đã lưu</summary><MainnetEvidenceBanner snapshot={snapshot} /></details>}
            {!snapshot && <MainnetReadyState health={health} />}
            {snapshot && section === "overview" && <><Overview snapshot={snapshot} positions={positions} liquidity={liquidity} /><Link className="primary" href="/scenarios">Thiết lập cú sốc thị trường →</Link><details className="panel"><summary>Danh mục người vay và mức an toàn</summary><Positions positions={positions} coverage={snapshot.coverage} /></details><details className="panel"><summary>Thanh khoản Uniswap</summary><LiquidityScreen liquidity={liquidity} snapshot={snapshot} /></details></>}
            {snapshot && section === "positions" && <Positions positions={positions} coverage={snapshot.coverage} />}
            {snapshot && section === "liquidity" && <LiquidityScreen liquidity={liquidity} snapshot={snapshot} />}
            {snapshot && ["scenarios", "simulator"].includes(section) && <ScenarioConfiguration
              key={snapshot.id} value={scenario} onChange={updateScenario} onRun={execute} busy={busy}
              referencePrice={snapshot.oracle_prices.WETH} demoAvailable={snapshot.id === cascadeDemo.snapshot_id} />}
            {snapshot && section === "contagion" && <ContagionGraph snapshot={snapshot} requestedRunId={graphRunId} />}
            {snapshot && section === "results" && <Results run={run} />}
            {snapshot && section === "compare" && <ScenarioComparison key={snapshot.id} snapshotId={snapshot.id} />}
            {snapshot && section === "validation" && <Validation snapshot={snapshot} />}
            {snapshot && section === "provenance" && <Provenance snapshot={snapshot} />}
          </section>
        ) : null}
      </main>
    </div>
  );
}

function sourceLabel(mode: Snapshot["mode"]): string {
  return mode === "REAL_MAINNET"
    ? "REAL MAINNET"
    : mode === "CACHED_MAINNET"
      ? "CACHED MAINNET"
      : "FIXTURE";
}

function snapshotBadge(snapshot: Snapshot | null): { label: string; detail: string; tone: string } {
  if (!snapshot) return { label: "Chọn dữ liệu", detail: "Chưa chọn snapshot", tone: "configured" };
  if (snapshot.mode === "REAL_MAINNET") {
    return { label: "Ethereum đã lưu", detail: "Verified on-chain snapshot", tone: "real" };
  }
  if (snapshot.mode === "CACHED_MAINNET") {
    return { label: "CACHED MAINNET", detail: "Snapshot Mainnet lịch sử đã lưu", tone: "cached" };
  }
  return { label: "FIXTURE", detail: "Dữ liệu kiểm thử giả định", tone: "fixture" };
}

function DataSourceSelector({
  snapshots,
  selectedId,
  health,
  busy,
  onSelect,
  onCreateMainnet,
  onUseFixture,
  onImportArtifact,
}: {
  snapshots: SnapshotSummary[];
  selectedId: string | null;
  health: HealthStatus | null;
  busy: boolean;
  onSelect: (snapshotId: string) => Promise<void>;
  onCreateMainnet: () => Promise<void>;
  onUseFixture: () => Promise<void>;
  onImportArtifact: () => Promise<void>;
}) {
  return (
    <Panel title="Nguồn dữ liệu đã chọn" eyebrow="Snapshot đã lưu">
      <div className="snapshotOptions">
        {snapshots.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`snapshotOption ${selectedId === item.id ? "selected" : ""} ${item.mode.toLowerCase()}`}
            disabled={busy}
            onClick={() => void onSelect(item.id)}
          >
            <span>{sourceLabel(item.mode)}</span>
            <strong>Block {item.block_number.toLocaleString()}</strong>
            <small>
              {item.mode === "FIXTURE"
                ? "Dữ liệu kiểm thử giả định"
                : `${Number(item.coverage.active_borrowers ?? item.coverage.positions_loaded ?? 0).toLocaleString()} người vay đã xác minh · ${Number(item.coverage.weth_usdc_cohort ?? 0).toLocaleString()} vị thế trong nhóm nghiên cứu`}
            </small>
          </button>
        ))}
        {!snapshots.length && <p className="emptySourceList">Chưa có snapshot đã lưu.</p>}
      </div>
      <div className="actionRow sourceActions">
        <button
          type="button"
          className="primary"
          disabled={busy || !health?.can_create_real_snapshot}
          onClick={() => void onCreateMainnet()}
        >
          Tạo snapshot Mainnet mới
        </button>
        {health?.mainnet_artifact.available && !health.mainnet_artifact.loaded && (
          <button type="button" disabled={busy} onClick={() => void onImportArtifact()}>
            Nhập snapshot Mainnet đã kiểm chứng
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => void onUseFixture()}>
          Dùng dữ liệu giả định
        </button>
      </div>
      <p className="sourceHelp">
        {health?.can_create_real_snapshot
          ? "Mainnet sources are configured. Creating a fresh snapshot requires an explicit action and may take several minutes."
          : "Không có kết nối RPC trực tiếp. Snapshot Mainnet đã lưu vẫn sử dụng được mà không cần gọi mạng blockchain."}
        {" "}Fixture data are synthetic and must not be cited as Mainnet evidence.
      </p>
    </Panel>
  );
}

function MainnetEvidenceBanner({ snapshot }: { snapshot: Snapshot }) {
  return (
    <div className="mainnetBanner">
      <div>
        <strong>{sourceLabel(snapshot.mode)} SNAPSHOT</strong>
        <span>Ethereum block {snapshot.block_number.toLocaleString()} · Snapshot ID {snapshot.id}</span>
      </div>
      <div>
        <span>Verified borrowers</span>
        <strong>{String(snapshot.coverage.positions_loaded ?? snapshot.coverage.active_borrowers ?? "—")}</strong>
      </div>
      <div>
        <span>Target WETH/USDC cohort</span>
        <strong>{String(snapshot.coverage.weth_usdc_cohort ?? "—")}</strong>
      </div>
      <p>Data sources: The Graph discovery · Aave contract verification · Uniswap V3 state</p>
    </div>
  );
}

function MainnetReadyState({ health }: { health: HealthStatus | null }) {
  return (
    <div className="emptyState sourceEmptyState">
      <span className="pulse"><i /></span>
      <p className="eyebrow">MAINNET-READY STATE</p>
      <h2>No saved Mainnet snapshot is available</h2>
      <p>
        {health?.can_create_real_snapshot
          ? "Mainnet sources are configured. Create a fresh Mainnet snapshot or deliberately use the Fixture dataset."
          : "Live Mainnet creation is unavailable. Import the approved artifact if offered above, or use Fixture for development only."}
      </p>
    </div>
  );
}

function title(section: string) {
  return ({
    overview: "Trạng thái thị trường",
    positions: "Danh mục người vay",
    liquidity: "Thanh khoản thị trường",
    scenarios: "Thiết lập kịch bản",
    simulator: "Chạy mô phỏng",
    contagion: "Mạng lưới lây lan",
    results: "Kết quả mô phỏng",
    compare: "So sánh kịch bản",
    validation: "Kiểm tra mô hình",
    provenance: "Nguồn và truy xuất dữ liệu",
  } as Record<string, string>)[section] ?? "Trạng thái thị trường";
}

function Loading() {
  return <div className="loading"><span />Đang tải dữ liệu…</div>;
}

function Card({ label, value, detail, tone }: { label: string; value: string; detail?: string; tone?: "risk" | "safe" }) {
  return <article className={`metricCard ${tone ?? ""}`}><p>{label}</p><strong>{value}</strong>{detail && <small>{detail}</small>}</article>;
}

function Overview({ snapshot, positions, liquidity }: {
  snapshot: Snapshot; positions: Position[]; liquidity: Liquidity | null;
}) {
  const total = positions.reduce((sum, position) => sum + position.total_debt, 0);
  const cohort = snapshot.coverage.weth_usdc_cohort ?? positions.filter(p => p.weth_usdc_route === true).length;
  const belowThreshold = positions.filter(position => healthFactorStatus(position.health_factor) === "eligible").length;
  const depthAtTwo = liquidity?.depth_usdc["2"];
  return <>
    <div className="metricGrid">
      <Card label="Danh mục đã xác minh" value={positions.length.toLocaleString("vi-VN")} />
      <Card label="Tuyến WETH/USDC" value={String(cohort)} detail="Nhóm mô phỏng trọng tâm" tone="safe" />
      <Card label="Dư nợ trong mẫu (USD)" value={money(total)} />
      <Card label="Giá định giá WETH (USD/WETH)" value={money(snapshot.oracle_prices.WETH)} detail={liquidity ? `Giá DEX: ${money(liquidity.spot_price)}` : undefined} />
    </div>
    <div className="twoCol">
      <Panel title="Mức an toàn của các khoản vay" eyebrow="Phân bố HF trên toàn bộ mẫu">
        <Chart><BarChart data={hfHistogram(positions)}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="bin" interval={0} tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar name="Số danh mục" dataKey="count" radius={[5, 5, 0, 0]}>
            {["#d65364", "#b7791f", "#e59c31", "#357dcb", "#0d9488", "#65778b"].map(color => <Cell key={color} fill={color} />)}
          </Bar>
        </BarChart></Chart>
      </Panel>
      <Panel title="Phạm vi nghiên cứu" eyebrow="Danh mục đủ điều kiện thuộc tuyến mô phỏng">
        <p className="presentationNumber">{cohort} / {positions.length}</p>
        {positions.length > 0 && <progress className="coverageProgress" max={positions.length} value={cohort} aria-label="Tỷ lệ danh mục thuộc tuyến WETH/USDC trong mẫu" />}
        <p>Tuyến WETH/USDC trong tổng số danh mục đã xác minh</p>
        <dl className="definition">
          <div><dt>Độ sâu bán WETH khi giá giảm 2%</dt><dd>{depthAtTwo == null ? "Chưa có dữ liệu" : `${tokenQuantity(depthAtTwo)} USDC`}</dd></div>
          <div><dt>Phí pool được chọn</dt><dd>{liquidity ? poolFee(liquidity.pool.fee) : "Chưa có dữ liệu"}</dd></div>
        </dl>
        <Link className="secondaryLink" href="/liquidity">Xem thanh khoản →</Link>
      </Panel>
    </div>
    <p className="noticeBanner"><strong>{belowThreshold} danh mục có HF dưới 1.</strong> HF cho biết điều kiện xét thanh lý. Tuyến thực thi còn phụ thuộc tài sản thế chấp và khoản nợ phù hợp.</p>
  </>;
}

function HealthItem({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return <div className="healthItem"><span className={`statusDot ${ok ? "green" : "amber"}`} /><div><strong>{label}</strong><small>{value}</small></div></div>;
}

function Positions({ positions, coverage }: { positions: Position[]; coverage: Snapshot["coverage"] }) {
  const [limit, setLimit] = useState<number|null>(1.2);
  const [search, setSearch] = useState("");
  const [routeOnly,setRouteOnly]=useState(false);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<"hf" | "debt">("hf");
  const filtered = positions.filter((p) => (!routeOnly || p.weth_usdc_route === true) && belowHealthLimit(p.health_factor, limit) && p.borrower_hash.includes(search.trim().toLowerCase())).sort((a, b) => sort === "debt" ? b.total_debt - a.total_debt : a.health_factor - b.health_factor);
  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const coverageItems = [
    ["Người vay đã xác minh", coverage.active_borrowers ?? coverage.positions_loaded ?? positions.length],
    ["Người vay thế chấp WETH", coverage.weth_collateral_borrowers ?? "—"],
    ["Người vay có nợ USDC", coverage.usdc_borrowers ?? "—"],
    ["WETH / USDC vị thế trong nhóm nghiên cứu", coverage.weth_usdc_cohort ?? "—"],
    ["Tỷ lệ xác minh ứng viên", coverage.coverage_pct == null ? "—" : `${coverage.coverage_pct}%`],
  ];
  return <>
    <div className="coverageStrip researchCoverage">{coverageItems.map(([label, value]) => <div key={String(label)}><span>{label}</span><strong>{String(value)}</strong></div>)}</div>
    <Panel title="Danh mục người vay" eyebrow="Địa chỉ đã ẩn danh">
      <div className="controls"><label><input type="checkbox" checked={routeOnly} onChange={e => { setRouteOnly(e.target.checked); setPage(1); }}/>Chỉ tuyến WETH/USDC</label><label>Ngưỡng HF<select value={limit ?? "all"} onChange={e => { setLimit(e.target.value === "all" ? null : Number(e.target.value)); setPage(1); }}><option value={1.05}>Dưới 1,05</option><option value={1.1}>Dưới 1,10</option><option value={1.2}>Dưới 1,20</option><option value="all">Tất cả</option></select></label><label>Sắp xếp<select value={sort} onChange={e => { setSort(e.target.value as "hf" | "debt"); setPage(1); }}><option value="hf">HF thấp nhất</option><option value="debt">Dư nợ lớn nhất</option></select></label><label>Tìm người vay<input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="borrower-…" /></label></div>
      <div className="tableWrap"><table><thead><tr><th>Người vay</th><th>Health Factor</th><th>WETH thế chấp</th><th>Tổng nợ danh mục (USD)</th><th>Nợ USDC thuộc tuyến</th><th>Giá thanh lý tuyến</th><th>Khoảng cách HF</th><th>Tỷ trọng dư nợ</th></tr></thead><tbody>{visible.map((p) => { const status = healthFactorStatus(p.health_factor); const label = {eligible:"Đủ điều kiện xét thanh lý", "at-threshold":"Tại ngưỡng", "low-buffer":"Biên an toàn thấp", watch:"Cần theo dõi", "relative-buffer":"Có biên an toàn cao hơn", unknown:"Chưa có dữ liệu"}[status]; return <tr key={p.borrower_hash}><td><code>{p.borrower_hash}</code></td><td><span className={`hf ${status === "eligible" ? "danger" : ["low-buffer","watch","at-threshold"].includes(status) ? "warn" : status === "relative-buffer" ? "ok" : "unknown"}`} title="HF dưới 1 đủ điều kiện xét thanh lý.">{formatHealthFactor(p.health_factor)}</span><small className="hfNote">{label}</small></td><td>{p.collateral_weth.toFixed(3)}</td><td>{money(p.total_debt)}</td><td>{tokenQuantity(p.debt_usdc)}</td><td>{p.weth_usdc_route && p.liquidation_price > 0 ? money(p.liquidation_price) : "Không áp dụng"}</td><td>{percent(p.distance_to_liquidation)}</td><td>{percent(p.debt_share)}</td></tr>; })}</tbody></table></div>
      <div className="actionRow pageControls">
        <span role="status">{filtered.length ? `Trang ${currentPage}/${pages} · ${filtered.length} danh mục` : "Không có danh mục phù hợp"}</span>
        <button onClick={() => setPage(currentPage - 1)} disabled={currentPage <= 1}>Trang trước</button>
        <button onClick={() => setPage(currentPage + 1)} disabled={currentPage >= pages}>Trang sau</button>
      </div>
    </Panel>
    <Panel title="Phân bố HF sau lọc" eyebrow={`${filtered.length} danh mục`}><Chart><BarChart data={hfHistogram(filtered)}><CartesianGrid strokeDasharray="3 3" stroke="#1b3553" /><XAxis dataKey="bin" stroke="#7590aa" /><YAxis stroke="#7590aa" allowDecimals={false} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="count" fill="#0d9488" radius={[4, 4, 0, 0]} /></BarChart></Chart></Panel>
  </>;
}

function LiquidityScreen({ liquidity, snapshot }: { liquidity: Liquidity | null; snapshot: Snapshot }) {
  if (!liquidity) return <Loading />;
  const poolDepth = liquidity.pools.flatMap(pool => typeof pool.depth_usdc_2pct === "number" ? [{ fee: poolFee(pool.fee), amount: pool.depth_usdc_2pct, selected: pool.pool_address === liquidity.pool.pool_address }] : []);
  const depth = Object.entries(liquidity.depth_usdc).map(([deviation, value]) => ({ deviation: `−${deviation}%`, depth: value }));
  return <>
    <div className="metricGrid">
      <Card label="Giá WETH trên DEX (USD/WETH)" value={money(liquidity.spot_price)} />
      <Card label="Độ sâu khi giá giảm 2%" value={`${tokenQuantity(liquidity.depth_usdc["2"])} USDC`} />
      <Card label="Pool đã khảo sát" value={String(liquidity.pools.length)} />
      <Card label="Mức phí pool" value={poolFee(liquidity.pool.fee)} />
    </div>
    <div className="twoCol">
      <Panel title="So sánh độ sâu theo pool" eyebrow="Bán WETH · giá giảm 2%">
        {poolDepth.length ? <Chart><BarChart data={poolDepth} layout="vertical" margin={{ right: 18 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis type="number" tickFormatter={value => compact(Number(value))} />
          <YAxis type="category" dataKey="fee" width={60} />
          <Tooltip formatter={value => `${tokenQuantity(Number(value))} USDC`} contentStyle={tooltipStyle} />
          <Bar name="Độ sâu" dataKey="amount" radius={[0, 5, 5, 0]}>
            {poolDepth.map(pool => <Cell key={pool.fee} fill={pool.selected ? "#0d9488" : "#6955d9"} />)}
          </Bar>
        </BarChart></Chart> : <p>Chưa có số liệu đối chiếu độ sâu giữa các pool.</p>}
      </Panel>
      <Panel title="Thanh khoản hấp thụ lực bán thế nào?" eyebrow="Tuyến WETH/USDC">
        <div className="presentationFlow"><span>Bán WETH</span> → <span>Pool Uniswap</span> → <span>Nhận USDC</span></div>
        <p>Độ sâu là lượng USDC có thể nhận được khi bán WETH đến một mức giảm giá trong pool tại snapshot.</p>
        <p>Pool được chọn có phí <strong>{poolFee(liquidity.pool.fee)}</strong>. So sánh độ sâu ở cùng mức giảm giá.</p>
      </Panel>
    </div>
    <Panel title="Sức hấp thụ bán WETH (USDC)" eyebrow="Giá giảm theo giao dịch"><Chart><BarChart data={depth}><CartesianGrid strokeDasharray="3 3" stroke="#1b3553" /><XAxis dataKey="deviation" stroke="#7590aa" /><YAxis stroke="#7590aa" tickFormatter={(v) => compact(v)} /><Tooltip contentStyle={tooltipStyle} formatter={(value) => tokenQuantity(Number(value)) + " USDC"} /><Bar name="Sức hấp thụ" dataKey="depth" fill="#0d9488" radius={[5, 5, 0, 0]} /></BarChart></Chart></Panel>
    <details className="panel"><summary>Chi tiết kỹ thuật của các pool</summary><Panel title="Các pool và mức phí" eyebrow="Lựa chọn theo độ sâu khi giá giảm 2%"><div className="tableWrap"><table><thead><tr><th>Pool</th><th>Phí</th><th>Giá DEX</th><th>Thanh khoản L</th><th>Độ sâu bán WETH khi giá giảm 2% (USDC)</th></tr></thead><tbody>{liquidity.pools.map((pool) => <tr key={String(pool.pool_address)}><td><code>{String(pool.pool_address)}</code></td><td>{poolFee(pool.fee)}</td><td>{money(Number(pool.spot_price ?? liquidity.spot_price))}</td><td>{compact(Number(pool.liquidity ?? 0))}</td><td>{pool.depth_usdc_2pct == null ? "Chưa có dữ liệu" : tokenQuantity(Number(pool.depth_usdc_2pct))}</td></tr>)}</tbody></table></div></Panel>
    <Panel title="Định danh pool và chất lượng" eyebrow={snapshot.mode}><dl className="definition"><div><dt>Pool</dt><dd>{String(liquidity.pool.pool_address)}</dd></div><div><dt>sqrtPriceX96</dt><dd>{String(liquidity.pool.sqrt_price_x96)}</dd></div><div><dt>Tick spacing</dt><dd>{String(liquidity.pool.tick_spacing)}</dd></div><div><dt>Source</dt><dd>{String(liquidity.pool.source)}</dd></div></dl>{liquidity.quality_flags.map((flag, index) => <div className="quality" key={`${flag.code}-${index}`}><strong>{flag.code}</strong>{flag.message}</div>)}</Panel></details>
  </>;
}

function Results({ run }: { run: Run | null }) {
  if (!run) return <Loading />;
  if (run.status !== "COMPLETE" || !run.result) return <div className="emptyState"><span className="pulse"><i /></span><h2>{run.status}</h2><p>{run.error ?? `Progress ${run.progress_percent}%`}</p></div>;
  if (run.result.monte_carlo) return <MonteCarloResults run={run} />;
  const metrics = run.result.metrics;
  const series = run.result.timeseries;
  const waves = [...new Set(run.result.events.filter((event) => event.event_type === "LIQUIDATION").map((event) => Number(event.wave)))];
  const impact = priceImpactMetrics(metrics);
  const directDebt = metrics.direct_shock_liquidated_debt_usdc;
  const totalDebt = metrics.total_liquidated_debt_usdc;
  const additionalDebt = directDebt != null && totalDebt != null ? totalDebt - directDebt : null;
  const debtBreakdown = directDebt != null && additionalDebt != null && totalDebt != null && totalDebt > 0;
  const priceImpact = [
    { phase: "Tức thời", ratio: impact.immediate },
    { phase: "Sau arbitrage", ratio: impact.residual },
  ];
  const depth=metrics.cascade_depth;
  const insight=depth==null ? "Chưa có chỉ tiêu độ sâu cho lượt chạy này." : depth===0 ? "Lượt chạy chưa ghi nhận vòng thanh lý đã thực hiện." : depth===1 ? "Mô hình ghi nhận một vòng thanh lý; chưa xuất hiện vòng bổ sung." : `Mô hình ghi nhận ${depth} vòng thanh lý theo cơ chế định giá và cấu hình đã chọn.`;
  return <>
    <section className="panel insightCard"><h2>{insight}</h2><p>Các chỉ tiêu bên dưới là kết quả mô phỏng của đúng lượt chạy; nợ xấu là phần nợ thiếu bảo đảm theo mô hình.</p><Link href="/scenarios">Chỉnh sửa kịch bản</Link> · <Link href="/compare">So sánh kịch bản</Link> · <Link href={`/contagion?run=${encodeURIComponent(run.id)}`}>Phát lại mạng lưới</Link></section>

    <div className="metricGrid wide"><Card label="Dư nợ có nguy cơ thanh lý (USD)" value={money(metrics.liquidation_at_risk)} /><Card label="Nợ đã thanh lý (USD tương đương)" value={money(metrics.total_liquidated_debt_usd)} /><Card label="Hệ số khuếch đại" value={metrics.cascade_amplification == null ? "Không có mẫu số hợp lệ" : `${metrics.cascade_amplification.toLocaleString("vi-VN", { maximumFractionDigits: 3 })}×`} tone="risk" /><Card label="Tác động giá tức thời lớn nhất" value={percent(priceImpactMetrics(metrics).immediate)} /><Card label="Nợ thiếu bảo đảm theo mô hình (USD)" value={money(metrics.bad_debt)} /><Card label="Số vòng thanh lý" value={`${metrics.cascade_depth ?? "—"} vòng`} /></div>
    <div className="twoCol">
      <Panel title="Thanh lý trực tiếp và bổ sung" eyebrow="Tổng nợ thanh lý · USDC">
        <p className="presentationNumber">{tokenQuantity(totalDebt)}</p>
        {debtBreakdown && <div className="splitMeter" aria-label="Tỷ trọng nợ thanh lý trực tiếp và bổ sung">
          <span style={{ width: `${(directDebt / totalDebt) * 100}%` }} />
          <span style={{ width: `${(additionalDebt / totalDebt) * 100}%` }} />
        </div>}
        <table><thead><tr><th>Thành phần</th><th>USDC</th></tr></thead><tbody>
          <tr><td>Trực tiếp do cú sốc</td><td>{tokenQuantity(directDebt)}</td></tr>
          <tr><td>Thanh lý bổ sung</td><td>{tokenQuantity(additionalDebt)}</td></tr>
        </tbody></table>
      </Panel>
      <Panel title="Tác động giá và arbitrage" eyebrow="Mức lớn nhất trong lượt chạy">
        <Chart><BarChart data={priceImpact}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="phase" />
          <YAxis tickFormatter={(value) => percent(Number(value))} />
          <Tooltip formatter={(value) => percent(Number(value))} contentStyle={tooltipStyle} />
          <Bar dataKey="ratio" name="Tỷ lệ" radius={[5, 5, 0, 0]}><Cell fill="#d65364" /><Cell fill="#0d9488" /></Bar>
        </BarChart></Chart>
      </Panel>
    </div>
    <div className="waveRow">{waves.length ? waves.map((wave) => <span key={wave}>Vòng {wave}</span>) : <strong>Chưa ghi nhận vòng thanh lý đã thực hiện.</strong>}<a className="download" href={`${API_URL}/api/v1/runs/${run.id}/export`}>Tải kết quả ZIP</a></div>
    <Panel title="Diễn biến giá và thanh lý" eyebrow="Giá theo bước mô phỏng"><Chart><LineChart data={series}><CartesianGrid strokeDasharray="3 3" stroke="#1b3553" /><XAxis dataKey="step" stroke="#7590aa" /><YAxis stroke="#7590aa" domain={["auto", "auto"]} label={{value:"USD/WETH · trục thu hẹp",angle:-90,position:"insideLeft"}} /><Tooltip contentStyle={tooltipStyle} /><Legend /><Line type="monotone" name="Giá tham chiếu (USD/WETH)" dataKey="reference_price" stroke="#6955d9" strokeWidth={2} dot /><Line type="monotone" name="Giá DEX (USD/WETH)" dataKey="dex_price" stroke="#0d9488" strokeWidth={2} dot /></LineChart></Chart></Panel>
    <section className="panel"><h3>Đối chiếu thực thi thanh lý</h3>{metrics.direct_shock_liquidated_debt_usdc != null && metrics.total_liquidated_debt_usdc != null && <p>Nợ thanh lý trực tiếp: {tokenQuantity(metrics.direct_shock_liquidated_debt_usdc)} USDC. Nợ thanh lý bổ sung: {tokenQuantity(metrics.total_liquidated_debt_usdc - metrics.direct_shock_liquidated_debt_usdc)} USDC.</p>}<p>{run.result.events.filter(e=>e.event_type==="LIQUIDATION"&&Number(e.debt_repaid)>0).length} sự kiện thanh lý có hoàn trả nợ dương. Số sự kiện có thể khác số người vay duy nhất.</p><p>Số vị thế mới đủ điều kiện theo HF: {typeof metrics.newly_eligible_borrowers==="number"?metrics.newly_eligible_borrowers:"API của lượt này chưa cung cấp; không suy ra từ số sự kiện."}</p><ul>{Object.entries(run.result.events.filter(e=>e.event_type==="LIQUIDATION_SKIPPED").reduce<Record<string,number>>((acc,e)=>{const key=String((typeof e.payload==="object"?e.payload?.reason:null)??e.reason??e.skip_reason??"Không có mã lý do");acc[key]=(acc[key]??0)+1;return acc;},{})).map(([reason,count])=><li key={reason}>{({NOT_ELIGIBLE:"Không phù hợp điều kiện tuyến thanh lý",CAPACITY_EXCEEDED:"Vượt công suất xử lý",UNPROFITABLE:"Chưa đạt lợi nhuận yêu cầu"} as Record<string,string>)[reason]??reason}: {count} lần bỏ qua</li>)}</ul><p>Độ lệch giá còn lại sau arbitrage lớn nhất: {percent(priceImpactMetrics(metrics).residual)}. Thời gian phục hồi: {metrics.time_to_recovery_seconds??"Chưa có"} giây; chỉ có ý nghĩa theo ngưỡng lệch giá của mô hình.</p></section>
    <details className="panel"><summary>Cấu hình đã sử dụng</summary><pre>{JSON.stringify(run.result.scenario, null, 2)}</pre></details>
    <details className="panel"><summary>Chi tiết các giao dịch mô phỏng</summary><Panel title="Sự kiện mô phỏng" eyebrow={`${run.result.events.length} EVENTS`}><div className="eventList">{run.result.events.map((event, index) => <div key={`${String(event.event_type)}-${index}`}><span>t{String(event.step)} / W{String(event.wave)}</span><strong>{String(event.event_type).replaceAll("_", " ")}</strong><code>{String(event.borrower_hash ?? event.agent ?? "system")}</code><b>{event.debt_repaid ? `${tokenQuantity(Number(event.debt_repaid))} USDC` : ""}</b></div>)}</div></Panel></details>
  </>;
}

function MonteCarloResults({ run }: { run: Run }) {
  const monteCarlo = run.result?.monte_carlo;
  if (!monteCarlo) return <Loading />;
  const probability = typeof monteCarlo.summary.probability_of_cascade === "number" ? monteCarlo.summary.probability_of_cascade : null;
  const expectedShortfall = typeof monteCarlo.summary.expected_shortfall_95 === "number" ? monteCarlo.summary.expected_shortfall_95 : null;
  const badDebt = monteCarlo.distributions.bad_debt ?? [];
  const losses = monteCarlo.distributions.total_liquidated_debt ?? [];
  const cdf = [...losses].sort((a, b) => a - b).map((loss, index) => ({ loss, probability: (index + 1) / losses.length }));
  return <>
    <div className="metricGrid wide"><Card label="Tần suất cascade trong mô hình" value={percent(probability)} tone="risk" /><Card label="Thước đo đuôi 95%" value={tokenQuantity(expectedShortfall)} /><Card label="Số lượt mô phỏng" value={String(badDebt.length)} /><Card label="Số lượt có cascade (từ 2 vòng)" value={String((monteCarlo.distributions.cascade_depth??[]).filter(x=>x>=2).length)} /></div><p>Seed: {run.seed}. Thước đo đuôi cộng nợ thiếu bảo đảm (USD) và lượng nợ thanh lý (USDC) theo quy ước engine; đây không phải một khoản lỗ bằng tiền. Thước đo lấy trung bình phần đuôi từ phân vị 95%.</p>
    <div className="waveRow"><strong>Tần suất trong các đường mô phỏng có điều kiện không phải xác suất khủng hoảng ngoài thị trường. Chỉ tiêu đuôi là thước đo tổng hợp của mô hình, không phải lỗ tài chính đã thực hiện.</strong><a className="download" href={`${API_URL}/api/v1/runs/${run.id}/export`}>Tải kết quả ZIP</a></div>
    <section className="panel"><h3>Các phân vị do backend trả về</h3><table><thead><tr><th>Chỉ tiêu và đơn vị</th><th>5%</th><th>Trung vị</th><th>95%</th></tr></thead><tbody>{[["bad_debt","Nợ thiếu bảo đảm (USD)"],["total_liquidated_debt","Nợ thanh lý (USDC)"]].map(([key,label])=>{const item=monteCarlo.summary[key];const row=item&&typeof item==="object"?item as Record<string,number>:{};return <tr key={key}><td>{label}</td><td>{key==="bad_debt"?money(row.p5):tokenQuantity(row.p5)}</td><td>{key==="bad_debt"?money(row.p50):tokenQuantity(row.p50)}</td><td>{key==="bad_debt"?money(row.p95):tokenQuantity(row.p95)}</td></tr>;})}</tbody></table></section>
    <div className="twoCol"><Panel title="Phân bố nợ thiếu bảo đảm (USD)" eyebrow="MONTE CARLO HISTOGRAM"><Chart><BarChart data={histogram(badDebt, 12)}><CartesianGrid strokeDasharray="3 3" stroke="#1b3553" /><XAxis dataKey="label" stroke="#7590aa" /><YAxis stroke="#7590aa" /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="count" fill="#ef5a72" radius={[5, 5, 0, 0]} /></BarChart></Chart></Panel><Panel title="Phân phối tích lũy nợ thanh lý (USDC)" eyebrow="TAIL RISK"><Chart><LineChart data={cdf}><CartesianGrid strokeDasharray="3 3" stroke="#1b3553" /><XAxis dataKey="loss" stroke="#7590aa" tickFormatter={(value) => compact(Number(value))} /><YAxis stroke="#7590aa" domain={[0, 1]} tickFormatter={(value) => percent(Number(value))} /><Tooltip contentStyle={tooltipStyle} formatter={(value) => percent(Number(value))} /><Line type="monotone" dataKey="probability" stroke="#0d9488" dot={false} strokeWidth={2} /></LineChart></Chart></Panel></div>
  </>;
}

function Validation({ snapshot }: { snapshot: Snapshot }) {
  const [report, setReport] = useState<{ status: string; report: { reason: string } } | null>(null);
  async function validate() { setReport(await api("/api/v1/validate/fork", { method: "POST", body: JSON.stringify({ snapshot_id: snapshot.id }) })); }
  return <><Panel title="Validation matrix" eyebrow="EVIDENCE, NOT CLAIMS"><div className="validationGrid"><HealthItem label="Formula and invariant suite" value="Automated locally" ok /><HealthItem label="Direct contract state" value={snapshot.mode === "FIXTURE" ? "Not applicable" : "Snapshot evidence"} ok={snapshot.mode !== "FIXTURE"} /><HealthItem label="Quoter / V3 fork" value="Environment dependent" ok={false} /><HealthItem label="Aave liquidation fork" value="Environment dependent" ok={false} /></div><button className="primary" onClick={() => void validate()}>Check fork prerequisites</button>{report && <div className="validationResult"><strong>{report.status}</strong><p>{report.report.reason}</p></div>}</Panel><Panel title="Tolerance policy" eyebrow="MODEL VS REFERENCE"><p>Health Factor raises a mismatch flag above absolute error 0.02. V3 quote error must be recorded by trade size; no tolerance is silently converted into PASS.</p></Panel></>;
}

function Provenance({ snapshot }: { snapshot: Snapshot }) {
  const manifest = snapshot.source_manifest;
  const discovery = manifest.borrower_discovery;
  const verification = manifest.state_verification;
  const uniswap = manifest.uniswap;
  return <>
    <Panel title="Snapshot identity" eyebrow="IMMUTABLE RESEARCH EVIDENCE">
      <dl className="definition"><div><dt>Mode</dt><dd>{sourceLabel(snapshot.mode)}</dd></div><div><dt>Chain ID</dt><dd>{snapshot.chain_id}</dd></div><div><dt>Block</dt><dd>{snapshot.block_number}</dd></div><div><dt>Block hash</dt><dd>{snapshot.block_hash}</dd></div><div><dt>Block timestamp</dt><dd>{snapshot.block_timestamp}</dd></div><div><dt>Retrieved at</dt><dd>{snapshot.retrieved_at}</dd></div></dl>
    </Panel>
    <Panel title="Coordinated Mainnet sources" eyebrow="ONE BLOCK ACROSS DISCOVERY AND VERIFICATION">
      <dl className="definition"><div><dt>Borrower discovery</dt><dd>{discovery?.source ?? "Not recorded"}</dd></div><div><dt>Graph discovery block</dt><dd>{discovery?.block_number ?? manifest.snapshot_coordination?.graph_head ?? "—"}</dd></div><div><dt>Candidate borrowers</dt><dd>{discovery?.candidate_count ?? snapshot.coverage.candidates_discovered ?? "—"}</dd></div><div><dt>Aave verification</dt><dd>{verification?.source ?? "Not recorded"} · {verification?.aave_method ?? "—"}</dd></div><div><dt>Aave verification block</dt><dd>{verification?.block_number ?? "—"}</dd></div><div><dt>Uniswap V3 pool</dt><dd>{uniswap?.pool ?? String(snapshot.dex_pool.pool_address ?? "—")}</dd></div><div><dt>Uniswap fee tier</dt><dd>{uniswap?.fee ?? String(snapshot.dex_pool.fee ?? "—")}</dd></div></dl>
    </Panel>
    <Panel title="Coverage and interpretation" eyebrow="COHORT, NOT MARKET-WIDE COVERAGE">
      <dl className="definition"><div><dt>Candidate set</dt><dd>{String(snapshot.coverage.candidates_discovered ?? "—")}</dd></div><div><dt>Verified active borrowers</dt><dd>{String(snapshot.coverage.active_borrowers ?? snapshot.coverage.positions_loaded ?? "—")}</dd></div><div><dt>WETH collateral borrowers</dt><dd>{String(snapshot.coverage.weth_collateral_borrowers ?? "—")}</dd></div><div><dt>USDC borrowers</dt><dd>{String(snapshot.coverage.usdc_borrowers ?? "—")}</dd></div><div><dt>WETH / USDC vị thế trong nhóm nghiên cứu</dt><dd>{String(snapshot.coverage.weth_usdc_cohort ?? "—")}</dd></div><div><dt>Candidate verification rate</dt><dd>{snapshot.coverage.coverage_pct == null ? "—" : `${snapshot.coverage.coverage_pct}%`}</dd></div><div><dt>Cohort definition</dt><dd>{String(snapshot.coverage.cohort_label ?? "—")}</dd></div></dl>
      <p className="sourceHealthNote">The candidate verification rate describes this bounded discovery cohort; it is not a claim of market-wide borrower coverage.</p>
      {snapshot.data_quality_flags.map((flag, index) => <div className="quality" key={`${flag.code}-${index}`}><strong>{flag.code}</strong>{flag.message}</div>)}
    </Panel>
    <Panel title="Metric formulas and sources" eyebrow="CLICK-THROUGH EXPLAINABILITY"><div className="formula"><strong>Health Factor</strong><code>Σ collateral × price × liquidation threshold / Σ debt × price</code><p>Cross-check: Aave Pool.getUserAccountData at the snapshot block.</p></div><div className="formula"><strong>Cascade amplification</strong><code>Total liquidated debt / direct-shock liquidated debt</code><p>A zero denominator returns null.</p></div><div className="formula"><strong>Nợ xấu theo mô hình</strong><code>Σ max(remaining debt − recoverable collateral, 0)</code><p>Reported separately from unliquidated debt.</p></div></Panel>
  </>;
}

function Panel({ title, eyebrow, children }: { title: string; eyebrow: string; children: React.ReactNode }) {
  return <section className="panel"><header><div><p className="eyebrow">{eyebrow}</p><h3>{title}</h3></div></header>{children}</section>;
}

function Chart({ children }: { children: React.ReactNode }) {
  return <div className="chart"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>;
}

function hfHistogram(positions: Position[]) {
  const bins = [["<1","eligible"],["=1","at-threshold"],[">1–<1,10","low-buffer"],["1,10–<1,20","watch"],["≥1,20","relative-buffer"],["Thiếu","unknown"]];
  return bins.map(([bin, status]) => ({ bin, count: positions.filter(p => healthFactorStatus(p.health_factor) === status).length }));
}

function histogram(values: number[], bins: number) {
  if (!values.length) return [];
  const low = Math.min(...values);
  const high = Math.max(...values);
  const width = high === low ? 1 : (high - low) / bins;
  const rows = Array.from({ length: bins }, (_, index) => ({
    label: compact(low + index * width),
    count: 0,
  }));
  for (const value of values) {
    const index = Math.min(bins - 1, Math.floor((value - low) / width));
    rows[index].count += 1;
  }
  return rows;
}

function compact(value: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(value);
}

const tooltipStyle = { background: "#fff", border: "1px solid #dce6ef", borderRadius: 8, color: "#172d46" };
