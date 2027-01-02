# Rauschen · Kleinbasel

**[RAUSCHEN 03 · Overnight mission](missions/03/MISSION.md)** · [Research](missions/03/RESEARCH.md) · [Work packages](missions/03/WORK.md) · [T3 operations](missions/03/RUN.md) · [Draft data requests](missions/03/REQUESTS.md)

## Rauschen 03

Open [Rauschen-03.html](Rauschen-03.html). Start with [MORNING.md](MORNING.md), then [science and limits](docs/03/SCIENCE.md) and [checks](docs/03/REVIEW.md).

```sh
npm ci && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
node build03.mjs     # Rauschen-03.html from src/ and data/, same bytes every time
sh lab/check.sh      # all quick checks, no network
sh lab/night.sh      # long solver runs, hours, can be resumed (needs gcc)
```

After new solver runs: `.venv/bin/python lab/tower.py; node lab/agreement.mjs; .venv/bin/python lab/export.py; node build03.mjs`. To rebuild `data/` from the public surveys: `sh lab/fetch.sh`, then `lab/extract_roofs.py` and `lab/scene.py`.

Data format: [data/city.json](data/city.json) carries coordinate system, origin, axes, units, survey dates and input hashes. Outside the survey a roof height is `null`, and in computed air -128 means "no data", never calm. `node --test test03.mjs` checks this.

## Rauschen 01 · Frozen prototype

Download [Rauschen.html](Rauschen.html) and open locally in a WebGL 2 browser. No server, keys, telemetry or runtime network requests.

Start at the Krim-Linde BS016287 on Unterer Rheinweg. Reverse the wind from 221° to 41°. All 25 clear sightlines towards the river become blocked. The central ray meets a building 25 m away, with an estimated roof level 22.6 m above the tree base. Drag the pressure slider to see how much the result depends on an unknown speed reduction. Recorded restores direction. Scrub the station chart to replay the day's observations.

## Survey and observations

The scene covers 900 × 900 m in LV95, with trees inside a 700 × 700 m core. The outer 100 m provides context for every ray. Coordinates are metres east and south of E 2611000, N 1269000. Heights share a vertical datum shifted by 240 m. Grid north approximates true north.

- [Basel Stadtgärtnerei 100052](https://data.bs.ch/explore/dataset/100052/) supplied 32,813 records for Basel and Riehen. Of 573 in the core, 436 passed the height and planting filters. Street, species and ID come from the register. Private trees can be absent.
- [Basel-Stadt WFS](https://wfs.geo.bs.ch/?SERVICE=WFS&REQUEST=GetCapabilities) supplied the cadastral footprints, river and roads. Clipped and simplified to 0.25 m tolerance. 1,448 building parts, each extruded to a single roof level. Source © Kanton Basel-Stadt, Stadtgärtnerei and Amtliche Vermessung, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- © swisstopo [swissSURFACE3D Raster](https://www.swisstopo.admin.ch/en/height-model-swisssurface3d-raster) 2023 and [swissALTI3D](https://www.swisstopo.admin.ch/en/height-model-swissalti3d) 2025. Tile 2611-1268, 0.5 m samples. Ground display resampled to 5 m. A roof uses the 65th percentile of surface heights inside its footprint. A tree uses the 90th percentile of surface minus ground in an 11 × 11 pixel window excluding buildings. Omit sparse samples, heights outside 3–45 m and known post-2023 planting. Nearby crowns, vegetation over roofs, survey dates and construction can bias estimates. Crown widths are illustrative.
- [MeteoSwiss automatic stations](https://opendatadocs.meteoswiss.ch/a-data-groundbased/a1-automatic-weather-stations) BAS, [rolling source](https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn/bas/ogd-smn_bas_t_now.csv). station.csv preserves 131 ten-minute records from 1 January 2027 00:00–21:40 UTC. Mean direction, scalar mean speed and maximum one-second gust. UI adds one hour for CET. The 103.7 km/h peak at 14:00 CET is paired with the interval mean direction, which need not be the direction of the gust.

## Interpretation

At five horizontal angles and five heights, sample upwind roofs every metre to 100 m. The open fraction is a geometric descriptor. It cannot estimate shelter efficiency on its own. The side profile uses the central ray with vertical exaggeration and a common baseline. The pressure scenario averages dynamic pressure over samples assuming station mean speed on exposed samples, and a user-selected fraction on obstructed samples. The default 50% is arbitrary. No estimates of tree force, failure, hazardous areas or safe routes.

## Rebuild

Use Python 3.12 and Node 22 or newer on Linux or macOS.

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
npm ci
node test.mjs
python build.py
```

The first build downloads public data into cache/. Preserve that folder for repeat builds. The canton updates its exports, so a fresh build may differ. The checked-in HTML preserves the original scene. Three.js is bundled under MIT.

## What would improve accuracy?

1. Replace uniform roof levels with [MapBS 3D](https://www.bs.ch/bvd/grundbuch-und-vermessungsamt/geo/hilfe/mapbs-3d) geometry. Compare estimates for roof edges and canopy tops against classified point clouds and field checks.
2. Explore [Uni Basel MCR](https://mcr.unibas.ch/dolueg2/index.php?project=basel&var=3) street and roof measurements. Verify access rights, timestamps, instrument heights and exposure before use. The [Rosental Mitte feed](https://data.bs.ch/explore/dataset/100294/) stopped at 19 October 2026 in the retrieved snapshot. The canton KL_Windstroemungsfeld WFS sample supplied 36 speed-only points in a 1.7 km square, unsuitable for storm replay.
3. Compare paired exposed and sheltered anemometers during ordinary winds, with permission. Fit directional mean speed ratios on one period and test on held-out days against uniform wind and the geometric baseline. Report error by wind sector. Check whether a small CFD domain improves those results before scaling. Flow separation, accelerated corners, turbulent wakes, terrain and foliage all matter. See [ASHRAE airflow around buildings](https://handbook.ashrae.org/handbooks/F25/IP/f25_ch24/f25_ch24_ip.aspx).
