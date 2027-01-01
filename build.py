"""Build a portable Kleinbasel study from public survey data."""
import csv, json, subprocess, urllib.request
from pathlib import Path
import numpy as np
import rasterio
from rasterio.features import rasterize
from shapely.geometry import box, shape
from shapely.affinity import affine_transform
from pyproj import Transformer

def source(name,url):
    path=Path('cache')/name
    path.parent.mkdir(exist_ok=True)
    if not path.exists():
        print('Fetching',name,flush=True)
        with urllib.request.urlopen(url,timeout=90) as response:
            path.write_bytes(response.read())
    return path

def grid(name,year):
    item=f'{name}_{year}_2611-1268'
    url=f'https://data.geo.admin.ch/ch.swisstopo.{name}/{item}/{item}_0.5_2056_5728.tif'
    with rasterio.open(source(name,url)) as r:
        assert r.width==r.height==2000 and r.bounds.left==2611000 and r.bounds.top==1269000
        return r.read(1)

surface=grid('swisssurface3d-raster',2023)
ground=grid('swissalti3d',2025)
def polygons(layer):
    url='https://wfs.geo.bs.ch/?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:BS_Bodenbedeckungen_'+layer+'&BBOX=2610600,1267350,2612300,1269050,EPSG:2056&SRSNAME=EPSG:2056&OUTPUTFORMAT=geojson'
    data=json.loads(source(layer,url).read_bytes())
    assert len(data['features'])==int(data['numberMatched'])
    for feature in data['features']:
        local=affine_transform(shape(feature['geometry']),[1,0,0,-1,-2611000,1269000])
        clipped=local.intersection(box(0,100,900,1000))
        for part in getattr(clipped,'geoms',[clipped]):
            if part.geom_type=='Polygon' and part.area>2:
                yield part.simplify(.25)

def rings(p):
    return [[[round(x,1),round(y,1)] for x,y in ring.coords[:-1]] for ring in [p.exterior,*p.interiors]]

buildings=[]
mask=np.zeros(surface.shape,bool)
for poly in polygons('Gebaeude_Gebaeude'):
    x,y,u,v=poly.bounds
    left,top=int(2*x),int(2*y)
    sl=np.s_[top:int(v*2)+1,left:int(u*2)+1]
    inside=rasterize([(poly,1)],out_shape=mask[sl].shape,
                     transform=rasterio.Affine(.5,0,left/2,0,.5,top/2)).astype(bool)
    if not inside.any():continue
    mask[sl]|=inside
    roof=np.percentile(surface[sl][inside],65)
    base=ground[sl][inside].min()
    if roof-base>=2:
        buildings.append([round(float(roof)-240,1),round(float(base)-240,1),rings(poly)])

def rows(path):
    with open(path,encoding='utf-8-sig') as f:
        yield from csv.DictReader(f,delimiter=';')
project=Transformer.from_crs(4326,2056)
trees=[]
missing=0
for row in rows(source('trees','https://data.bs.ch/api/explore/v2.1/catalog/datasets/100052/exports/csv')):
    if not row['geo_point_2d']:continue
    east,north=project.transform(*map(float,row['geo_point_2d'].split(',')))
    x,z=east-2611000,1269000-north
    if not (100<=x<800 and 200<=z<900):continue
    i,j=int(z*2),int(x*2)
    sl=np.s_[i-5:i+6,j-5:j+6]
    h=(surface[sl]-ground[sl])[~mask[sl]]
    height=float(np.percentile(h,90)) if len(h)>20 else 0
    if not 3<=height<=45 or (row['timeposition'] or '')[:4]>'2023':
        missing+=1
        continue
    trees.append([round(x,1),round(z,1),round(float(ground[i,j])-240,1),round(height,1),
                  row['baumart_deutsch'],row['ba_strasse'],row['ba_baumnr']])
wind=[[r['reference_timestamp'][11:],int(r['dkl010z0']),float(r['fu3010z0']),float(r['fu3010z1'])] for r in rows('station.csv')]
# Terrain starts at z=100 m.
terrain=(ground[200::10,:1801:10]-240).round(1)
data=dict(buildings=buildings,trees=trees,missing=missing,wind=wind,
          terrain=np.rint(terrain*10).astype(int).tolist(),
          water=[rings(p) for p in polygons('Gewaesser_fliessendes')],
          roads=[rings(p) for p in polygons('befestigt_StrasseWeg')])
print(len(buildings),'buildings',len(trees),'trees',missing,'omitted')
Path('scene.json').write_text(json.dumps(data,separators=(',',':')))
subprocess.run(['node_modules/.bin/esbuild','app.js','--bundle','--minify','--outfile=bundle.js'],check=True)
js=Path('bundle.js').read_text().replace('</script','<\\/script')
Path('Rauschen.html').write_text(Path('template.html').read_text().replace('/*APP*/',js))
