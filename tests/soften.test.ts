import { expect, test } from "vitest";
import { COLS, ROWS } from "../src/engine/types";
import { filled, half, packed, SLIP } from "../src/components/soften";

const flat = (at: (r: number, c: number) => number) => Float32Array.from({ length: COLS * ROWS }, (_, i) => at(Math.floor(i / COLS), i % COLS));

test("numbers survive the trip to the graphics chip", () => {
  expect([half(0), half(1), half(-2), half(.5), half(65504)]).toEqual([0, 0x3c00, 0xc000, 0x3800, 0x7bff]);
});
test("smoothing for the picture leaves a straight front exactly where it was", () => {
  const map = flat((r) => 1 + r / 40), soft = filled(map);
  for (const r of [60, 150, 240]) expect(soft[r * COLS + 100]!).toBeCloseTo(map[r * COLS + 100]!, 3);
});
test("two seas on either side of a thin strip of land never mix", () => {
  const map = flat((_, c) => (c === 300 ? Infinity : c < 300 ? 2 : 9)), soft = filled(map);
  expect(soft[100 * COLS + 299]!).toBeCloseTo(2, 3); expect(soft[100 * COLS + 301]!).toBeCloseTo(9, 3);
});
test("the solver's own map is left alone", () => {
  const map = flat((r, c) => (r + c) % 17), before = map.slice(); const t = performance.now(); packed(map); console.log(`one map: ${(performance.now() - t).toFixed(0)} ms`); expect(map).toEqual(before);
});
test("near its start the wave is drawn where the solver has it, and nowhere more than three minutes away", () => {
  const map = flat((r, c) => Math.hypot(r - 150, c - 360) * .07), soft = filled(map); let most = 0;
  for (let i = 0; i < map.length; i++) most = Math.max(most, Math.abs(soft[i]! - map[i]!));
  expect(soft[150 * COLS + 360]!).toBe(0); expect(most).toBeLessThanOrEqual(SLIP + 1e-4);
  const inside = (m: Float32Array, h: number) => m.reduce((n, t) => n + Number(t < h), 0);
  for (const h of [.5, 1, 3]) expect(Math.abs(inside(soft, h) / inside(map, h) - 1)).toBeLessThan(.12);
});
