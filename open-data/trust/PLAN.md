# When can the pin be believed? Plan for a check done after the main test
Written Dec 23, 2026, before any run below. **Everything here is done after the main test.** It changes no rule, setting, sealed test or score.
I already knew each test wave's miss, gauge count and warning when I wrote this, and I knew the Kuril 1995 story. So part 3 is not a blind test.

**Waves.** Test: the 38 fresh waves. Non-test: the 59 practice and 66 seen waves (125).
**Engine.** `locate()` and `answers()` in scripts/locate.py with settings.json, unchanged. "Miss" is distance from the recorded source.

## 1. Fewer gauges, worse clocks
- Keep all, 10, 7, 5, 4 or 3 gauges, picked at random. A wave counts at a level only if it has that many.
- The test waves have 3 to 6 gauges, so 10 and 7 cannot be run on them. Those levels are shown on the non-test waves only.
- Clock error of N minutes: every kept clock is moved by exactly N minutes, early or late by coin flip. N = 0, 1, 5, 15, 30. This comes on top of whatever error the real times already have.
- 200 repeats per test wave, 10 per non-test wave. Seed 20261223 plus the event number. The same picks and coin flips are used at every N, and a smaller pick is always part of the larger one.
- Reported: middle miss and share within 100, 300 and 1,000 km, every wave weighing the same. 95% ranges redraw whole waves 2,000 times. Next to each level: the same waves with all their gauges.
- Side check, test waves, all gauges: bell-curve errors with a typical size (standard deviation) of N, 100 repeats.

## 2. Does the warning go with the big misses?
Warned = the app says "Can't tell" (under 4 gauges, a patch over 750 km, or clocks over 60 minutes apart). Table of warned or not against under 100, 100 to 300, 300 to 1,000 and over 1,000 km, with reasons. A two-sided Fisher exact test on over 1,000 km.

## 3. What best predicts a big miss (over 1,000 km)?
- **Gauge count.**
- **Angle gap:** the widest empty angle around the pin, seen from the pin. The recorded source version is shown too, but nobody has it in real use, so it cannot be picked.
- **One coast:** the longest distance between any two gauges. As a yes/no flag: under 1,000 km. This is a stand-in, it does not look at the coastline.
- For comparison only: the app's own patch size and clock disagreement.

Non-test waves have more gauges than test waves, so I tune on non-test waves cut at random to the test waves' mix of counts (3, 4, 5, 6 gauges in the ratio 4 : 23 : 10 : 1), 10 cuts per wave. The uncut non-test waves are shown too.
Which direction is bad and the cutoff are both chosen there. Score = AUC (chance that a big miss ranks as riskier than a smaller one; 0.5 is a coin flip). The best of the three is picked by AUC on the cut waves; its cutoff is the one with the largest (share of big misses flagged minus share of others flagged). Then it is checked once on the 38 test waves. All three are printed for the test waves, with the picked one named.
