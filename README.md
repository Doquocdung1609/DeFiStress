## Phiên bản sản phẩm V4.2

Mở trang chủ tại `http://localhost:3100/` sau khi chạy `scripts/start_demo.ps1`. Bản preview đang được kiểm tra riêng tại cổng3101/API8101; bản nộp cũ được giữ nguyên. [Hướng dẫn tiếng Việt và kịch bản demo](docs/demo/V42_RUNBOOK_VI.md) mô tả cách chọn snapshot Mainnet đã lưu, chạy Aave, Terra, mở lại và xuất kết quả. [Tiến độ và giới hạn bàn giao](docs/demo/V42_PROGRESS.md).

# DeFiStress Lab

DeFiStress Lab is a reproducible DeFi systemic-risk research platform with two deliberately separate case studies:

1. **TerraUSD/LUNA, May 2022** — Historical Fit, hourly Early Warning, counterfactual Stress Test, plus the preserved cutoff-safe replay and scientific-audit artifacts.
2. **Aave V3 + Uniswap V3** — contemporary Ethereum liquidation and liquidity-feedback stress testing.

Historical validation improves confidence in the research workflow; it does not transfer universal validity from Terra to Aave. A replay is never labelled a prediction.

## Terra three-layer presentation design

The presentation dashboard separates three questions that must not be conflated:

1. **Historical Fit — Calibrated Feedback Reconstruction** — an in-sample model conditioned on observed historical flows where those flows are available. Unknown pre-coverage Anchor withdrawals and native issuance remain unavailable, not observed zero. It compares actual and simulated UST price, log LUNA price, and log LUNA supply over explicit evidence-aware evaluation windows. It is neither a pure ABM result nor an ex-ante forecast.
2. **Early Warning** — an hourly 0–100 risk timeline from March 1 through May 13. Retrospective weights developed with event knowledge and cutoff-safe fixed weights are displayed as distinct modes. Every row records active/unavailable features and normalized active weights; failed and late warnings remain visible.
3. **Stress Test** — calibrated counterfactual, seeded scenarios initialized from the audited Terra state at 2022-05-06 23:00 UTC. Compatible Historical Fit responses are frozen; liquidity, arbitrage capacity, outside-holder exits, redemption friction, and reserve intervention remain labeled scenario assumptions. Future LUNA issuance uses a separately calibrated approximation because future event outputs are unknowable; it is not the audited historical identity. Monte Carlo output reports p05/median/p95 paths and a collapse count, never a probability estimate.

The extended data layer is `READY_WITH_LIMITATIONS`. March–April prices contain lower-frequency state carried forward; LUNA supply/backing begin May 1; Anchor event flows begin May 6; native redemption/direct issuance begins May 7. Audited historical Terra DEX depth and LFG peg-defense intervention remain unavailable, so they appear only as stress assumptions. Quarantined legacy duplicate mappings remain excluded.

## Research design

The default Terra experiment freezes calibration at `2022-05-06 23:59:59 UTC` and evaluates `2022-05-07 00:00` through `2022-05-13 23:59 UTC`. Model code receives a `CalibrationDatasetView`, a cutoff state, evaluation timestamps, frozen parameters, and a seed. It cannot receive `GroundTruthState`; the validator loads ground truth only after simulation completes.

Every replay records calibration/evaluation windows, cutoff, dataset/model versions, git commit, seed, scenario parameters, source manifest, and leakage-check status. Modes are `IN_SAMPLE_REPLAY`, `OUT_OF_SAMPLE_REPLAY`, and `COUNTERFACTUAL_STRESS`.

## Data integrity and provenance

Terra Classic is the primary historical chain. Ethereum Curve/bridge data is secondary contagion evidence, and market-provider data is an external cross-check. P2 data never silently replaces missing canonical chain data.

No historical endpoint or credential is bundled. Therefore the repository ships only `terra_fixture_v1`, a deterministic synthetic fixture visibly labelled `FIXTURE`. Historical-source health is now dynamic: a source is `UNAVAILABLE` only when neither a provider nor historical evidence is configured, `CONFIGURED` when an endpoint is present but not yet ingested, and `REAL_HISTORICAL` / `PARTIAL` when a versioned dataset actually carries that evidence. CSV, JSON, and Parquet imports carry source, chain, block/time range, quality flags, dataset hash, transformation version, and git commit.

### Configure historical sources

Copy `.env.example` to `.env` and configure only the providers you actually have:

```env
TERRA_ARCHIVE_LCD_URL=
TERRA_HISTORY_DATA_URL=
ETH_ARCHIVE_RPC_URL=
CURVE_HISTORY_DATA_URL=
BRIDGE_FLOW_DATA_URL=
```

`TERRA_HISTORY_DATA_URL`, `CURVE_HISTORY_DATA_URL`, and `BRIDGE_FLOW_DATA_URL` are normalized historical providers. The source-specific fetch scripts now perform a real HTTP download instead of writing a permanent `UNAVAILABLE` stub. A successful download is labelled `DOWNLOADED_UNVERIFIED`; validate provenance/schema before importing it as `REAL_HISTORICAL`.

Example:

```powershell
.\.venv\Scripts\python.exe scripts\terra\fetch_terra_history.py --output data\raw\terra_history.json
.\.venv\Scripts\python.exe scripts\terra\validate_dataset.py --input data\raw\terra_history.json --dataset-version terra_ground_truth_v1
.\scripts\terra\import_dataset.ps1 --input data\raw\terra_history.json --dataset-version terra_ground_truth_v1 --status REAL_HISTORICAL --source-name "Verified Terra historical provider" --source-type INDEXED_ONCHAIN
```

The Terra CLI now defaults to the same `DATABASE_URL` as the running API, so a dataset imported from the command line is visible in the dashboard without writing to a second SQLite database.

See [Terra provenance](docs/TERRA_DATA_PROVENANCE.md), [data dictionary](docs/TERRA_DATA_DICTIONARY.md), and the [sample schema](docs/data/README.md).

## Model families

- **Threshold** — pre-specified depeg/backing rule.
- **Hazard** — transparent aggregate discrete-time withdrawal hazard fallback. Cox PH is explicitly `UNAVAILABLE` when wallet event durations are absent.
- **System Dynamics** — aggregate UST selling → redemption → LUNA minting → price/backing feedback.
- **ABM** — heterogeneous depositor cohorts, arbitrage, protocol conversion, DEX liquidity, optional reserves, and decomposable decisions.

Validation includes MAE, RMSE, MAPE/sMAPE, correlation, directional accuracy, configurable event-timing errors, supply and withdrawal errors, and crisis classification. Metrics are displayed neutrally; the software does not auto-declare a winner.

## Architecture

- `sim`: API-independent Aave and Terra quantitative engines.
- `sim/terra`: dataset views, leakage guard, four model families, replay, metrics, benchmark, ablation, sensitivity, and counterfactuals.
- `backend`: FastAPI, SQLAlchemy, migrations, persistence, import services, export, and read-only chain adapters.
- `frontend`: Next.js research dashboard with a top-level Terra/Aave selector.
- `data`: immutable raw, interim, processed, fixture, export, and run layers.
- `docs`: methodology, assumptions, provenance, validation, limitations, and professor demo.

SQLite remains the default local database. PostgreSQL/Redis remain optional for the full topology.

## Bootstrap and start

PowerShell:

```powershell
.\scripts\bootstrap.ps1
.\scripts\dev.ps1
```

Bash:

```bash
./scripts/bootstrap.sh
./scripts/dev.sh
```

Open:

- Terra demo: `http://localhost:3000/terra/overview`
- Aave demo: `http://localhost:3000/overview`
- API docs: `http://localhost:8000/docs`

## Terra fixture workflow

```powershell
.\scripts\terra\run_replay.ps1 --model ABM --output data\exports\terra-abm.json
.\scripts\terra\run_benchmark.ps1 --output data\exports\terra-benchmark.json
.\scripts\terra\run_ablation.ps1 --output data\exports\terra-ablation.json
.\scripts\terra\run_counterfactual.ps1 --reaction-delay-hours 6 --output data\exports\terra-counterfactual.json
```

These results are software demonstrations, not historical empirical evidence, because the bundled dataset status is `FIXTURE`.

## Import historical Terra data

Validate first, then import with an honest status:

```powershell
.\.venv\Scripts\python.exe scripts\terra\validate_dataset.py --input path\terra.csv --dataset-version terra_ground_truth_v1
.\scripts\terra\import_dataset.ps1 --input path\terra.csv --dataset-version terra_ground_truth_v1 --status PARTIAL --source-name "Research export" --source-type INDEXED_ONCHAIN
```

Use `REAL_HISTORICAL` only when provenance actually supports that label. Import refuses duplicate timestamps, naive timestamps, impossible negative supplies, and a reused dataset version with a different hash.

## Terra May 2022 final research bundle

The final pipeline preserves the strict-OOS V2 artifact and builds a separate, explicitly post-trigger
conditional mechanism replay. It validates native-redemption provenance, excludes quarantined duplicate
and unavailable fields, and emits structural comparator, aleatory Monte Carlo, epistemic parameter
ensemble, ablation, sensitivity, six-hour moving-origin robustness, diagnostic, metrics, report, and
reproducibility artifacts under `data/processed/terra_final`.

```powershell
.\.venv\Scripts\python.exe scripts\terra\run_final_pipeline.py --overwrite-final
```

`--overwrite-final` is restricted to that generated final directory; it cannot overwrite the V1
benchmark or frozen V2 output.

Run and save exact local verification evidence separately after generation:

```powershell
.\.venv\Scripts\python.exe scripts\terra\run_audit_checks.py
```

Final scientific-audit provenance distinguishes the model source from the generated bundle:

- source code commit: `1e856ddc0e5ddf98ebeb361d6128735ba007d4f4`
- artifact bundle commit: `10946d41b7040e897570c7363c9798eb3743760f`

Documentation-only follow-up commits do not change the model logic, parameters, metrics, or numerical
artifact contents.

## One-command Terra presentation build

Build and validate the six presentation artifacts with the research-mode 100-run stress ensemble:

```powershell
.\.venv\Scripts\python.exe scripts\terra\run_demo_pipeline.py --research
```

For a quicker engineering iteration, use `--fast` (30 stress runs and a smaller bounded fit search). Outputs are written under `data/processed/terra_demo`:

- `historical_fit.json`
- `early_warning_timeline.json`
- `stress_test.json`
- `mechanism_check.json`
- `presentation_summary.json`
- `reproducibility_manifest.json`

This command verifies the 1,776-row extended dataset and the 277,342-event native-swap extract before generating results. It never overwrites the frozen V1/V2/V4 research artifacts.

## Terra API

Core endpoints include `/api/v1/case-studies`, `/api/v1/terra/status`, dataset import/list/timeseries/provenance, replay lifecycle/timeseries/metrics/events/export, benchmark, ablation, sensitivity, and counterfactual execution. Presentation endpoints are:

- `GET /api/v1/terra/demo/historical-data`
- `POST /api/v1/terra/historical-fit` and `GET /api/v1/terra/historical-fit/latest`
- `GET /api/v1/terra/early-warning` and `POST /api/v1/terra/early-warning/rebuild`
- `POST /api/v1/terra/stress-test` and `GET /api/v1/terra/stress-test/latest`
- `GET /api/v1/terra/mechanism-check`

The export ZIP contains `manifest.json`, source/cutoff/parameter/model files, simulation and ground-truth CSVs, validation metrics, agent events, quality report, and charts.

## Aave contemporary stress test

The original case remains intact. Create an immutable `FIXTURE`, `REAL_MAINNET`, or `CACHED_MAINNET` snapshot, lock a scenario, then run deterministic or seeded Monte Carlo stress. Ethereum integration is strictly read-only: no signer, private-key setting, `eth_sendTransaction`, or `eth_sendRawTransaction` path exists.

The professor preset remains ETH −20%, liquidity haircut 40%, gas 2×, arbitrage capacity 50%, seed `20260914`. No-cascade results are reported as-is.

### Aave snapshot selection and persistence

The dashboard treats the selected simulation snapshot and current live connectivity as independent facts. `REAL_MAINNET` or `CACHED_MAINNET` is frozen, reproducible evidence and remains usable if RPC access later goes offline. The Live Source Availability panel only reports whether a new snapshot can currently be built; it never changes the selected snapshot mode. `APP_MODE` remains development/backend capability metadata and does not override the snapshot ID selected in the UI.

On load, the dashboard respects a valid saved selection. If that ID is stale it clears the ID, shows a notice, and selects the newest stored `REAL_MAINNET` snapshot (then `CACHED_MAINNET`) by block and retrieval time. Fixture is automatic only when there is no stored Mainnet snapshot and a new Mainnet snapshot cannot be created.

The Selected Data Source panel supports three explicit workflows:

1. Select an existing verified `REAL_MAINNET` or `CACHED_MAINNET` snapshot from the runtime database.
2. Choose **Create Fresh Mainnet Snapshot** to build coordinated The Graph, Aave RPC, and Uniswap V3 state. This is never started automatically on page load.
3. Choose **Use Fixture Dataset** for development/testing. Fixture is synthetic and is not Mainnet evidence.

The committed artifact and runtime SQLite record are intentionally distinct. To validate and idempotently import the approved repository artifact `data/processed/mainnet/aave_uniswap_snapshot_26045352.json` into the active database, use the UI action or:

```powershell
Invoke-RestMethod -Method Post http://localhost:8000/api/v1/snapshots/import-mainnet-artifact
```

The endpoint accepts no file path and only reads that approved artifact. It rejects malformed data, non-Mainnet modes, and non-Ethereum chain IDs. `GET /api/v1/snapshots` returns lightweight selector metadata rather than full borrower/tick payloads; retrieve a selected snapshot by ID for its complete immutable state.

## Multi-Protocol / Multilayer Contagion Graph

The Aave dashboard includes an evidence-backed cross-protocol network at `/contagion`. The current scientific core contains exactly two protocols—Aave V3 and Uniswap V3—plus WETH, USDC, an aggregated borrower cohort, simulated liquidator and arbitrageur roles, and a reference-market context node. It is not a full map of DeFi.

The graph is a derived analysis layer over immutable snapshots and saved runs:

```text
WETH shock → Aave → liquidation → Uniswap → price impact → WETH → Aave
```

- Node layers are `PROTOCOL`, `ASSET`, `AGENT_ROLE`, and `REFERENCE_MARKET`. Borrowers remain aggregated in the main view; raw borrower addresses are never emitted.
- Parallel directed edges preserve collateral, debt, borrower exposure, liquidation, execution-price, feedback, liquidator, arbitrage, and reference-price semantics instead of collapsing them in the scientific payload.
- Every node and edge distinguishes observed on-chain/snapshot evidence, simulated run output, derived metrics, and scenario assumptions.
- Structural graphs require only a stored snapshot. Run-weighted graphs consume the completed run's saved events and never rerun the simulation.
- Wave playback starts at the initial state and adds only frames supported by deterministic run events. Monte Carlo output remains an aggregate summary and does not fabricate wave paths.

Raw values are retained alongside bounded `[0, 1]` visualization scores. WETH and USDC exposure use shares of modeled collateral and debt. Liquidation pressure is execution value divided by selected-pool 2%-depth and visualized as `pressure / (1 + pressure)`. Price impact uses `min(1, absolute impact / 2%)`, where 2% is only a display reference. Later-wave feedback uses liquidated debt divided by sampled debt. Arbitrage recovery uses recovered spread divided by pre-arbitrage spread. These dimensionless scores are comparison indicators—not probabilities, correlations, causal probabilities, or a total systemic-risk score.

Centrality is conditional on this small modeled topology. Parallel relations are collapsed with the maximum normalized channel score per directed pair. In/out degree and unweighted betweenness describe structure; weighted influence is exploratory. Eigenvector centrality is returned only if it converges, otherwise the API supplies an explicit unavailable reason. The structural bridge is the highest-betweenness node with deterministic lexicographic tie-breaking; it is not hard-coded.

The contagion matrix is source-by-target and displays the maximum active normalized transmission score. Its cells retain all raw parallel-edge details, relation types, evidence statuses, and formulas. The optional Future Expansion display ghosts Compound, Maker, and Curve as `NOT_INGESTED`; those conceptual nodes are off by default and never enter the API graph, matrix, centrality, simulation, or protocol counts.

API endpoints:

- `GET /api/v1/snapshots/{snapshot_id}/contagion-graph`
- `GET /api/v1/runs/{run_id}/contagion-graph`

Completed deterministic run exports also include `contagion_graph.json`, `contagion_matrix.csv`, and `centrality.json` in the experiment ZIP.

Research limitations: the core covers only two protocols; borrowers are aggregated; normalized scores are visualization indices; centrality depends on the modeled topology; simulated edges do not establish historical causality; scenario controls are not observed probabilities; and future protocols remain conceptual until separately ingested and verified.

## Database migrations

```powershell
.\.venv\Scripts\alembic.exe upgrade head
```

Migration `0002_terra_research` adds case studies, dataset manifests/sources, hourly Terra states, wallet cohorts, historical replays, model benchmarks, and generic Terra experiment records.

## Tests

```powershell
.\scripts\test.ps1
```

The suite includes timestamp/timezone validation, cutoff enforcement, the mandatory ground-truth isolation test, manifests/hashes, Terra accounting and behavior, deterministic replay, metrics/timing, benchmark/ablation/counterfactuals, API/export lifecycle, the full original Aave suite, frontend tests, lint, and production build.

## Scientific limitations

Archival Terra endpoints may be incomplete; wallet behavior and confidence are only partially observable; CEX order books may be absent; protocol conversion and aggregate DEX execution are simplified; missing intervals may remain; out-of-sample historical replay is not prospective prediction; and Terra validation does not validate Aave liquidation mechanics. See [research limitations](docs/RESEARCH_LIMITATIONS.md).
