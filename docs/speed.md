# Speed on weak devices

Measured in December 2026, with the passenger game in both versions: without and with the work on the branch `fast-everywhere`. Every cell reads "before → after".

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
| low, 4x | 26.8 → 24 | 29.5 → 26 | 4.9 → 0.6 | 7.0 → 5.6 | 4138 → 3157 |
| low, 6x | 28.7 → 24.4 | 32.5 → 26.8 | 6.2 → 0.7 | 9.3 → 6.0 | 4146 → 3157 |
| light, 4x | 24.7 → 21.3 | 26.8 → 23.3 | 3.4 → 0.5 | 5.1 → 3.7 | 4151 → 3157 |
| light, 6x | 30.6 → 23.6 | 33.1 → 25.6 | 7.6 → 0.7 | 10.9 → 5.5 | 4146 → 3157 |
| med, 4x | 25.2 → 21.8 | 27.9 → 24.1 | 3.8 → 0.4 | 5.8 → 4.9 | 4151 → 3157 |
| med, 6x | 27.7 → 24.3 | 31.5 → 27.6 | 5.5 → 0.7 | 8.5 → 7.0 | 4146 → 3157 |

- The first words show after 1 second in every run, before and after.
- 107 requests before, 108 to 114 after. All versions but `light` fetch the finer ground picture (1.1 MB) once the town is on the screen. The table does not count it.
- Single runs move by about a second. Both versions ran in turn, one browser at a time.

## In the town

Frame time is typical / worst 5 %. Times in ms, triangles in thousands, pixels in millions, memory in MB.

| Version, processor, place | Frame | Script | Draws | Triangles | Pixels | Textures | Buffers | Script memory |
|---|---|---|---|---|---|---|---|---|
| low, 4x, plaza | 16.7/16.8 → 16.7/16.8 | 5.3 → 4.6 | 171 → 155 | 902 → 688 | 1.07 → 1.07 | 125 → 127 | 103 → 81 | 411 → 313 |
| low, 4x, driving | 16.7/16.7 → 16.7/16.7 | 6 → 5.3 | 170 → 155 | 878 → 664 | 1.07 → 1.07 | 125 → 127 | 113 → 92 | 419 → 321 |
| low, 4x, market | 16.7/16.7 → 16.7/16.8 | 6.8 → 4.4 | 183 → 160 | 947 → 724 | 1.07 → 1.07 | 125 → 127 | 119 → 94 | 397 → 311 |
| low, 4x, flying to the map | 16.7/16.7 → 16.7/16.7 | 2.3 → 2.4 | 253 → 276 | 524 → 493 | 1.07 → 1.07 | 125 → 127 | 126 → 91 | 403 → 290 |
| low, 4x, map | 16.7/16.7 → 16.7/16.8 | 2.3 → 2 | 231 → 232 | 300 → 301 | 1.07 → 1.07 | 125 → 127 | 126 → 91 | 402 → 290 |
| low, 6x, plaza | 16.7/16.7 → 16.7/16.8 | 9.2 → 9 | 169 → 155 | 898 → 687 | 1.07 → 1.07 | 125 → 127 | 101 → 80 | 398 → 300 |
| low, 6x, driving | 16.7/16.8 → 16.7/16.8 | 8.4 → 11.3 | 171 → 153 | 867 → 673 | 1.07 → 1.07 | 125 → 127 | 111 → 90 | 406 → 309 |
| low, 6x, market | 16.7/16.7 → 16.7/16.8 | 8 → 8.8 | 182 → 159 | 944 → 724 | 1.07 → 1.07 | 125 → 127 | 118 → 93 | 397 → 311 |
| low, 6x, flying to the map | 16.7/33.3 → 16.7/33.3 | 5.2 → 3.7 | 309 → 292 | 621 → 541 | 1.07 → 1.07 | 125 → 127 | 124 → 90 | 400 → 289 |
| low, 6x, map | 16.7/16.7 → 16.7/16.7 | 5.4 → 4 | 231 → 231 | 300 → 300 | 1.07 → 1.07 | 125 → 127 | 124 → 90 | 398 → 288 |
| light, 4x, plaza | 16.7/16.7 → 16.7/16.7 | 6.5 → 5.8 | 162 → 141 | 897 → 675 | 0.75 → 0.75 | 80 → 84 | 102 → 80 | 407 → 300 |
| light, 4x, driving | 16.7/16.7 → 16.7/16.8 | 7.4 → 6.2 | 164 → 141 | 875 → 659 | 0.75 → 0.75 | 80 → 84 | 112 → 91 | 414 → 309 |
| light, 4x, market | 16.7/16.7 → 16.7/16.8 | 8.4 → 5.5 | 170 → 147 | 913 → 707 | 0.75 → 0.75 | 80 → 84 | 117 → 92 | 396 → 308 |
| light, 4x, flying to the map | 16.7/16.8 → 16.7/16.8 | 5.6 → 3.1 | 256 → 288 | 526 → 575 | 0.75 → 0.75 | 80 → 84 | 124 → 90 | 397 → 286 |
| light, 4x, map | 16.7/16.7 → 16.7/16.8 | 6.1 → 3.3 | 232 → 232 | 301 → 301 | 0.75 → 0.75 | 80 → 84 | 123 → 89 | 396 → 285 |
| light, 6x, plaza | 16.7/16.8 → 16.7/16.7 | 9.6 → 6.8 | 160 → 141 | 893 → 676 | 0.75 → 0.75 | 80 → 84 | 101 → 79 | 395 → 297 |
| light, 6x, driving | 16.7/16.8 → 16.7/16.8 | 11.5 → 8.4 | 164 → 141 | 870 → 652 | 0.75 → 0.75 | 80 → 84 | 112 → 90 | 402 → 305 |
| light, 6x, market | 16.7/16.7 → 16.7/16.7 | 7.8 → 6.7 | 174 → 148 | 922 → 708 | 0.75 → 0.75 | 80 → 84 | 116 → 91 | 394 → 308 |
| light, 6x, flying to the map | 16.7/16.8 → 16.7/16.8 | 3.8 → 2.8 | 290 → 232 | 599 → 449 | 0.75 → 0.75 | 80 → 84 | 124 → 89 | 396 → 284 |
| light, 6x, map | 16.7/16.8 → 16.7/16.7 | 4 → 3.3 | 231 → 232 | 300 → 301 | 0.75 → 0.75 | 80 → 84 | 123 → 88 | 394 → 283 |
| med, 4x, plaza | 16.7/16.7 → 16.7/16.7 | 10.1 → 10.6 | - | - | 1.07 → 1.07 | 420 → 420 | 135 → 124 | 545 → 520 |
| med, 4x, driving | 16.7/16.8 → 16.7/16.8 | 11.7 → 12.4 | - | - | 1.07 → 1.07 | 420 → 420 | 156 → 145 | 550 → 524 |
| med, 4x, market | 16.7/16.7 → 16.7/16.8 | 8.8 → 9.2 | - | - | 1.07 → 1.07 | 420 → 420 | 163 → 152 | 529 → 504 |
| med, 4x, flying to the map | 16.7/16.8 → 16.7/16.8 | 3.1 → 3.6 | - | - | 1.07 → 1.07 | 420 → 420 | 157 → 142 | 474 → 451 |
| med, 4x, map | 16.7/16.7 → 16.7/16.8 | 3.1 → 3.7 | - | - | 1.07 → 1.07 | 420 → 420 | 157 → 142 | 474 → 450 |
| med, 6x, plaza | 16.7/33.3 → 16.7/33.3 | 16.6 → 15.9 | - | - | 1.07 → 0.72 | 420 → 398 | 135 → 120 | 543 → 521 |
| med, 6x, driving | 16.7/33.4 → 16.7/33.4 | 22.3 → 21.3 | - | - | 1.07 → 0.72 | 420 → 398 | 156 → 142 | 547 → 526 |
| med, 6x, market | 16.7/16.8 → 16.7/16.8 | 13.6 → 14.2 | - | - | 0.72 → 0.72 | 398 → 398 | 162 → 148 | 524 → 503 |
| med, 6x, flying to the map | 16.7/33.3 → 16.7/33.3 | 4.3 → 4.4 | - | - | 0.72 → 0.72 | 398 → 398 | 155 → 140 | 472 → 449 |
| med, 6x, map | 16.7/16.7 → 16.7/16.8 | 4.9 → 4.4 | - | - | 0.72 → 0.72 | 398 → 398 | 155 → 140 | 472 → 448 |

- The script time of a frame is about the same as before; single runs differ by some ms both ways. The gain in the town is memory and triangles.
- `med` draws through extra passes, where the counter sees only the last one. So its draws and triangles are left out.
- Where pixels differ between before and after, the page had changed the sharpness by itself during the run.
- Each pixel is painted about 1.5 times in the street (`low`) and once on the map.
- `high` at 1366 x 768 on the Mac, connection not slowed, one run each: same frame times and same picture; longest freeze while loading 1.0 → 0.2 s, but the first picture came at 2.2 s instead of 1.8 s, because the building pauses in between.

## What changed

- **Loading.** The small ground picture (234 kB) comes first. The town is built in slices with pauses, and shaders are prepared before the first picture. three.js comes in its minified files.
- **Memory.** `low` and `light` build the near version of a landmark only within 190 m and let it go beyond 420 m. Road paint is packed. Raw data is freed after building.
- **Drawing.** `low` and `light` draw one shadow map instead of two. The shade of clouds is worked out only beyond 400 m, and nothing that faces away from the sun looks at the shadow map (the same picture, about a tenth less work for the chip).
- **Choosing a version.** By the name of the chip, so a Windows laptop with many cores and weak graphics gets a light one.
- **Slow frames.** The page first lowers sharpness, then the reach of shadows, plants, houses and people. A step that does not help is undone. Each step is judged after 2.5 seconds. When nothing is left to lower, `low` and `light` draw an even 30 pictures a second and try full speed again about once a minute; they never draw more than about 60 on a 120 Hz screen. If it stays slow, the next visit starts one version lighter. It never reloads because it is slow.
- **A phone that closes the page** for lack of memory gets the lightest version when it comes back.
- **Failures.** No WebGL 2, an old browser, a broken or silent connection, a lost graphics context: each ends in a short text and a button. `low` and `light` free the page's own copy of shapes once the graphics chip has them (`shed()` in `js/light.js`; read them through `unshed()`), so after a lost picture they open the page again at the same place, and wait for the signal first.

## What only a real device can tell

- Frames per second, heat and battery on cheap Android phones and on laptops with built-in graphics.
- When iOS or Android closes the page for lack of memory.
- The browser inside the Facebook app.
- VoiceOver and TalkBack. Names and order were only checked in the page.

## Known limits

- iOS 16.3 and older, and Chrome before 89, cannot load the modules. They get a text that says so. This includes the iPhone 7 and older.
- Safari hides which iPhone it is. An old one starts at `low` and is only recognised by slow frames or by a closed page.
- About 1 MB of landmark code and 1.6 MB of data load before the first picture.
