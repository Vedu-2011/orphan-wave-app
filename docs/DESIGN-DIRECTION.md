# Look v3 (Dec 24): the order and the grid
Written before any code. This part wins over everything under it.

Order of the first page. Each section has one job and one thing to look at.
1. Hide a tsunami. The live globe under a studio lamp, with one real wave on it. Try it here.
2. How it works. One wave, Japan 2011, followed through three linked steps: 8 hours out, back to 4 hours, back to 0.
3. Six real waves. A deep ocean blue band. One wave is huge, the other five are a picker beside it.
4. The proof. 126 km, and one chart: this app, the first gauge and the flat sea in three rows on one scale.
5. The limits. How often it says Can't tell, as 7 and 31 balls. Under that, its worst answer on a globe, with the two other limits beside it.
6. Your own times. A real list of four gauge times and the pin it gives, with one button.

Grid: 12 columns, 1200 wide on a 1440 screen, the same edges in every section. Text starts on column 1 or column 7. The three steps and the two ball counts keep their own columns.
Type: five sizes only. Spacing: one gap between sections, one gap inside them.

# Design direction: warm studio
The object is an ocean globe on a studio table. The real sea floor is carved into it, the land has its real muted colour and real mountains (Dec 24, it used to be plain clay), the light is soft and comes from the upper left, and a hidden wave pushes the surface up as a real ridge.

What the strongest sites do that the old page did not:
1. One object owns the first screen. Ours was a map with text around it.
2. The type is huge and tight, in two tones, with line breaks picked by hand.
3. The thing you do is on the object. Here you tap the sea, and one button does it for you.
4. One big moment is planned. Here it is the rings closing and the pin landing.
5. The lower half is pictures of the work. Here they are fronts of real waves, not cards of text.

Colours: cream page #f8ebdc, dark brown ink #2a1b16, clay #9c4a27 for second lines and links, vermilion #de360a for the wave and what I worked out from it. The deep blue sea is the object, not a page colour.
Type: Schibsted Grotesk only. 800 weight, -0.045em, for headlines. At most three sizes on a screen.

First screen on a laptop: words in their own column at the left, the whole globe in the space that is left. Words, buttons and labels never touch the globe, in any state (`e2e/room.spec.ts` measures it). One exception: the short red message about a tap.
First screen on a phone: headline, globe, one red button ("Try it yourself"), with "Watch a real one" beside it.
The warning is a thin peach strip at the very top of every page. It stays there while scrolling and nothing slides under it (`--bar` in globals.css).
Below: six real waves as pictures, one accuracy chart, limits, the method in three still pictures, own gauge times.

Motion: the wave after a tap is the one big motion (Dec 24). It goes out for 1.9 s and back for 1.6 s, then the pin and the answer appear together. The globe turns only when a visitor drags it. If a place is out of sight, the view changes at once, with no turning. The wave moves by sea crossed, not by the clock, so its front is easy to see from half a second after the tap: a pale swell with a warm edge.
The magnifier opens over the pin and the recorded source when they are too close to tell apart. When the app says Can't tell, it opens over the area that fits instead, so the area is easy to see on a phone. That area is light in the water: palest where the clocks agree best, fading to lit blue at the edge.
With reduced motion only the result shows. No scroll scenes, no looping motion, no grain. The full keep and cut list is in docs/MOTION-LIST.md.


Other pages: words on one side and the thing they talk about on the other (a formula, a table, a chart, a globe). /misses alternates sides down the page. Every row in /waves has a red bar as long as its miss.
