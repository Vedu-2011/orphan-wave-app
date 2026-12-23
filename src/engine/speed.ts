/** A tsunami is so long that its speed depends on water depth alone: speed = sqrt(gravity x depth). */
export const GRAVITY = 9.81;
/** Very shallow squares are treated as 10 m deep, the same as the scoring scripts. */
export const MIN_DEPTH = 10;
export const waveSpeedMs = (depth: number) => Math.sqrt(GRAVITY * Math.max(depth, MIN_DEPTH));
export const waveSpeedKmh = (depth: number) => waveSpeedMs(depth) * 3.6;
