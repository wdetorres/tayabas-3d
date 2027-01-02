# Street check: how to go on

Goal: somebody who knows the street would not object to what we draw. Needed: the poblacion, Muntimbayan up to the city hall, Mateuna, the TCHI area, and every pasada route. An area is finished when a fresh random sample gets at least **11 of 12** views right. Go on until then.

Review progress on `codex/regidor-review` is in [REVIEW.md](REVIEW.md). Counts include the reviewed stretches. Poblacion scores use the latest random sample before corrections.

| Area | Stretches done | Last score |
|---|---|---|
| PE, poblacion east | 17 of 17 | 11 of 12 |
| PN, poblacion north | 18 of 18 | 11 of 12 |
| PW, poblacion west | 13 of 13 | 11 of 12 |
| M1, Mateuna, village streets | 9 of 13 | 9 of 12 |
| M2, Mateuna, Pagbilao road and bypass | 7 of 7 | 9 of 12 |
| B, Muntimbayan | 8 of 14 | 9 of 12 |
| T, TCHI | 3 of 10 in slanted views | 5 of 12, then 2 of 6 and 3 of 6 |

`STREETS.md` lists the stretches with their points, `MISTAKES.md` what the inspections found.

For Poblacion, see the review log for checks that still need local evidence. Other pending checks include M1 8 and 9 and TCHI from stretch 3. Also open: the guard house of the substation (near x 1481, z 469) should stand about 3 m further back and be about 4 m wide.

## One stretch

1. Look at each point in Street View, left, right and slanted along the fronts. Write down first what is there: each building with floors, wall, roof and front; fences, low walls, gates; trees and how much they hide; the ground. Look only: no saving, tracing or copying of pictures.
2. Draw ours at the same place and heading, and compare line by line. What failed most was the thing **nearest the camera**: gates, see-through fences, low walls, porches with grilles, planted beds, trees.
3. Correct it in a new `survey/fixes_*.json` that sorts last (words: `survey/FORMAT.md`), and walls and trees along roads in `js/verge.js`. Build with `python3 tools/houses.py survey data/houses.json`. The notes it prints are normal.
4. Draw the same views again. Run the checks below. Commit.

Measuring: Street View at `fov=90` in a window of 1210 x 907 is 106 degrees wide. In a picture 484 px wide the focal length is 181.5 px and the camera is 2.4 m high: metres ahead = 2.4 x 181.5 / (y of the foot - 194), metres right = ahead x (x - 242) / 181.5.

## Traps

- A later fixes file replaces a house's `part` **whole**: start from the earlier one.
- Houses below 37360 have true outlines from the map: change their look, not their place. The numbers from 37360 up are given anew by every build, so find those houses by place, in code too.
- New houses that touch a neighbour are moved by the builder without a word. Look up where they ended.
- `js/verge.js`: a wall needs all its words, colour too (`R 101 111 wire 1.8 #6e6a62`), or the page stops. Put `//` comments only at the end of a line.
- Two people in two areas: join the tables of `js/verge.js` item by item, never with git alone, then build the house data again.
- What is asked for each tuft of grass or each tree must be looked up by square (`within()` in `js/nature.js`), or phones drop frames.
- Landmarks and houses finished by hand stay as they are.

## Checks

`check_world`, `check_roads`, `check_houses`, `check_oldhouses`, `check_street` and `check_survey` in `tools/` (see `AGENTS.md`), then in the page `check_town.js` (`run`, `turns`) and `check_pasada.js` (`gives`, `buys`). Known and accepted: four light wall rubs at corners and one gap of 10 m in A. Mabini Street. Run `check_traffic` alone.
