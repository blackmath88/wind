# Good morning

**Open [Rauschen-03.html](Rauschen-03.html) in Chrome.** One file, works offline. Status: **partial**. The app is complete, the overnight computing is not.

**Try three things**
1. Click **Turn the wind around**. The Krim-Linde goes from 25 clear sightlines to none.
2. Open **Wind tunnel**, then **Nine blocks**. Real measurements: of 90 points that cannot see the wind, 8 get more of it than the open approach.
3. Open **Leaf** and release 200.

**What we learned.** A blocked view is not shelter. Sightlines rank measured wind well along the streets (0.76) and badly when it hits the corners (0.35). Your 2003 tunnel was real, but its measurements are not public, and they concentrated on 21 to 100 m height.

**What is measured:** roofs, trees, the station wind, the nine blocks, the 2001 tower profile. **Computed:** the dark air threads on the Rhine bank, for two wind directions. **Not validated for Basel.**

**Biggest failure.** The computer stopped abruptly at 00:12, while the solver and a browser test ran together. The cause is unknown, a crash under that load is possible. The air in Sperrstrasse was never computed, so the comparison with the tower is missing. Our solver also meets the usual accuracy bar for one block but not for nine.

**Blocked.** No Perplexity work ran. Dispatch could not keep to the 250 credits per turn.

**Recommendation.** Let `sh lab/night.sh` finish, with nothing else heavy running. It gives the first test against wind measured in Basel.

---

**What changed since 01:** surveyed roof shapes instead of flat boxes, a wider area with Sperrstrasse, 617 instead of 436 trees, computed air, three studies, a guided walk. The pressure slider is gone because nothing supported it. 01 itself is unchanged.

**Evidence:** [science and limits](docs/03/SCIENCE.md) · [checks and screenshots](docs/03/REVIEW.md) · [two letters, unsent](docs/03/ANFRAGEN.md) · [raw results](results)

**Draft PR:** [blackmath88/wind 4](https://github.com/blackmath88/wind/pull/4)

**Rebuild:** see [README](README.md#rauschen-03).
