"""python lab/test_score.py : the scorer on cases with known answers."""
import sys, math
import numpy as np
sys.path.insert(0, 'lab'); from bench_aij import score, interp, pair
s = score([.1, .5, 1.], [.1, .5, 1.]); assert s['n'] == 3 and s['bias'] == s['mae'] == s['rmse'] == 0 and s['hitRate'] == s['fac2'] == s['r'] == 1          # exact match
s = score([.5, np.nan, 1.], [.5, .7, np.nan]); assert s['n'] == 1 and s['excluded'] == 2 and s['r'] is None                                                  # missing values are counted, never zero
s = score([.04, 1.], [0., 1.]); assert s['hitRate'] == 1 and s['fac2'] == 1                                                                                  # near-zero reference: absolute tolerance, no division
s = score([.5], [0.]); assert s['hitRate'] == 0 and s['fac2'] is None
s = score([2.1, 1.], [1., 1.]); assert s['fac2'] == .5 and math.isclose(s['bias'], .55)
m = np.zeros((4, 4, 4, 4)); m[0] = np.arange(4)[:, None, None]; assert np.isclose(interp(m, 1.5, 1, 1)[0], 1.5); m[:, 2] = np.nan; assert np.isnan(interp(m, 2, 1, 1)[0])   # inside a wall is missing
a = [dict(x=0, y=0, z=.02, unit='m/s', v=1.)]
assert pair(a, [dict(x=0, y=0, z=.02, unit='m/s', v=2.)]) == ([1.], [2.])
for bad, why in ((dict(x=.1, y=0, z=.02, unit='m/s', v=2.), 'position'), (dict(x=0, y=0, z=.02, unit='km/h', v=2.), 'unit')):
    try: pair(a, [bad]); raise SystemExit('accepted wrong ' + why)
    except ValueError as e: assert why in str(e), e
print('scorer: ok')
