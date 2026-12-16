"""Local RPS-CV photo benchmark. Outputs data, never bundles the source photos."""
from pathlib import Path
import hashlib,json,sys,time,statistics,subprocess
import numpy as np
from PIL import Image

NAMES=['rock','paper','scissors']
def features(rgb):
    # Green screen fixture. Sample only the interior to exclude edge artifacts.
    a=rgb.astype(np.int16)
    mask=(a[:,:,0]>a[:,:,1]*0.94)&(a[:,:,0]>44)
    mask[:,:20]=False
    if mask.sum()<1400:return None
    y,x=np.where(mask)
    x0,x1=np.percentile(x,[0.4,99.6]).astype(int)
    y0,y1=np.percentile(y,[0.4,99.6]).astype(int)
    shape=Image.fromarray(mask[y0:y1+1,x0:x1+1].astype(np.uint8)*255)
    f=np.asarray(shape.resize((30,20),Image.Resampling.BOX),dtype=np.float32).ravel()/255
    return np.append(f,3*(x1-x0)/max(1,y1-y0)).astype(np.float32)

def pose(points):
    if not points:return None
    p=np.asarray(points,dtype=np.float32).reshape(-1,3)[:,:2]*[1.5,1]
    v=p[:,None]-p[None,:]
    d=np.linalg.norm(v,axis=-1)
    return (d/np.maximum(1e-5,d[0,9]))[np.triu_indices(21,1)].astype(np.float32)

class KNN:
    def __init__(self,items):
        self.x=np.stack([v for v,_ in items])
        self.y=np.array([NAMES.index(k) for _,k in items])
        self.norm=(self.x*self.x).sum(1)
    def predict(self,x):
        if x is None:return 'unclear'
        dist=self.norm-2*(self.x@x)
        top=np.argpartition(dist,4)[:5]
        return NAMES[int(np.bincount(self.y[top],minlength=3).argmax())]
def summary(rows,column):
    matrix={k:{p:0 for p in NAMES+['unclear','absent','error']} for k in NAMES}
    for r in rows:matrix[r['truth']][r[column]]+=1
    return dict(n=len(rows),correct=sum(matrix[k][k] for k in NAMES),confusion=matrix)
def index(root,vision):
    raw=[json.loads(line) for line in Path(vision).read_text().splitlines()]
    assert len(raw)==len({r['file'] for r in raw})==2188
    rows=[];seen=set()
    for r in raw:
        file=root/r['file']
        digest=hashlib.sha256(file.read_bytes()).hexdigest()
        rows.append(dict(file=r['file'],sha=digest,truth=r['file'].split('/')[0],original=r['label'],visionMs=r['ms'],
                         test=int(digest[:8],16)%5==0,landmarks=pose(r['points'])))
        seen.add(digest)
    print('Distinct files by digest',len(seen))
    return rows
def main(root,vision,output):
    rows=index(root,vision)
    train=[r for r in rows if not r['test']]
    test=[r for r in rows if r['test']]
    assert not {r['sha'] for r in train}&{r['sha'] for r in test}
    def decode(r):
        with Image.open(root/r['file']) as im:return np.asarray(im.convert('RGB'))
    items=[]
    for r in train:
        f=features(decode(r))
        if f is not None:items.append((f,r['truth']))
    color=KNN(items)
    hand=KNN([(r['landmarks'],r['truth']) for r in train if r['landmarks'] is not None])
    np.column_stack((hand.y,hand.x)).astype('<f4').tofile(Path(__file__).with_name('pose.bin'))
    for r in test:
        img=decode(r);start=time.perf_counter()
        r['shape']=color.predict(features(img));r['shapeMs']=1000*(time.perf_counter()-start)
        start=time.perf_counter()
        r['pose']=hand.predict(r['landmarks']);r['poseMs']=1000*(time.perf_counter()-start)
    for r in rows:del r['landmarks']
    scores=dict(allPhotos=summary(rows,'original'),holdout={k:summary(test,k) for k in ['original','pose','shape']},
                nTrain=len(train),medianMs={k:statistics.median(r[k] for r in test) for k in ['visionMs','shapeMs','poseMs']})
    print(json.dumps(scores))
    Path(output).write_text(json.dumps(dict(summary=scores,rows=rows)))
if __name__=='__main__':main(Path(sys.argv[1]),sys.argv[2],sys.argv[3])
