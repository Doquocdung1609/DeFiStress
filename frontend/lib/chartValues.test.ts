import {describe,it,expect} from "vitest";
import {chartNumber,priceTick} from "./chartValues";
describe("financial chart values",()=>{it("keeps missing and invalid prices as gaps",()=>{expect(chartNumber(null)).toBeNull();expect(chartNumber(undefined)).toBeNull();expect(chartNumber("bad")).toBeNull();expect(chartNumber(0)).toBe(0);});it("only admits positive finite log values without epsilon",()=>{expect(chartNumber(0,true)).toBeNull();expect(chartNumber(-1,true)).toBeNull();expect(chartNumber(1e-9,true)).toBe(1e-9);expect(priceTick(1e-9)).not.toBe("0");});});
