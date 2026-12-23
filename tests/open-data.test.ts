import { expect, it } from "vitest";
import { check } from "../scripts/open-data";

it("open-data/ still matches its list of sums, with nothing missing or added", () => {
  const r = check();
  expect(r.wrong).toEqual([]);
  expect(r.files).toBeGreaterThan(50);
});
