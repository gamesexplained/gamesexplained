"""Which sets of delivered scrolls let the hero reach room 122 (the ending).

Runs solve.py's model (its exit tables and rules, everything above the
planning code) over every order of delivering scrolls, and prints the
smallest sets that reach room 122. Run from this folder: python3 subsets.py
"""
import itertools,os,sys
src=open('solve.py').read(); cut=src.index('import os\npos0')
g={'__file__':os.path.abspath('solve.py')}; exec(src[:cut],g)
bfs,seg,scroll,inside=g['bfs'],g['seg'],g['scroll'],g['inside']
start=(94,seg(94,50,set()))
# states: (pos, delivered set); deliver scroll n: reach its room+col, then chamber 0x44+n
from collections import deque
best={}
q=deque([(start,frozenset())]); seen={(start,frozenset())}
reach122=[]
while q:
  pos,dl=q.popleft()
  u,p=bfs(pos,set(dl),lambda v:v[0]==122)
  if u is not None: reach122.append(sorted(dl))
  for n in range(8):
    if n+1 in dl: continue
    u,p1=bfs(pos,set(dl),lambda u,n=n:u[0]==scroll[n][0] and inside(u[0],u[1],scroll[n][1],set(dl)))
    if u is None: continue
    w,p2=bfs(u,set(dl),lambda v,n=n:v[0]==0x44+n)
    if w is None: continue
    k=(w,dl|{n+1})
    if k not in seen: seen.add(k); q.append(k)
m=min(len(x) for x in reach122)
print('smallest sets reaching room 122:',[x for x in reach122 if len(x)==m][:10], 'count of minimal', len([x for x in reach122 if len(x)==m]))
print('all minimal-length sets distinct:', sorted({tuple(x) for x in reach122 if len(x)==m}))
need = set.intersection(*(set(x) for x in reach122))
print('scrolls in every set that reaches room 122:', sorted(need))
