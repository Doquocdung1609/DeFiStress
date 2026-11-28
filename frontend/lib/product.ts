import type { Run } from "./api";
export type SavedScenario = { id: string; snapshot_id: string; config: Record<string, number|string|null> };
export function savedRunIds(raw: string | null): string[] {
  try { const value: unknown = JSON.parse(raw ?? "[]"); return Array.isArray(value) ? [...new Set(value.filter((x):x is string=> typeof x === "string" && x.length>0))] : []; } catch { return []; }
}
export function compatibleRuns(runs: Run[], scenarios: SavedScenario[], snapshotId: string): Run[] {
  const ids = new Set(scenarios.filter(x=>x.snapshot_id===snapshotId).map(x=>x.id));
  return runs.filter(x=> x.status==="COMPLETE" && !x.result?.monte_carlo && ids.has(x.scenario_id ?? ""));
}
export function belowHealthLimit(hf: number, limit: number|null): boolean { return limit === null || hf < limit; }

export function warningScoreLabel(name: string, score: {numerator:string;denominator:string}|null): string {
  if (!score) return "Chưa đủ dữ liệu đánh giá";
  const n=Number(score.numerator),d=Number(score.denominator);
  if (!Number.isFinite(n)||!Number.isFinite(d)||d<=0) return "Chưa có điểm hợp lệ";
  const value=new Intl.NumberFormat("vi-VN",{maximumFractionDigits:2}).format(n/d*100);
  return name==="B1" ? `${value}% lệch neo` : name==="B2" ? `${value}% suy giảm` : name==="B3" ? `${value}/100 điểm tổng hợp` : "Đường cơ sở";
}
export function sixtyPercentQuantity(quantity:string):string|null {
  if (!/^\d{1,30}(\.\d{1,18})?$/.test(quantity)) return null;
  const [whole,fraction=""]=quantity.split(".");
  const n=BigInt(whole+fraction)*6n;
  const digits=n.toString().padStart(fraction.length+2,"0");
  return (digits.slice(0,-fraction.length-1)+"."+digits.slice(-fraction.length-1)).replace(/\.?0+$/,"");
}

export function priceImpactMetrics(metrics:Record<string,number|null>):{immediate:number|null;residual:number|null}{return {immediate:metrics.max_intrawave_liquidation_price_impact??null,residual:metrics.max_post_arbitrage_spread??null};}
