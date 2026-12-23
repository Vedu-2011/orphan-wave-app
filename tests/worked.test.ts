import { expect, it } from "vitest";
import saved from "../src/data/worked.json";
import { worked } from "../scripts/worked-example";
it("the example on /how is what the data gives today", async () => expect(await worked()).toEqual(saved));
it("each leg can be redone on a calculator, and the sum is close to the app's own trip", () => {
  for (const g of saved.gauges) {
    let sum = 0;
    for (const r of g.rows) { expect(r.kmh).toBe(Math.round(Math.sqrt(9.81 * r.depth) * 3.6)); expect(r.minutes).toBe(Math.round((r.km / r.kmh) * 60)); sum += r.minutes; }
    expect(sum).toBe(g.minutes); expect(Math.abs(sum - g.app)).toBeLessThanOrEqual(5);
  }
});
