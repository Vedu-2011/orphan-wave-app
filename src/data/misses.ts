/**
 * Why each miss of more than 1,000 km happened. Every number in a reason is checked against the
 * data by tests/misses.test.ts, so a reason cannot drift from the wave it describes.
 */
export const WHY: Record<number, string> = {
  1770: "Only three clocks, two in Hawaii and one in Peru. The closest was 6,575 km from the recorded source. Three clocks that far away fit thousands of places, and the best fit landed beside Honolulu.",
  1605: "Three clocks, and only Honolulu’s is close to my trip time. Apia’s is more than 2 hours late and Tofino’s almost 9 hours. With two clocks that far off, the third can’t outvote them.",
  2257: "Five clocks, all on one 409 km stretch of British Columbia, and they don’t fit my trip times. Counting from the recorded source, Winter Harbor’s is more than an hour late. Port Alberni’s looks more than 2 hours early, but that is my map: it has no inlet there and puts the gauge on the wrong side of Vancouver Island. A spot right beside the gauges happens to fit them better. This is the worst kind of miss, because the app gave this pin without a warning.",
  2230: "The same five British Columbia gauges, a year earlier. My map puts Port Alberni on the wrong side of the island here too. This time too many places fit, and the app refused to pin it.",
  1444: "Four clocks, in Hawaii, California and Canada. All of them sit north-east of the recorded source, so nothing on the other side holds the pin in place.",
  1613: "These clocks were good. All four are within 16 minutes of my trip times. But the nearest was 3,089 km away, and too many places fit.",
  5402: "Three clocks, two in Japan and one in Saipan, and none to the east. The pin slid east into the open Pacific.",
};
