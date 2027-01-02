# Rauschen 03 · What the numbers support

2 January 2027. Everything here can be rerun from this repository. Raw output is in [results/](../../results).

**Verdict.** The sightline idea of 01 describes obstacles correctly and wind only partly. Real wind tunnel measurements contradict it in part. Our flow solver finds the pattern of the wind around simple blocks, with errors too large for statements about a single tree. One comparison with wind measured in Basel exists now, and the model is too calm in the street. This is no validation. This is not a digital twin.

## Five findings

1. **Blocked is not the same as sheltered.** In the Japanese wind tunnel (AIJ case C, wind from the corner, nine equal blocks), 90 of 120 measuring points see no open line into the wind. Eight of those 90 blow faster than the open approach at the same height. With a taller middle block it is 29 of 90. The source table does not say to which side the wind turns. The measurements do: at 45° they are mirror images about one diagonal (mean difference 0.05) and not about the other (0.3). The approach speed is the mean along the wind, the points are total speed, which reads 3 to 5% higher. The eight points exceed 1.07, so the finding stands. [geometry-vs-tunnel.json](../../results/geometry-vs-tunnel.json)
2. **Sightlines rank places well only when the wind runs along the streets.** Rank correlation with measured speed is 0.76 at 0°, 0.67 at 22.5° and 0.35 at 45° for equal blocks. With a taller middle block it stays near 0.3. An angle that also counts distance does better for equal blocks: 0.87, 0.71 and 0.78. It fails at 0° with the taller block, at 0.19.
3. **The Krim-Linde result survives better data.** With surveyed roof shapes instead of flat ones it still has 25 of 25 clear lines at 221° and 0 of 25 at 41°. The first roof moves from 25 m and 22.7 m high to 23 m and 19.3 m. In the computed air its crown gets 0.65 of the inflow at 221° and 0.12 at 41°. That is model output, not observation.
4. **When everything is blocked, counting lines says nothing more.** At 41°, 57 of 59 crowns on the bank have no clear line, so the count is the same for all of them and cannot rank them. At 221° it agrees with the computed air at 0.56. [agreement.json](../../results/agreement.json)
5. **Flat roofs were the weakest input of 01, but hardly changed its answer.** Against the 2023 surface survey the flat roofs are off by 1.85 m on average, the surveyed roofs by 0.57 m. Yet only 1.4% of 15,696 tree and direction pairs switch sides. [roofs.json](../../results/roofs.json)

## How sensitive is the geometry?

617 trees, 36 directions, 22,212 pairs. "Flipped" means the result changes from mostly clear to mostly blocked, or back. These are ranges of model output, not confidence intervals. [geometry.json](../../results/geometry.json)

| Change | Flipped | Rank correlation with the standard setting |
|---|---|---|
| Look only 50 m instead of 100 m | 17.8% | 0.85 |
| Look 200 m, 3,824 pairs excluded because they leave the survey | 6.5% | 0.74 |
| One line instead of a fan | 3.9% | 0.82 |
| Top of the crown only | 3.4% | 0.99 |
| Fan twice as wide | 3.6% | 0.87 |
| Tree 20% taller or lower | 1.9%, 0.8% | 0.96, 0.97 |
| Steps of 4 m or 0.5 m | 0.4%, 0.1% | 0.99, 1.00 |

The 100 m reach is the choice that matters, and it is arbitrary. 192 of 617 trees go from fully clear to fully blocked when the wind reverses. Two stable trees: BS017848 and BS044002 in Brantgasse, blocked from everywhere. Two sensitive ones: BS018478 and BS016954 on Unterer Rheinweg.

## The flow solver against measurements

Our own lattice Boltzmann solver (D3Q19, [lbm.c](../../lab/lbm.c)). Speeds are divided by the wind at building height. A point is a hit within 25% or 0.05. The 25% follows VDI 3783-9, the 0.05 is our choice. The usual bar is 66% hits.

| Test | Correlation | Mean error | Hits | Hits without any building |
|---|---|---|---|---|
| Single block, AIJ A, 186 readings, 6 cells per width | 0.94 | 0.10 | 68% | 55% |
| Nine blocks, AIJ C, 0°, 120 points, 10 cells per width | 0.88 | 0.11 | **44%** | 20% |
| Nine blocks, 22.5° | 0.76 | 0.11 | **57%** | 33% |
| Nine blocks, 45° | 0.80 | 0.11 | **61%** | 39% |

At 45°, where sightlines rank the points at only 0.35, the solver ranks them at 0.84. This is where computing air earns its cost.

- **Passes:** a closed box with a moving lid, Re 100. The error shrinks with finer cells: 0.0064, 0.0033, 0.0025. The mean flow through five cross-sections stays within 0.4% in all Basel runs.
- **Fails:** the calm zone behind the single block is 3.0 widths long. Measured: 1.8. Hits for the nine blocks are below the bar in all three directions.
- **Rejected versions, kept in [results/rejected](../../results/rejected):** a no-slip ground made the air near the street too slow. A smooth inflow never closed the wake. Both were replaced after comparison with case A, so case A helped shape the model. Case C was not used that way.
- **Live tunnel in the app:** two-dimensional. Its wake behind a block is 9.25 block heights long with 8 cells per height and 4 with 14 cells. That is not converged. It is a toy and says so.

**Settings for Basel:** surveyed roofs in a disc of 170 m radius, 4 m cells, flat ground, no trees, no heat. Assumed, not measured: inflow exponent 0.22, ground roughness 0.1 m, fluctuations 0.15 of the 30 m wind, eddies of 20 m. A crown is only 1 to 3 cells wide. Sperrstrasse: 110 m radius, 2 m cells.

## Sperrstrasse against the tower

Twelve wind directions at 2 m cells, today's roofs, compared with the mean profile of 2001 and 2002. The rule was fixed before any result existed. One line of it was corrected afterwards, still before the first scoring, because it did not do what its description said. [tower.json](../../results/tower.json)

| Height | Measured, along the wind | Computed | Measured, total speed | Computed, total speed |
|---|---|---|---|---|
| 3.6 m | 0.12 | 0.01 | 0.36 | 0.11 |
| 11.3 m | 0.22 | 0.10 | 0.37 | 0.19 |
| 14.7 m | 0.34 | 0.26 | 0.43 | 0.33 |
| 17.9 m | 0.55 | 0.43 | 0.60 | 0.49 |
| 22.4 m | 0.79 | 0.71 | 0.81 | 0.74 |

1 is the value at 29.2 m. Total speed was added after the first scoring, so it is a second look.

- **Result:** average miss 0.10, against 0.45 for the same wind without buildings. That second number is an easy opponent.
- **Main failure:** too calm at every height. At street level the model has less than a third of the measured total speed. Likely reasons: blocky walls, 2 m cells, no gusts turning with the weather, different roofs.
- **Right for the right reason, perhaps:** in wind from 341° the street air flows backwards near the ground. The thesis reports the same for north-north-west wind.
- **Not comparable exactly:** the thesis weights directions by how often they occurred, we count each once. The roofs are 20 years younger.
- **At the coordinate printed in later papers,** 20 m further east, the miss would be 0.16 instead of 0.10.

**How steady is this?** The same direction computed on two machines differs by 0.02 on average. Wind from 221° made the solver diverge on both, so all twelve directions were repeated with slightly more damping. Five directions exist with both settings and differ by 0.03 to 0.08. More damping made the single-block test a little worse, 65% hits instead of 68%.

## Independent review

A model from another lab reviewed the published state, ran the code and returned twelve findings. Each was checked before anything changed.

| Finding | Outcome |
|---|---|
| Sensitivity table counted only jumps over half the scale, and so looked too steady | Confirmed, corrected above |
| The ranking value at 41° rested on two trees | Confirmed, removed |
| Crown values are relative to the wind at crown height, not at 30 m | Confirmed, text corrected |
| Wind-angle sign was assumed | Settled by symmetry, see finding 1 |
| Tower scoring rule did not match its description | Confirmed, corrected before scoring |
| Nine blocks scored with gusts included, single block without | Kept, because the sensors read total speed. Both versions are now in the results |
| One component of the single block misses the bar | Confirmed: along the wind 64%, centre plane 62% |
| Missing folder stops a fresh copy, alarm for divergence disabled by a compiler flag | Confirmed, corrected. The second one we found while checking |
| Buildings fill too much of the box | Confirmed, **not solved**: 13.5% at the Rhine, 15% in Sperrstrasse. Guidelines ask for about 3%. Speeds around the disc are probably too high |
| The river bank rises, the model is flat | Confirmed, **not solved**: 11.5 m within the disc |
| The wind speeds up by 11 to 31% in an empty box | **Not confirmed.** In our full-width box it changes by at most 7%. The reviewer used a much narrower one. The Krim-Linde changes from 0.65 to 0.66. [empty-rhein-4.json](../../results/empty-rhein-4.json) |
| Results shift slightly between machines | Confirmed, see above |

## Not finished

- **Finer cells for the Rhine bank** (2.5 m). We do not know how much 0.65 and 0.12 would change.
- **Nine blocks with a missing or taller middle block** were not computed.
- **Directional atlas.** The test on left-out directions exists in [agreement.mjs](../../lab/agreement.mjs) but has no data. One stored volume is 87 × 87 × 16 points × 4 bytes, 0.48 MB before compression.

`sh lab/night.sh` continues with these.

## Claims checked

| Claim in the dossier | Result | Evidence |
|---|---|---|
| Tower at E 2611890 / N 1268365 | Confirmed | [Station page, archived](https://web.archive.org/web/20050503152411id_/http://pages.unibas.ch/geo/mcr/Projects/BUBBLE/textpages/ob_urban_1.en.htm), Christen 2005, Table 3.1 |
| Longitude 7°35′48.8″ | Very likely a typing error | [A 2002 paper](https://ams.confex.com/ams/pdfpapers/38502.pdf) gives 47.8″, which fits the grid value. One arcsecond is 20.9 m, the whole discrepancy |
| Sensor levels 2.6 to 31 m | True, but these are humidity sensors | Wind was measured at 3.6, 11.3, 14.7, 17.9, 22.4 and 31.7 m, Christen 2005, p. 26 |
| Exact place in the street was open | Settled | 3 m from the north wall, by number 97, canyon 13 m wide |
| Mean roof height about 15 m | Confirmed | 14.6 m within 250 m |
| Hamburg model 1:300, more than 3,200 houses | Confirmed | [Project page, archived](https://web.archive.org/web/20041220181729id_/http://www.unibas.ch/geo/mcr/Projects/BUBBLE/textpages/md_windtunnel.en.htm). The [2004 abstract](https://ams.confex.com/ams/AFAPURBBIO/techprogram/paper_79903.htm) says more than 3,000 |
| Hamburg measured the wind in the street | Not supported | The abstract describes a focus on 21 to 100 m height |
| The tunnel model had trees | Unknown | Neither source mentions trees |
| 01 estimates wind pressure on trees | Rejected | It assumed 50% of the wind without evidence. Removed in 03 |

## Who has what

| Data | Access | Status |
|---|---|---|
| AIJ cases [A](https://zenodo.org/records/15050148) and [C](https://zenodo.org/records/15401792) | Open, CC BY 4.0 | Used, files in [data/aij](../../data/aij) |
| Tower mean profile | Printed in [Christen 2005](https://web.archive.org/web/2016id_/http://edoc.unibas.ch/228/1/DissB_7159.pdf), Fig. 4.8 | Six points read by eye, about ±0.02 |
| BUBBLE time series | Offline, [on request](https://www.urbanfluidmechanics.org/data-portal/urban-suburban-and-rural-flux-profile-and-tracer-measurements-in-basel/) | Letter drafted |
| Building and tree model, 1 km radius | [Described](https://web.archive.org/web/20041220181713id_/http://www.unibas.ch/geo/mcr/Projects/BUBBLE/textpages/dc_3d.en.htm), no download found | In the letter |
| Hamburg Kleinbasel measurements | No public copy found | Letter drafted |
| Hamburg CEDVAL, Michelstadt, MUST | [Listed](https://www.mi.uni-hamburg.de/en/arbeitsgruppen/windkanallabor/data-sets.html), password by email | Not requested |

Not opened: Rotach et al. 2005, Feddersen’s dissertation (ETH 15934), Ghia 1982 and VDI 3783-9 themselves. Their values come from papers or transcriptions that quote them.

## Solvers considered

OpenFOAM, uDALES, PALM and OpenLB are known to run without a graphics card (not tried here), and uDALES, PALM and OpenLB can include trees. They need long setup or large machines for this resolution. FluidX3D is fast but its licence excludes commercial use. We wrote a small solver because it could be checked line by line in one night. For a serious Basel study, uDALES is the better base: open, tested against a city wind tunnel, with trees.

## Next experiment

Make the box wider, so the buildings fill less than 5% of it, and repeat three directions in Sperrstrasse with 2 m and 1.5 m cells. That separates the two main suspects, blockage and cell size, for the missing wind at street level. About a day of computing on this machine.

## Data and licences

swisstopo (swissBUILDINGS3D 3.0, swissSURFACE3D Raster 2023, swissALTI3D 2025), © swisstopo. Tree register and cadastral survey, Kanton Basel-Stadt, CC BY 4.0. Station Basel-Binningen, MeteoSwiss. AIJ benchmark: Meng & Hibi 1998 (A), Nonomura et al. 2003 (C), CC BY 4.0. Three.js, MIT. Schibsted Grotesk, OFL.
