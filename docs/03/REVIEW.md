# Rauschen 03 · What was checked

Tested on 2 January 2027 with Chrome on Linux, Intel UHD 630 graphics, network switched off.

| Before (01) | After (03) |
|---|---|
| ![01](img/before-01.jpg) | ![03](img/city.jpg) |

| | |
|---|---|
| ![Reversed wind](img/reversed.jpg) | ![Long exposure](img/long-exposure.jpg) |
| ![Live tunnel](img/tunnel.jpg) | ![Nine measured blocks](img/nine-blocks.jpg) |
| ![200 leaves](img/leaves.jpg) | ![Tower profile](img/tower.jpg) |
| ![Air in Sperrstrasse](img/sperrstrasse.jpg) | ![Nine blocks, computed](img/nine-blocks-computed.jpg) |
| ![Guided walk](img/walk-sperrstrasse.jpg) | ![Without WebGL](img/no-webgl.jpg) |

## Results

`sh lab/check.sh` runs all quick checks in about 20 seconds: 13 tests, the scorer, the sensitivity sweep, a solver check and the wind tunnel comparison. `node lab/browser.mjs` drives the real page.

| Checked in the browser | Result |
|---|---|
| Opens on the Krim-Linde, 25 of 25, 14:00 record | passes |
| Reverse the wind, click the blocking building, back to the record | passes |
| Browser and headless give the same numbers | passes |
| Live tunnel, remove a building, old average is discarded | passes |
| Nine blocks: 90 blind points, 8 faster | passes |
| Leaf, 200 leaves, long exposure, sound only on request | passes |
| Keyboard: turn the wind, next tree, time strip, Escape | passes |
| Guided walk, restores the earlier view | passes |
| Phone size with touch, 390 × 844 | passes |
| Reduced motion: nothing moves by itself | passes |
| No WebGL: plan with the same numbers | passes |
| No network requests, no console errors | passes |

Ready after about 1.5 seconds. 54 to 61 frames per second at 1440 × 900. First tunnel average after about 8 seconds. One file, 2.4 MB. Sizes tested: 1440 × 900, 1280 × 800, 1280 × 640, 1024 × 768, 390 × 844.

## Found and repaired in the second pass

- The air looked like rain. It is now drawn as long, soft threads.
- The long exposure burnt out to white. Darker now, so single streets stay readable.
- The header fade washed over the panel on smaller screens.
- The direction label slipped under the panel.
- The computed view of the nine blocks showed the measured count.
- The guided walk covered half of the nine blocks.
- On slow computers the turning wind took up to ten seconds. It now follows the clock.
- An earlier count called 118 points "fully blocked" although one of five lines was open. The strict count is 90, and the app uses it.

## Not checked

- The independent reviewer read and ran the science code, not the browser page. Findings and outcomes: [SCIENCE.md](SCIENCE.md#independent-review).
- Firefox, Safari, a real phone, a screen reader. Contrast was judged by eye only.
- Long use, or several hours of the live tunnel.
- The `$refine-ui` skill is not installed here, so the second design pass was done by hand.
- Without a graphics chip the page runs at about 1.5 frames per second. Usable only as a plan: add `#plan` to the address.
