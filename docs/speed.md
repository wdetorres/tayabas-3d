# Speed on weak devices

Measured in December 2026, before and after the work on the branch `fast-everywhere`. Every cell reads "before → after".

## How it was measured

`tools/speed.cjs` in Chrome, 360 x 740, touch, two pixels to a point. The processor is slowed 4 or 6 times. Loading runs on slow 4G (1.6 Mbit/s, 150 ms). Again:

```bash
PLAYWRIGHT=<folder of playwright-core> node tools/speed.cjs url=http://localhost:8137/ q=low cpu=4 net=slow views=load
PLAYWRIGHT=<folder of playwright-core> node tools/speed.cjs url=http://localhost:8137/ q=low cpu=4 views=plaza,ride,market,map shots=out
```

**The slowed processor does not slow the graphics chip.** The machine was a fast Mac, so the frame times below show the work of the scripts only. They do not say how many frames a cheap phone will draw. For the chip, look at pixels, triangles and draws.

The versions are `q=high`, `med`, `low` and `light`. `js/device.js` chooses one from the name of the graphics chip, memory and processor. `?q=` overrules it.

## Loading

| Version, processor | First picture, s | Can drive, s | Longest freeze, s | All freezes, s | Download, kB |
|---|---|---|---|---|---|
| low, 4x | 25.2 → 22.3 | 27.2 → 24 | 3.8 → 0.5 | 5.7 → 4.6 | 4142 → 3153 |
| low, 6x | 30.6 → 24.5 | 33.3 → 26.6 | 7.8 → 0.9 | 10.8 → 6.4 | 4142 → 3153 |
| light, 4x | 24.8 → 22.2 | 26.8 → 24.1 | 3.6 → 0.5 | 5.1 → 4.4 | 4142 → 3153 |
| light, 6x | 27 → 23.2 | 29.3 → 25.1 | 5.0 → 0.6 | 7.3 → 5.3 | 4142 → 3153 |
| med, 4x | 25.6 → 23.1 | 28.4 → 25.7 | 4.1 → 0.5 | 6.2 → 5.6 | 4142 → 3157 |
| med, 6x | 28.2 → 25 | 32 → 28.3 | 6.0 → 0.6 | 8.9 → 7.2 | 4142 → 3153 |

- The first words show after 1 second in every run, before and after.
- 107 requests before, 108 to 114 after. All versions but `light` fetch the finer ground picture (1.1 MB) once the town is on the screen. The table does not count it.
- Single runs move by about a second. The row "light, 6x" was measured twice; it shows the second, undisturbed pair.

## In the town

Frame time is typical / worst 5 %. Times in ms, triangles in thousands, pixels in millions, memory in MB.

| Version, processor, place | Frame | Script | Draws | Triangles | Pixels | Textures | Buffers | Script memory |
|---|---|---|---|---|---|---|---|---|
| low, 4x, plaza | 16.7/16.8 → 16.7/16.8 | 6.6 → 6.3 | 171 → 155 | 902 → 688 | 1.07 → 1.07 | 125 → 127 | 103 → 82 | 411 → 315 |
| low, 4x, driving | 16.7/16.7 → 16.7/16.8 | 11.3 → 8.1 | 172 → 155 | 880 → 664 | 1.07 → 1.07 | 125 → 127 | 114 → 93 | 418 → 323 |
| low, 4x, market | 16.7/16.8 → 16.7/16.7 | 7.4 → 9.3 | 183 → 159 | 945 → 726 | 1.07 → 1.07 | 125 → 127 | 119 → 94 | 397 → 312 |
| low, 4x, flying to the map | 16.7/16.8 → 16.7/16.8 | 4.3 → 5.2 | 307 → 292 | 621 → 541 | 1.07 → 1.07 | 125 → 127 | 125 → 91 | 401 → 290 |
| low, 4x, map | 16.7/16.7 → 16.7/16.8 | 4.4 → 4.1 | 231 → 231 | 300 → 300 | 1.07 → 1.07 | 125 → 127 | 124 → 91 | 400 → 289 |
| low, 6x, plaza | 16.7/16.7 → 16.7/16.7 | 11.8 → 11.7 | 169 → 154 | 897 → 684 | 1.07 → 1.07 | 125 → 127 | 100 → 80 | 398 → 302 |
| low, 6x, driving | 16.7/33.4 → 16.7/33.3 | 16.2 → 16 | 170 → 153 | 874 → 675 | 1.07 → 1.07 | 125 → 127 | 112 → 91 | 407 → 311 |
| low, 6x, market | 16.7/33.3 → 16.7/16.8 | 15.1 → 9.5 | 183 → 159 | 942 → 727 | 0.72 → 1.07 | 125 → 127 | 117 → 93 | 397 → 312 |
| low, 6x, flying to the map | 16.7/33.3 → 16.7/33.3 | 6.8 → 5.4 | 308 → 297 | 621 → 561 | 0.72 → 1.07 | 125 → 127 | 124 → 90 | 399 → 288 |
| low, 6x, map | 16.7/16.7 → 16.7/16.7 | 6.9 → 5.2 | 232 → 231 | 301 → 300 | 0.72 → 1.07 | 125 → 127 | 124 → 90 | 398 → 287 |
| light, 4x, plaza | 16.7/16.8 → 16.7/16.8 | 7.7 → 7.6 | 162 → 141 | 899 → 676 | 0.75 → 0.75 | 80 → 84 | 103 → 81 | 398 → 310 |
| light, 4x, driving | 16.7/33.3 → 16.7/16.8 | 11.5 → 10.4 | 163 → 142 | 876 → 647 | 0.75 → 0.75 | 80 → 84 | 114 → 92 | 406 → 319 |
| light, 4x, market | 16.7/16.7 → 16.7/16.7 | 6.2 → 6.9 | 170 → 147 | 917 → 704 | 0.75 → 0.75 | 80 → 84 | 117 → 92 | 395 → 309 |
| light, 4x, flying to the map | 16.7/16.8 → 16.7/16.8 | 4.2 → 3.2 | 327 → 237 | 571 → 493 | 0.75 → 0.75 | 80 → 84 | 124 → 90 | 396 → 286 |
| light, 4x, map | 16.7/16.7 → 16.7/16.8 | 3.5 → 3.5 | 232 → 231 | 301 → 300 | 0.75 → 0.75 | 80 → 84 | 124 → 89 | 396 → 284 |
| light, 6x, plaza | 16.7/16.8 → 16.7/16.7 | 9 → 7.7 | 160 → 141 | 893 → 676 | 0.75 → 0.75 | 80 → 84 | 102 → 80 | 395 → 298 |
| light, 6x, driving | 16.7/33.4 → 16.7/33.3 | 16.3 → 14.3 | 164 → 141 | 869 → 660 | 0.75 → 0.75 | 80 → 84 | 114 → 91 | 403 → 308 |
| light, 6x, market | 16.7/16.8 → 16.7/16.8 | 8.1 → 13.5 | 174 → 148 | 930 → 701 | 0.75 → 0.75 | 80 → 84 | 118 → 92 | 394 → 310 |
| light, 6x, flying to the map | 16.7/33.3 → 16.7/33.3 | 5.2 → 7.1 | 376 → 281 | 663 → 552 | 0.75 → 0.75 | 80 → 84 | 124 → 89 | 395 → 284 |
| light, 6x, map | 16.7/16.7 → 16.7/16.7 | 5.1 → 7.8 | 231 → 231 | 300 → 300 | 0.75 → 0.75 | 80 → 84 | 123 → 88 | 394 → 282 |
| med, 4x, plaza | 16.7/16.8 → 16.7/16.8 | 15.5 → 13.7 | - | - | 1.07 → 1.07 | 420 → 420 | 143 → 128 | 544 → 519 |
| med, 4x, driving | 16.7/33.4 → 16.7/33.3 | 17.4 → 15.7 | - | - | 1.07 → 1.07 | 420 → 420 | 165 → 150 | 549 → 525 |
| med, 4x, market | 16.7/33.4 → 16.7/16.7 | 20.2 → 10.7 | - | - | 1.07 → 1.07 | 420 → 420 | 166 → 152 | 528 → 504 |
| med, 4x, flying to the map | 16.7/33.2 → 16.7/33.3 | 4.5 → 5.4 | - | - | 0.72 → 1.07 | 398 → 420 | 156 → 143 | 474 → 451 |
| med, 4x, map | 16.7/16.7 → 16.7/16.8 | 4.6 → 4.5 | - | - | 0.72 → 1.07 | 398 → 420 | 156 → 143 | 474 → 450 |
| med, 6x, plaza | 16.8/33.4 → 16.7/33.4 | 23.1 → 22.6 | - | - | 0.72 → 1.07 | 398 → 420 | 134 → 121 | 543 → 519 |
| med, 6x, driving | 33.4/66.7 → 33.4/66.7 | 36.2 → 35.3 | - | - | 1.07 → 1.07 | 420 → 420 | 157 → 142 | 547 → 524 |
| med, 6x, market | 16.7/33.4 → 16.7/33.4 | 19.3 → 19.4 | - | - | 1.07 → 0.72 | 420 → 398 | 162 → 148 | 525 → 501 |
| med, 6x, flying to the map | 16.7/33.3 → 16.7/33.3 | 7.1 → 7.1 | - | - | 1.07 → 0.72 | 420 → 398 | 155 → 141 | 472 → 448 |
| med, 6x, map | 16.7/16.7 → 16.7/16.8 | 7.3 → 7.1 | - | - | 1.07 → 0.72 | 420 → 398 | 155 → 141 | 472 → 448 |

- The script time of a frame is about the same as before; single runs differ by some ms both ways. The gain in the town is memory and triangles. "med, 6x" was measured again with both versions side by side, so both show more load.
- `med` draws through extra passes, where the counter sees only the last one. So its draws and triangles are left out.
- Where pixels differ between before and after, the page had changed the sharpness by itself during the run.
- Each pixel is painted about 1.5 times in the street (`low`) and once on the map.
- `high` at 1366 x 768 on the Mac: same frame times and same picture, longest freeze while loading 1.1 → 0.2 s.

## What changed

- **Loading.** The small ground picture (234 kB) comes first. The town is built in slices with pauses, and shaders are prepared before the first picture. three.js comes in its minified files.
- **Memory.** `low` and `light` build the near version of a landmark only within 190 m and let it go beyond 420 m. Road paint is packed. Raw data is freed after building.
- **Drawing.** `low` and `light` draw one shadow map instead of two.
- **Choosing a version.** By the name of the chip, so a Windows laptop with many cores and weak graphics gets a light one.
- **Slow frames.** The page first lowers sharpness, then the reach of shadows, plants, houses and people. A step that does not help is undone. If it stays slow, the next visit starts one version lighter. It never reloads by itself.
- **A phone that closes the page** for lack of memory gets the lightest version when it comes back.
- **Failures.** No WebGL 2, an old browser, a broken or silent connection, a lost graphics context: each ends in a short text and a button.

## What only a real device can tell

- Frames per second, heat and battery on cheap Android phones and on laptops with built-in graphics.
- When iOS or Android closes the page for lack of memory.
- The browser inside the Facebook app.
- VoiceOver and TalkBack. Names and order were only checked in the page.

## Known limits

- iOS 16.3 and older, and Chrome before 89, cannot load the modules. They get a text that says so. This includes the iPhone 7 and older.
- Safari hides which iPhone it is. An old one starts at `low` and is only recognised by slow frames or by a closed page.
- With text twice as large on a 360 px screen, the direction words beside the small map run up to 44 px past the right edge. The arrow stays whole.
- About 1 MB of landmark code and 1.6 MB of data load before the first picture.
