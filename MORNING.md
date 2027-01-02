# Good morning

**Open [Rauschen-03.html](Rauschen-03.html) in Chrome.** One file, works offline. The app and the Sperrstrasse calculation are complete.

**Try three things**
1. Click **Turn the wind around**. The Krim-Linde goes from 25 clear sightlines to none.
2. Open **Wind tunnel**, then **Nine blocks**. Real measurements: of 90 points that cannot see the wind, 8 get more of it than the open approach.
3. Open **Leaf** and release 200.

**What we learned.** A blocked view is not shelter. Sightlines rank measured wind well along the streets (0.76) and badly when it hits the corners (0.35). There, computed air does far better (0.84). Your 2003 tunnel was real, but its measurements are not public, and they concentrated on 21 to 100 m height.

**What is measured:** roofs, trees, the station wind, the nine blocks, the 2001 tower profile. **Computed:** the dark air threads, two wind directions on the Rhine and twelve in Sperrstrasse. **Not validated for Basel.**

**First test against wind measured in Basel.** In Sperrstrasse the model misses the tower profile by 0.10 on average, where 1 is the wind above the roofs. **Biggest failure:** it is too calm everywhere, and at street level it has less than a third of the measured wind.

**Independent review:** twelve findings. Most were right and are corrected. Two limits remain: the buildings fill too much of the computed box, and the river bank is flat.

**Recommendation.** Repeat three directions in a wider box with finer cells. That shows why the street is too calm.

---

**What changed since 01:** surveyed roof shapes instead of flat boxes, a wider area with Sperrstrasse, 617 instead of 436 trees, computed air, three studies, a guided walk. The pressure slider is gone because nothing supported it. 01 itself is unchanged.

**Evidence:** [science and limits](docs/03/SCIENCE.md) · [checks and screenshots](docs/03/REVIEW.md) · [two letters, unsent](docs/03/ANFRAGEN.md) · [raw results](results)

**Draft PR:** [blackmath88/wind 4](https://github.com/blackmath88/wind/pull/4)

**Rebuild:** see [README](README.md#rauschen-03).
