import { describe, expect, it } from "vitest";
import { belowHealthLimit, compatibleRuns, savedRunIds, sixtyPercentQuantity, warningScoreLabel } from "./product";
import type { Run } from "./api";
describe("Product data boundaries",()=>{
  it("does not cap All at HF10 and keeps HF1 out of HF<1",()=>{expect(belowHealthLimit(1000,null)).toBe(true);expect(belowHealthLimit(1,1)).toBe(false);});
  it("survives malformed saved history",()=>{expect(savedRunIds("bad")).toEqual([]);expect(savedRunIds('["a",null,"a",3]')).toEqual(["a"]);});
  it("requires the matching scenario snapshot and completed deterministic result",()=>{
    const run={id:"a",scenario_id:"s",status:"COMPLETE"} as Run;
    const scenarios=[{id:"s",snapshot_id:"real",config:{}}];
    expect(compatibleRuns([run],scenarios,"real")).toEqual([run]);
    expect(compatibleRuns([run],scenarios,"fixture")).toEqual([]);
    expect(compatibleRuns([{...run,status:"RUNNING"}],scenarios,"real")).toEqual([]);
    expect(compatibleRuns([{...run,scenario_id:undefined}],scenarios,"real")).toEqual([]);
  });
  it("preserves the distinct warning score units",()=>{expect(warningScoreLabel("B1",{numerator:"1",denominator:"100"})).toBe("1% lệch neo");expect(warningScoreLabel("B2",{numerator:"1",denominator:"10"})).toBe("10% suy giảm");expect(warningScoreLabel("B3",{numerator:"1",denominator:"2"})).toBe("50/100 điểm tổng hợp");});
  it("does not turn missing scores into zero",()=>expect(warningScoreLabel("B3",null)).toBe("Chưa đủ dữ liệu đánh giá"));
  it("calculates the explicit60% assumption with exact decimal arithmetic",()=>{expect(sixtyPercentQuantity("1000")).toBe("600");expect(sixtyPercentQuantity("0.01")).toBe("0.006");expect(sixtyPercentQuantity("bad")).toBeNull();});
});

import {priceImpactMetrics} from "./product";
it("keeps immediate liquidation impact separate from post-arbitrage residual and legacy metrics",()=>{expect(priceImpactMetrics({max_intrawave_liquidation_price_impact:.2,max_post_arbitrage_spread:.03,max_price_impact:.04})).toEqual({immediate:.2,residual:.03});expect(priceImpactMetrics({max_price_impact:.04})).toEqual({immediate:null,residual:null});});
