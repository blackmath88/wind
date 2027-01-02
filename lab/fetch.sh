#!/bin/sh
# Download the public surveys behind 03 into cache/ (about 500 MB). Only needed to rebuild data/ from scratch:
# the app, the tests and the solver run from the derived files in data/, which are in the repository.
# The canton updates its layers, so a fresh download can differ. Hashes of the files used: data/city.json, "inputs".
set -e; cd "$(dirname "$0")/.."; mkdir -p cache; cd cache
B=https://data.geo.admin.ch/ch.swisstopo; get() { [ -s "$1" ] || curl -sSf -m 600 -o "$1" "$2"; }
for t in 2611-1268 2612-1268; do
  n=swisssurface3d-raster; get surf_$t.tif $B.$n/${n}_2023_$t/${n}_2023_${t}_0.5_2056_5728.tif
  n=swissalti3d; get alti_$t.tif $B.$n/${n}_2025_$t/${n}_2025_${t}_0.5_2056_5728.tif
done
n=swissbuildings3d_3_0; for q in 34 43; do get b3d_$q.zip $B.$n/${n}_2024_1047-$q/${n}_2024_1047-${q}_2056_5728.citygml.zip; done
for l in Gebaeude_Gebaeude Gewaesser_fliessendes befestigt_StrasseWeg; do
  get $l "https://wfs.geo.bs.ch/?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:BS_Bodenbedeckungen_$l&BBOX=2610600,1267350,2612600,1269050,EPSG:2056&SRSNAME=EPSG:2056&OUTPUTFORMAT=geojson"
done
get trees https://data.bs.ch/api/explore/v2.1/catalog/datasets/100052/exports/csv
