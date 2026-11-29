import { describe, expect, it } from "vitest";
import { apiErrorMessage, money, percent, tokenQuantity, poolFee } from "./api";

describe("formatters", () => {
  it("formats finite metrics", () => {
    expect(money(1200)).toBe("1.200 USD");
    expect(percent(0.125)).toBe("12,5%");
    expect(tokenQuantity(1234.56)).toBe("1.234,56");
    expect(money(0.00001)).toBe("< 0,01 USD");
    expect(money(0.01691999)).toBe("0,02 USD");
    expect(tokenQuantity(null)).toBe("—");
    expect([100,500,3000,10000].map(poolFee)).toEqual(["0,01%","0,05%","0,30%","1%"]);
  });

  it("does not render NaN", () => {
    expect(money(Number.NaN)).toBe("—");
    expect(percent(null)).toBe("—");
  });
});

describe("API validation errors", () => {
  it("names the invalid field and explains the problem", () => {
    expect(apiErrorMessage({ detail: [{ loc: ["body", "ust_price"], msg: "Value error, price must be positive" }] }, 422))
      .toContain("ust_price: Value error, price must be positive");
  });
});

