/**
 * Why each miss of more than 1,000 km happened. Every number in a reason is checked against the
 * data by tests/misses.test.ts, so a reason cannot drift from the wave it describes.
 */
export const WHY: Record<number, string> = {
  1770: "Only three clocks, two in Hawaii and one in Peru. The closest was 6,575 km from the recorded source. Three clocks that far away fit thousands of places, and the best fit landed beside Honolulu.",
  1605: "Honolulu’s clock is within 10 minutes of my trip time. Tofino’s is almost 9 hours late. With three gauges, nothing could outvote the bad one.",
  2257: "Five clocks, but all on one 409 km stretch of British Columbia. They hear the wave from one side only, so they can’t say how far it came. This is the worst kind of miss, because the app gave this pin without a warning.",
  2230: "The same five British Columbia gauges, a year earlier. This time too many places fit, and the app refused to pin it.",
  1444: "Four clocks, in Hawaii, California and Canada. All of them sit north-east of the recorded source, so nothing on the other side holds the pin in place.",
  1613: "These clocks were good. All four are within 16 minutes of my trip times. But the nearest was 3,089 km away, and too many places fit.",
  5402: "Three clocks, two in Japan and one in Saipan, and none to the east. The pin slid east into the open Pacific.",
};
