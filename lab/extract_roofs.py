"""Stream swissBUILDINGS3D 3.0 CityGML from stdin, keep roof polygons in the study box.
usage: unzip -p cache/b3d_43.zip | python lab/extract_roofs.py out.json
Local frame: x = E - 2611000, z = 1269000 - N, metres. Heights minus 240 m (LN02)."""
import json, re, sys
X1, Z0, Z1 = 1250, 100, 1000
out, cur, surf, attr = [], None, None, None
def ring(line):
    v = line[line.index(b'>') + 1:line.rindex(b'<')].split()
    return [(float(v[i]) - 2611000, 1269000 - float(v[i + 1]), float(v[i + 2]) - 240) for i in range(0, len(v) - 2, 3)]
for line in sys.stdin.buffer:
    if b'<bldg:Building ' in line:
        cur = dict(id=line.split(b'"')[1].decode(), kind='', roof=[], ground=None, year=None)
    elif b'</bldg:Building>' in line:
        if cur and cur['roof']: out.append(cur)
        cur = None
    elif cur is None: continue
    elif b'Surface gml:id' in line and b'<bldg:' in line:
        surf = line.split(b':')[1].split(b'Surface')[0]
    elif b'name="' in line: attr = line.split(b'name="')[1].split(b'"')[0]
    elif b'<gen:value>' in line:
        v = re.sub(rb'<[^>]+>', b'', line).strip().decode('utf8', 'replace')
        if attr == b'OBJEKTART' and not cur['kind']: cur['kind'] = v
        if attr == b'HERKUNFT_JAHR' and not cur['year']: cur['year'] = v
    elif b'<gml:posList>' in line:
        if surf == b'Roof':
            p = ring(line)
            if min(q[0] for q in p) < X1 and max(q[0] for q in p) > 0 and min(q[1] for q in p) < Z1 and max(q[1] for q in p) > Z0:
                cur['roof'].append([[round(c, 2) for c in q] for q in p[:-1]])
        elif surf == b'Ground' and cur['roof']:
            g = min(q[2] for q in ring(line)); cur['ground'] = g if cur['ground'] is None else min(g, cur['ground'])
json.dump(out, open(sys.argv[1], 'w'))
from collections import Counter
print(sys.argv[1], len(out), 'objects', sum(len(b['roof']) for b in out), 'polygons', Counter(b['kind'] for b in out).most_common(8), Counter(b['year'] for b in out).most_common(6))
