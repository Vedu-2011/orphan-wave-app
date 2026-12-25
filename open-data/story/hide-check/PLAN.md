# How often does "Hide a tsunami" work? The plan
Written and committed before the run. It was made after the main test, and it changes no rule, setting or score. The 126 km on 38 real waves stays the main result.

## Why
The site's first tap is now "hide a tsunami and the app finds it". One run shows one number. I have never measured how the app does on many hidden waves.

## What
- 400 hidden spots, picked by a computer with one fixed seed (20261224). Sea squares between 60°S and 60°N, each picked in proportion to its real area. A spot no gauge can hear is skipped and replaced, and I count those.
- Each spot is solved with the site's own code (`hideAndFind`, app commit 63d954b) and its own clock mistakes, clock seed = 1 to 400.
- Each spot is solved twice: with the usual clock mistakes, and with one clock also set 3 hours wrong.

## Main number
The middle distance from the hidden spot to the pin over all 400, usual clocks, counting the ones where the app says "Can't tell". 95% range from 10,000 redraws.

## Also reported, whatever they show
- the same with one clock broken
- how many say "Can't tell", and the middle miss of the answered and refused ones
- how many miss by over 1,000 km
- the simple guess: the spot of the first gauge to see the wave, and how often the pin is closer

## Rules
- Run once. The code is tried first on 3 spots with another seed (7), and those are not used.
- No result is left out.
- This is an easy test. The app makes the wave and finds it on the same sea map, so it says nothing about how well it does on real waves.
