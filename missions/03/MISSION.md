# RAUSCHEN 03 · Rebuilding the Basel wind tunnel

Overnight implementation brief · 1 January 2027 · blackmath88/wind · mission ID wind-rauschen-03

[Research and sources](RESEARCH.md) · [Work packages](WORK.md) · [Operating guide](RUN.md) · [Data request drafts](REQUESTS.md)

## The morning experience

Open one portable HTML file. Find the Krim-Linde BS016287 on Unterer Rheinweg. The wind comes across the Rhine. Turn the compass halfway around and see which building interrupts the view from the crown. Cut through the street to see the roofline. Increase the sampling height. Watch the obstruction change. Ask what the geometry leaves out. Jump to Sperrstrasse and explore how researchers once measured that gap between geometry and actual air movement.

The central question is whether a tree next to a building is sheltered when the wind changes. Make it possible to discover a plausible geometric answer and then challenge it. An entertaining and surprising negative result counts. Keep the experience playful even if no new observations arrive.

**Deliver a working app, a repeatable headless experiment and a short scientific judgement.** Execute the work in this repository. A plan, a mock-up or a collection of unintegrated provider responses is insufficient.

## Starting point

This packet sits on [study/basel at a68a760](https://github.com/blackmath88/wind/tree/a68a760236fdc347ba272e12242864133076aa01), [draft PR 1](https://github.com/blackmath88/wind/pull/1). At preparation time main contains only a short README. Read the source and tests here. Keep the baseline HTML unchanged. Work in a fresh worktree from the reviewed packet commit on a new branch. Respect later owner changes. See RUN.md for handoff.

- Python build.py fetches public surveys and creates scene.json. It then bundles app.js, shelter.mjs and template.html into Rauschen.html via esbuild and Three.js. Use the root README for versions. Run node test.mjs first. Avoid overwriting the baseline with a new survey. Build in temporary space.
- The checked-in HTML is the frozen 01 experience. The raw geo cache and scene.json are untracked. Plan for offline recovery. If downloads fail, recover the baked scene by parsing the bundle as data, or use a small clearly marked fixture for tests and retain a working baseline viewer. No eval of arbitrary files. Document extraction, provenance and differences. Ship a repeatable 03 build with pinned inputs or a redistributable derived fixture.
- Preserve original IDs, coordinate conventions, credits, time series and the 221°/41° reversal as a regression on the frozen scene. Never tune a new model to preserve a dramatic reversal.

## Three coordinated tracks

**03A · Wind laboratory.** Separate geometry, observations, cases, solvers and evaluation from rendering. Measure how fragile geometric results are. Run a small independent airflow case and compare against a simple baseline when compatible observations permit. A failed scientific test is useful. Never report validation from synthetic fixtures. See WORK.md for fallbacks.

**03B · Living Basel.** Improve the real, navigable city and legibility of individual crowns, roofs, terrain, river and street sections. Preserve the river location. Add a second view with sufficient coverage around the historic tower. Surface gaps and survey dates. The scientific result must survive turning all animation off.

**03C · Rauschen.** Deliver three switchable, working visual studies using the same data. Make the difference between measurement, geometric calculation and illustration visible within each study. Include one memorable interaction per study and a short guided sequence. The public experience should open directly on the city.

## Common contract

Agree a versioned, machine-readable interchange format before splitting files. Include one small example and schema tests. One owner integrates. Use the existing stack unless evidence makes a change worthwhile.

- Scene carries CRS, origin, axis order, metres, vertical datum and offset, domain, coverage mask, epoch and attribution for each source, building and tree IDs, geometry and estimate flags.
- Observation carries source and station, UTC interval, averaging convention, instrument height if verified, units, missingness and quality. Keep mean wind, mean direction and gust distinct. BAS is a regional reference.
- Experiment carries algorithm and version, wind-from bearing, sampling geometry, boundary conditions, input hashes, deterministic seed, configuration, applicable domain, results and reasons for exclusions.
- Use separate result types for geometric visibility, modelled mean velocity, observed quantities and illustrative motion. Geometry alone cannot populate velocity. Carry provenance and limitations into the renderer and any export. Expose a sampled field only where a field actually exists. Never silently fill absent or out-of-domain cells with calm wind.
- The browser reads the headless output, with a tested parity check on the same scene. Interactive resampling may run locally. Keep solver dependencies outside the browser. No build-time dependency on a live LLM or cloud account.

## Scientific and design rules

1. Remove the 01 pressure estimator and arbitrary attenuation slider from 03. No local Pa, gust, tree loading, failure probability, safety, route or warning claims. Never infer a historical storm experienced by a specific tree from its age.
2. Use plain labels like “18 of 25 sightlines clear”. Distinguish “unknown” from “sheltered”. Parameter sensitivity is a range of model outputs. Statistical confidence requires empirical calibration. A mean-speed result never validates gusts.
3. Keep observations on a named station with timestamp. After manual direction change, display scenario state and a one-click reset. Explain in context that wind can go around walls. Use a legend and an inspectable section rather than burying essential limitations in a footer.
4. Make the camera serve the question. Use calm, precise typography, neutral airy controls and a restrained palette. Avoid oversized navigation, coloured left rails, card walls and decorative weather dashboards. Use $refine-ui if installed for a second pass. Test desktop and touch, keyboard, reduced motion, contrast, loading, zoom and recovery. Offer a usable 2D profile/table if WebGL is unavailable.
5. No waiting for a researcher, new credentials, a GPU, a paid solver or a private dataset. Keep working on independent tracks. No copying third-party demo assets. Check licences before shipping. No outreach or deployment.

## Definition of done

- One directly openable offline Rauschen-03.html in the review branch, with a documented build, 01 intact, a working guided replay, a separate hypothetical direction control, inspectable building and crown geometry, two Basel locations or an explicit missing-coverage view, and three visual studies.
- Repeatable headless command covering fixtures, real-scene sensitivity and benchmark status. Provide configs, machine-readable outputs, run log summaries, data provenance, test results and timings. Record any unrun solver or unavailable evidence precisely.
- docs/03/SCIENCE.md with claim ledger, sources actually read, rejected assumptions, negative cases, data access matrix and the next experiment. Include two reviewed German request drafts without sending.
- docs/03/REVIEW.md with before/after screenshots, tested resolutions, performance, independent reviewer findings and fixes. Record what could not be tested.
- MORNING.md at repository root, first screen readable in one minute. Link HTML, draft PR, quick start, three things to try, what is measured, what changed, biggest failure, evidence, remaining blockers and one recommendation. Provide a private operator summary separately as described in RUN.md.
- Push a reviewable branch and draft PR when authorised by the launch prompt. No merge. Mark partial if any required result is absent. Never call the current scene a validated digital twin.
