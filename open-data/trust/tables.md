# Tables (made by trust/table.py; done after the main test)

## 38 test waves, every clock moved N minutes early or late

| Gauges kept | Clock error, min | Waves | Middle miss, km (95% range) | Same waves, nothing changed | Within 100 km | Within 300 km | Within 1,000 km | Warned | Big misses warned | No warning, but over 1,000 km | Warned, and over 1,000 km |
|---|---|---|---|---|---|---|---|---|---|---|---|
| all | 0 | 38 | 126 (92 to 284) | 126 | 40% (24 to 55) | 68% (53 to 82) | 82% (68 to 92) | 82% | 86% | 14% | 19% |
| all | 1 | 38 | 139 (92 to 288) | 126 | 40% (24 to 54) | 66% (50 to 80) | 83% (70 to 93) | 82% | 85% | 14% | 18% |
| all | 5 | 38 | 169 (107 to 305) | 126 | 36% (23 to 48) | 65% (50 to 78) | 82% (70 to 92) | 82% | 85% | 14% | 18% |
| all | 15 | 38 | 271 (175 to 397) | 126 | 23% (15 to 31) | 53% (41 to 65) | 75% (64 to 86) | 79% | 91% | 10% | 28% |
| all | 30 | 38 | 288 (218 to 397) | 126 | 20% (13 to 28) | 51% (38 to 62) | 76% (64 to 86) | 72% | 90% | 9% | 30% |
| 5 | 0 | 11 | 101 (52 to 874) | 101 | 47% (18 to 74) | 52% (25 to 79) | 82% (54 to 100) | 91% | 50% | 100% | 10% |
| 5 | 1 | 11 | 107 (52 to 809) | 101 | 45% (18 to 72) | 52% (25 to 79) | 82% (54 to 100) | 91% | 50% | 98% | 10% |
| 5 | 5 | 11 | 312 (79 to 874) | 101 | 37% (14 to 61) | 49% (22 to 76) | 80% (54 to 99) | 90% | 55% | 89% | 12% |
| 5 | 15 | 11 | 397 (110 to 958) | 101 | 28% (11 to 46) | 42% (18 to 67) | 74% (50 to 93) | 89% | 71% | 67% | 21% |
| 5 | 30 | 11 | 397 (165 to 1267) | 101 | 24% (9 to 41) | 39% (16 to 63) | 71% (48 to 90) | 82% | 71% | 47% | 25% |
| 4 | 0 | 34 | 139 (90 to 284) | 112 | 41% (26 to 57) | 70% (54 to 84) | 86% (75 to 96) | 79% | 83% | 12% | 15% |
| 4 | 1 | 34 | 139 (85 to 284) | 112 | 41% (27 to 56) | 68% (52 to 82) | 87% (77 to 96) | 79% | 81% | 12% | 14% |
| 4 | 5 | 34 | 148 (101 to 262) | 112 | 37% (24 to 50) | 68% (54 to 82) | 86% (76 to 95) | 79% | 82% | 12% | 15% |
| 4 | 15 | 34 | 262 (172 to 343) | 112 | 22% (14 to 30) | 55% (42 to 67) | 78% (68 to 87) | 75% | 88% | 11% | 26% |
| 4 | 30 | 34 | 282 (210 to 352) | 112 | 20% (13 to 27) | 52% (40 to 65) | 79% (68 to 88) | 67% | 84% | 10% | 26% |
| 3 | 0 | 38 | 246 (139 to 397) | 126 | 28% (17 to 39) | 56% (43 to 69) | 74% (62 to 86) | 100% | 100% | none unwarned | 26% |
| 3 | 1 | 38 | 246 (139 to 397) | 126 | 28% (17 to 39) | 56% (42 to 69) | 75% (62 to 86) | 100% | 100% | none unwarned | 25% |
| 3 | 5 | 38 | 256 (148 to 417) | 126 | 25% (16 to 35) | 55% (42 to 67) | 74% (62 to 84) | 100% | 100% | none unwarned | 26% |
| 3 | 15 | 38 | 302 (198 to 526) | 126 | 20% (12 to 27) | 50% (37 to 61) | 69% (58 to 79) | 100% | 100% | none unwarned | 31% |
| 3 | 30 | 38 | 320 (219 to 611) | 126 | 18% (11 to 25) | 49% (36 to 60) | 70% (58 to 80) | 100% | 100% | none unwarned | 30% |

## 125 non-test waves (used for tuning or seen in the early trial), same errors

| Gauges kept | Clock error, min | Waves | Middle miss, km (95% range) | Same waves, nothing changed | Within 100 km | Within 300 km | Within 1,000 km | Warned | Big misses warned | No warning, but over 1,000 km | Warned, and over 1,000 km |
|---|---|---|---|---|---|---|---|---|---|---|---|
| all | 0 | 125 | 142 (106 to 184) | 142 | 38% (30 to 46) | 70% (62 to 78) | 84% (78 to 90) | 57% | 100% | 0% | 28% |
| all | 1 | 125 | 139 (108 to 184) | 142 | 38% (31 to 46) | 71% (63 to 79) | 85% (79 to 90) | 58% | 100% | 0% | 27% |
| all | 5 | 125 | 156 (123 to 189) | 142 | 36% (30 to 43) | 70% (62 to 77) | 85% (79 to 91) | 58% | 100% | 0% | 25% |
| all | 15 | 125 | 209 (179 to 257) | 142 | 23% (19 to 29) | 62% (55 to 68) | 83% (77 to 88) | 60% | 98% | 1% | 28% |
| all | 30 | 125 | 280 (248 to 339) | 142 | 16% (12 to 20) | 52% (46 to 58) | 82% (76 to 87) | 66% | 98% | 1% | 27% |
| 10 | 0 | 72 | 164 (120 to 207) | 131 | 34% (25 to 44) | 67% (57 to 76) | 83% (75 to 90) | 54% | 98% | 1% | 31% |
| 10 | 1 | 72 | 166 (123 to 207) | 131 | 34% (25 to 43) | 67% (58 to 76) | 83% (75 to 90) | 54% | 98% | 1% | 31% |
| 10 | 5 | 72 | 170 (135 to 216) | 131 | 32% (24 to 40) | 67% (58 to 76) | 84% (76 to 90) | 54% | 98% | 1% | 30% |
| 10 | 15 | 72 | 221 (191 to 276) | 131 | 23% (17 to 30) | 60% (52 to 68) | 82% (74 to 89) | 58% | 99% | 0% | 30% |
| 10 | 30 | 72 | 319 (275 to 390) | 131 | 15% (11 to 20) | 46% (39 to 54) | 80% (73 to 88) | 64% | 96% | 2% | 30% |
| 7 | 0 | 107 | 199 (152 to 263) | 156 | 29% (22 to 36) | 59% (52 to 66) | 79% (72 to 85) | 68% | 96% | 3% | 30% |
| 7 | 1 | 107 | 200 (156 to 254) | 156 | 30% (23 to 36) | 59% (52 to 66) | 79% (73 to 86) | 68% | 96% | 3% | 29% |
| 7 | 5 | 107 | 214 (166 to 300) | 156 | 27% (21 to 33) | 58% (50 to 65) | 78% (72 to 85) | 68% | 97% | 2% | 31% |
| 7 | 15 | 107 | 279 (230 to 353) | 156 | 17% (13 to 21) | 52% (45 to 58) | 75% (69 to 81) | 70% | 97% | 3% | 34% |
| 7 | 30 | 107 | 386 (317 to 474) | 156 | 12% (9 to 15) | 42% (36 to 47) | 74% (68 to 79) | 71% | 93% | 6% | 34% |
| 5 | 0 | 123 | 234 (189 to 316) | 142 | 26% (20 to 32) | 55% (48 to 61) | 76% (70 to 81) | 72% | 95% | 4% | 32% |
| 5 | 1 | 123 | 231 (181 to 316) | 142 | 27% (21 to 32) | 55% (48 to 61) | 76% (70 to 81) | 72% | 95% | 4% | 32% |
| 5 | 5 | 123 | 253 (202 to 349) | 142 | 24% (18 to 29) | 53% (46 to 59) | 74% (68 to 80) | 72% | 96% | 4% | 34% |
| 5 | 15 | 123 | 334 (291 to 415) | 142 | 16% (12 to 20) | 46% (40 to 52) | 71% (65 to 77) | 72% | 93% | 7% | 37% |
| 5 | 30 | 123 | 442 (366 to 522) | 142 | 12% (9 to 14) | 38% (33 to 44) | 69% (63 to 75) | 71% | 91% | 10% | 40% |
| 4 | 0 | 125 | 299 (222 to 384) | 142 | 23% (18 to 28) | 50% (44 to 56) | 72% (66 to 77) | 76% | 92% | 9% | 35% |
| 4 | 1 | 125 | 308 (230 to 388) | 142 | 23% (18 to 28) | 50% (44 to 56) | 71% (66 to 76) | 76% | 93% | 9% | 35% |
| 4 | 5 | 125 | 328 (248 to 430) | 142 | 21% (17 to 26) | 48% (42 to 54) | 70% (65 to 75) | 75% | 92% | 10% | 37% |
| 4 | 15 | 125 | 386 (314 to 484) | 142 | 14% (10 to 17) | 43% (38 to 48) | 68% (63 to 73) | 74% | 90% | 13% | 38% |
| 4 | 30 | 125 | 468 (378 to 559) | 142 | 10% (7 to 12) | 37% (32 to 43) | 66% (61 to 72) | 73% | 90% | 13% | 41% |
| 3 | 0 | 125 | 467 (296 to 646) | 142 | 19% (15 to 23) | 44% (38 to 50) | 64% (58 to 70) | 100% | 100% | none unwarned | 36% |
| 3 | 1 | 125 | 472 (296 to 649) | 142 | 18% (14 to 23) | 44% (38 to 50) | 64% (58 to 70) | 100% | 100% | none unwarned | 36% |
| 3 | 5 | 125 | 485 (328 to 652) | 142 | 17% (13 to 20) | 43% (37 to 49) | 62% (57 to 68) | 100% | 100% | none unwarned | 38% |
| 3 | 15 | 125 | 554 (386 to 754) | 142 | 12% (10 to 15) | 39% (33 to 44) | 60% (55 to 66) | 100% | 100% | none unwarned | 40% |
| 3 | 30 | 125 | 632 (472 to 845) | 142 | 9% (7 to 12) | 34% (29 to 40) | 58% (53 to 64) | 100% | 100% | none unwarned | 42% |

## 38 test waves, bell-curve clock errors, all gauges

| Gauges kept | Clock error, min | Waves | Middle miss, km (95% range) | Same waves, nothing changed | Within 100 km | Within 300 km | Within 1,000 km | Warned | Big misses warned | No warning, but over 1,000 km | Warned, and over 1,000 km |
|---|---|---|---|---|---|---|---|---|---|---|---|
| all | 1 | 38 | 139 (92 to 288) | 126 | 40% (25 to 54) | 66% (50 to 80) | 82% (70 to 93) | 82% | 85% | 14% | 18% |
| all | 5 | 38 | 184 (111 to 320) | 126 | 34% (22 to 46) | 63% (48 to 76) | 83% (71 to 93) | 82% | 84% | 15% | 17% |
| all | 15 | 38 | 252 (175 to 397) | 126 | 23% (15 to 32) | 54% (42 to 66) | 77% (66 to 87) | 80% | 91% | 11% | 26% |
| all | 30 | 38 | 306 (228 to 456) | 126 | 18% (10 to 25) | 49% (37 to 61) | 75% (63 to 84) | 75% | 91% | 10% | 31% |

## Warning against miss size, 38 test waves, nothing changed

| | up to 100 km | 100 to 300 | 300 to 1,000 | over 1,000 | Middle miss, km |
|---|---|---|---|---|---|
| warned | 14 | 7 | 4 | 6 | 111 |
| no warning | 1 | 4 | 1 | 1 | 246 |

Reasons: {'patch too wide': 26, 'no warning': 7, 'fewer than 4 gauges': 4, 'clocks disagree': 1}. Reasons on misses over 1,000 km: {'patch too wide': 3, 'fewer than 4 gauges': 3, 'no warning': 1}. No warning but over 1,000 km: 1 of 7 (95% range 3% to 51%). Fisher p = 1.0.

## Warning against miss size, 125 nontest waves, nothing changed

| | up to 100 km | 100 to 300 | 300 to 1,000 | over 1,000 | Middle miss, km |
|---|---|---|---|---|---|
| warned | 28 | 16 | 7 | 20 | 159 |
| no warning | 19 | 25 | 10 | 0 | 133 |

Reasons: {'patch too wide': 67, 'clocks disagree': 4, 'no warning': 54}. Reasons on misses over 1,000 km: {'patch too wide': 18, 'clocks disagree': 2}. No warning but over 1,000 km: 0 of 54 (95% range 0% to 7%). Fisher p under 0.001.

## Warning against miss size, 66 seen waves, nothing changed

| | up to 100 km | 100 to 300 | 300 to 1,000 | over 1,000 | Middle miss, km |
|---|---|---|---|---|---|
| warned | 14 | 9 | 5 | 11 | 168 |
| no warning | 6 | 16 | 5 | 0 | 172 |

Reasons: {'clocks disagree': 2, 'no warning': 27, 'patch too wide': 37}. Reasons on misses over 1,000 km: {'clocks disagree': 1, 'patch too wide': 10}. No warning but over 1,000 km: 0 of 27 (95% range 0% to 12%). Fisher p = 0.002.

## Warning against miss size, 59 practice waves, nothing changed

| | up to 100 km | 100 to 300 | 300 to 1,000 | over 1,000 | Middle miss, km |
|---|---|---|---|---|---|
| warned | 14 | 7 | 2 | 9 | 123 |
| no warning | 13 | 9 | 5 | 0 | 102 |

Reasons: {'patch too wide': 30, 'no warning': 27, 'clocks disagree': 2}. Reasons on misses over 1,000 km: {'patch too wide': 8, 'clocks disagree': 1}. No warning but over 1,000 km: 0 of 27 (95% range 0% to 12%). Fisher p = 0.003.

## Warning against miss size, 64 seen, 6 or more gauges waves, nothing changed

| | up to 100 km | 100 to 300 | 300 to 1,000 | over 1,000 | Middle miss, km |
|---|---|---|---|---|---|
| warned | 14 | 9 | 5 | 10 | 163 |
| no warning | 6 | 16 | 4 | 0 | 164 |

Reasons: {'clocks disagree': 2, 'patch too wide': 36, 'no warning': 26}. Reasons on misses over 1,000 km: {'clocks disagree': 1, 'patch too wide': 9}. No warning but over 1,000 km: 0 of 26 (95% range 0% to 13%). Fisher p = 0.004.

## What predicts a miss over 1,000 km (picked: gap_from_pin)

| Measure | Risky when | AUC, cut non-test waves | AUC, uncut non-test | AUC, 38 test waves | Test: big misses flagged | Test: others flagged | p |
|---|---|---|---|---|---|---|---|
| gauges | at most 4.0 | 0.55 (0.52 to 0.58) | 0.49 (0.35 to 0.62) | 0.65 (0.35 to 0.92) | 5 of 7 | 22 of 31 | 1.0 |
| gap_from_pin | at least 231.1 | 0.71 (0.66 to 0.77) | 0.82 (0.7 to 0.93) | 0.51 (0.26 to 0.74) | 5 of 7 | 14 of 31 | 0.405 |
| spread_km | at least 603.6 | 0.57 (0.5 to 0.64) | 0.49 (0.37 to 0.61) | 0.73 (0.49 to 0.95) | 5 of 7 | 13 of 31 | 0.222 |
| one_coast | at most 0.0 | 0.56 (0.5 to 0.62) | 0.57 (0.49 to 0.64) | 0.7 (0.49 to 0.88) | 5 of 7 | 10 of 31 | 0.089 |
| gap_from_source | at least 243.4 | 0.78 (0.7 to 0.84) | 0.86 (0.74 to 0.95) | 0.76 (0.48 to 0.95) | 6 of 7 | 16 of 31 | 0.203 |
| patch_km | at least 1478.0 | 0.62 (0.55 to 0.68) | 0.69 (0.56 to 0.79) | 0.41 (0.21 to 0.63) | 5 of 7 | 23 of 31 | 1.0 |
| disagree_min | at least 10.7 | 0.55 (0.48 to 0.62) | 0.54 (0.4 to 0.69) | 0.53 (0.18 to 0.86) | 4 of 7 | 9 of 31 | 0.203 |
| warned | at least 1.0 | 0.63 (0.6 to 0.66) | 0.76 (0.71 to 0.8) | 0.53 (0.36 to 0.65) | 6 of 7 | 25 of 31 | 1.0 |

## The test waves missed by over 1,000 km

| Year | Place | Miss, km | Gauges | Angle gap from pin | Longest gauge-to-gauge distance, km | Warned |
|---|---|---|---|---|---|---|
| 1917 | KERMADEC ISLANDS | 5290 | 4 | 286 | 4192 | yes |
| 1928 | S. MEXICO | 6386 | 3 | 168 | 8321 | yes |
| 1929 | FOX ISLANDS, ALEUTIAN ISLANDS, AK | 1063 | 4 | 249 | 4185 | yes |
| 1946 | HONSHU: S COAST | 6619 | 3 | 274 | 8813 | yes |
| 1994 | S. KURIL ISLANDS | 6194 | 5 | 292 | 409 | yes |
| 1995 | S. KURIL ISLANDS | 6208 | 5 | 180 | 409 | **no** |
| 2010 | BONIN ISLANDS | 1374 | 3 | 250 | 3119 | yes |

## Added after review

```json
{
 "note": "runs, not separate waves: each wave is cut 10 times. [over 1,000 km, all]",
 "seen_cut_to": {
  "10": {
   "warned": [
    59,
    233
   ],
   "no warning": [
    3,
    177
   ]
  },
  "7": {
   "warned": [
    127,
    398
   ],
   "no warning": [
    5,
    202
   ]
  }
 },
 "cut_to_test_mix": {
  "nontest": {
   "warned": [
    326,
    964
   ],
   "no warning": [
    12,
    286
   ]
  },
  "seen": {
   "warned": [
    188,
    508
   ],
   "no warning": [
    9,
    152
   ]
  }
 },
 "same_way_runs": [
  {
   "keep": "all",
   "clock_error_min": 1,
   "pct": 12.2,
   "middle_km_without_them": 138.9
  },
  {
   "keep": "all",
   "clock_error_min": 5,
   "pct": 12.2,
   "middle_km_without_them": 168.8
  },
  {
   "keep": "all",
   "clock_error_min": 15,
   "pct": 12.2,
   "middle_km_without_them": 289.9
  },
  {
   "keep": "all",
   "clock_error_min": 30,
   "pct": 12.2,
   "middle_km_without_them": 311.5
  },
  {
   "keep": 5,
   "clock_error_min": 1,
   "pct": 6.9,
   "middle_km_without_them": 106.6
  },
  {
   "keep": 5,
   "clock_error_min": 5,
   "pct": 6.9,
   "middle_km_without_them": 323.9
  },
  {
   "keep": 5,
   "clock_error_min": 15,
   "pct": 6.9,
   "middle_km_without_them": 397.0
  },
  {
   "keep": 5,
   "clock_error_min": 30,
   "pct": 6.9,
   "middle_km_without_them": 397.0
  },
  {
   "keep": 4,
   "clock_error_min": 1,
   "pct": 12.5,
   "middle_km_without_them": 145.0
  },
  {
   "keep": 4,
   "clock_error_min": 5,
   "pct": 12.5,
   "middle_km_without_them": 157.7
  },
  {
   "keep": 4,
   "clock_error_min": 15,
   "pct": 12.5,
   "middle_km_without_them": 271.0
  },
  {
   "keep": 4,
   "clock_error_min": 30,
   "pct": 12.5,
   "middle_km_without_them": 304.5
  },
  {
   "keep": 3,
   "clock_error_min": 1,
   "pct": 25.1,
   "middle_km_without_them": 245.9
  },
  {
   "keep": 3,
   "clock_error_min": 5,
   "pct": 25.1,
   "middle_km_without_them": 255.6
  },
  {
   "keep": 3,
   "clock_error_min": 15,
   "pct": 25.1,
   "middle_km_without_them": 319.8
  },
  {
   "keep": 3,
   "clock_error_min": 30,
   "pct": 25.1,
   "middle_km_without_them": 340.5
  }
 ],
 "gauges_within_1000_km": {
  "test": {
   "yes": {
    "waves": 23,
    "middle_km": 84.9,
    "over_1000": 2
   },
   "no": {
    "waves": 15,
    "middle_km": 420.7,
    "over_1000": 5
   }
  },
  "uncut": {
   "yes": {
    "waves": 27,
    "middle_km": 54.6,
    "over_1000": 2
   },
   "no": {
    "waves": 98,
    "middle_km": 172.2,
    "over_1000": 18
   }
  }
 }
}
```
