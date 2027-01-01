import sys; sys.path.insert(0,'lab')
import numpy as np; from flow import run
s=np.zeros((200,200,60),np.uint8); s[:,:,0]=1; s[80:90,80:120,:10]=1
for t in (4,6):
    m,l=run(s,np.full(60,.08),60,40,threads=t); print(t,'threads',l[-1]['mlups'],'MLUPS')
