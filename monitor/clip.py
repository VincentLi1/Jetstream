"""Prepare the balanced two-panel trial and/or score RGB frames from FFmpeg."""
import json,sys,subprocess
from pathlib import Path
import numpy as np
from photos import KNN,NAMES,features,Image,time
import shutil

def read_model(path):
    model=KNN.__new__(KNN)
    with np.load(path,allow_pickle=False) as data:
        model.x=data['x'];model.y=data['y']
    model.norm=(model.x*model.x).sum(1)
    return model

def make(root,results,out,ffmpeg,weights):
    rows=json.loads(results.read_text())['rows']
    bank={k:[] for k in NAMES}
    train=[]
    for r in rows:
        if r['test']:bank[r['truth']].append(r)
        else:
            with Image.open(root/r['file']) as im:f=features(np.asarray(im.convert('RGB')))
            if f is not None:train.append((f,r['truth']))
    model=KNN(train);np.savez_compressed(weights,x=model.x,y=model.y)
    for rows in bank.values():rows.sort(key=lambda r:r['sha'],reverse=True)
    # All nine ordered pairs. First six test files per class by ascending hash.
    schedule=[(0,2),(1,0),(2,2),(0,1),(2,1),(1,2),(0,0),(2,0),(1,1)]
    manifest=[]
    proc=subprocess.Popen([ffmpeg,'-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','600x200','-r','8','-i','-','-c:v','libx264','-threads','2','-crf','12','-pix_fmt','yuv420p',str(out)],stdin=subprocess.PIPE)
    blank=np.full((200,600,3),[20,146,49],dtype=np.uint8)
    for i,(a,b) in enumerate(schedule):
        pair=[bank[NAMES[j]].pop() for j in [a,b]]
        manifest.append(dict(t=3*i+.75,files=[r['file'] for r in pair],truth=[r['truth'] for r in pair]))
        pics=[np.asarray(Image.open(root/r['file']).convert('RGB')) for r in pair]
        frame=np.concatenate((pics[0][:,::-1,:],pics[1]),axis=1)
        proc.stdin.write(blank.tobytes()*6);proc.stdin.write(frame.tobytes()*18)
    proc.stdin.close()
    if proc.wait():raise RuntimeError('Encoding failed')
    out.with_suffix('.truth.json').write_text(json.dumps(manifest,indent=2))

def score(clip,weights,ffmpeg):
    model=read_model(weights)
    proc=subprocess.Popen([ffmpeg,'-v','error','-threads','2','-i',str(clip),'-t','300','-vf','fps=8,scale=600:200','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=subprocess.PIPE)
    samples=[]
    while True:
        data=proc.stdout.read(600*200*3)
        if not data:break
        t=time.perf_counter()
        rgb=np.frombuffer(data,dtype=np.uint8).reshape(200,600,3)
        def predict(image):
            f=features(image)
            return 'absent' if f is None else model.predict(f)
        a=predict(rgb[:,:300][:,::-1,:]);b=predict(rgb[:,300:])
        samples.append(dict(t=len(samples)/8,a=a,b=b,ms=1000*(time.perf_counter()-t)))
    if proc.wait() or not samples:raise RuntimeError('Decode failed')
    return dict(hz=8,samples=samples)
if __name__=='__main__':
    import os
    ffmpeg=os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if not ffmpeg:raise SystemExit('Set FFMPEG to a local ffmpeg executable')
    weights=Path(__file__).with_name('green-screen.npz')
    if sys.argv[1]=='prepare':
        make(Path(sys.argv[2]),Path(sys.argv[3]),Path(sys.argv[4]),ffmpeg,weights)
    elif sys.argv[1]=='score':print(json.dumps(score(Path(sys.argv[2]),weights,ffmpeg)))
    else:raise SystemExit('Use prepare or score')
