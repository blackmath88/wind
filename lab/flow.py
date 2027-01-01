"""Helpers around lab/lbm: write a case, run it, read the mean field back."""
import json, subprocess, os, tempfile
from pathlib import Path
import numpy as np
LBM = Path(__file__).with_name('lbm')
def run(solid, inlet, steps, spin, every=10, tau=.5005, cs=.12, mode=0, ulid=0, threads=4, report=None, z0=0, rms=None, eddy=10):
    """z0: ground roughness length in cells. 0 keeps a no-slip ground."""
    nx, ny, nz = solid.shape
    with tempfile.TemporaryDirectory() as d:
        d = Path(d); (d / 'c').write_text(f'{nx} {ny} {nz} {steps} {spin} {every} {tau} {cs} {mode} {ulid} {report or max(1, steps // 20)} {(.4 / np.log(.5 / z0)) ** 2 if z0 else 0} {eddy}\n')
        solid.astype(np.uint8).tofile(d / 's'); np.concatenate([inlet, np.zeros(nz) if rms is None else rms]).astype(np.float32).tofile(d / 'i')
        r = subprocess.run([LBM, d / 'c', d / 's', d / 'i', d / 'o'], env={**os.environ, 'OMP_NUM_THREADS': str(threads), 'OMP_PROC_BIND': 'true' if threads > 4 else 'false'}, capture_output=True, text=True)
        log = [json.loads(l) for l in r.stdout.splitlines()]
        if r.returncode: raise RuntimeError(f'solver exit {r.returncode}: {r.stderr} {log[-1:]}')
        return np.fromfile(d / 'o', np.float32).reshape(4, nx, ny, nz), log
