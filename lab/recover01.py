"""Recover the frozen 01 scene from Rauschen.html by parsing the bundle as data. No JavaScript is executed."""
import json, re, sys
from pathlib import Path
def recover(path='Rauschen.html'):
    s = Path(path).read_text()
    i = s.index('buildings:[[')
    i = s.rindex('{', 0, i)
    depth, j, q = 0, i, None
    while True:
        c = s[j]
        if q:
            if c == '\\': j += 1
            elif c == q: q = None
        elif c in '"\'`': q = c
        elif c in '{[': depth += 1
        elif c in '}]':
            depth -= 1
            if not depth: break
        j += 1
    body, out, k = s[i:j + 1], [], 0
    for m in re.finditer(r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'', body):   # leave strings alone
        out += [fix(body[k:m.start()]), json.dumps(unq(m.group()))]; k = m.end()
    return json.loads(''.join(out) + fix(body[k:]))
def unq(t):
    body = re.sub(r'\\x([0-9a-fA-F]{2})', r'\\u00\1', t[1:-1]).replace("\\'", "'")
    return json.loads('"' + (body if t[0] == '"' else body.replace('"', '\\"')) + '"')
def fix(t):
    t = re.sub(r'([{,])\s*([A-Za-z_]\w*):', r'\1"\2":', t)
    return re.sub(r'(?<![\d.])\.(\d)', r'0.\1', t)
if __name__ == '__main__':
    d = recover(); Path(sys.argv[1]).write_text(json.dumps(d, separators=(',', ':'), ensure_ascii=False))
    print({k: len(v) if hasattr(v, '__len__') else v for k, v in d.items()})
