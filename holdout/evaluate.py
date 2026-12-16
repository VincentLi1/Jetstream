"""Unmodified third-party simulator. Only its rendered RGBA travels to the decision process."""
import os,json,base64,subprocess,time,statistics,random
from pathlib import Path
os.environ['SDL_VIDEODRIVER']='dummy'
os.environ['PYGAME_HIDE_SUPPORT_PROMPT']='1'
import gymnasium as gym
import numpy as np
from gymnasium.envs.toy_text.frozen_lake import generate_random_map
here=Path(__file__).parent
subprocess.run(['shasum','-a','256','-c','results/frozen.sha256'],cwd=here.parent,check=True,stdout=subprocess.DEVNULL)
lake=json.loads((here/'lake.json').read_text())
prior=json.loads((here.parent/'results/live-15.json').read_text())['runs'][2]['scene']
agent=subprocess.Popen(['node','--max-old-space-size=64',str(here/'pixel-agent.js')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
def query(obj):
    agent.stdin.write(json.dumps(obj)+'\n')
    agent.stdin.flush()
    return json.loads(agent.stdout.readline())
def send(arr):
    h,w,_=arr.shape
    rgba=np.empty((h,w,4),dtype=np.uint8)
    rgba[:,:,:3]=arr
    rgba[:,:,3]=255
    return query(dict(width=w,height=h,rgba=base64.b64encode(rgba).decode()))
def trial(seed,n,slip,mode):
    desc=generate_random_map(size=n,p=0.8,seed=seed)
    env=gym.make('FrozenLake-v1',desc=desc,render_mode='rgb_array',is_slippery=slip)
    rng=random.Random(seed)
    env.reset(seed=seed)
    if mode=='uncalibrated':
        scene=prior
    else:scene=dict(lake,cols=n,rows=n)
    assert query(dict(scene=scene,instruction='seek '+scene['defaultTarget']))['ready']
    actions=[];lat=[];compute=[];end='limit';win=False
    for _ in range(100):
        if mode=='random':action=rng.randrange(4)
        else:
            t=time.perf_counter()
            reply=send(env.render())
            lat.append(1000*(time.perf_counter()-t))
            if reply.get('key') not in ['ArrowLeft','ArrowDown','ArrowRight','ArrowUp']:
                end=reply.get('error','no directional action');break
            compute.append(reply['compute'])
            action=['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].index(reply['key'])
        actions.append(action)
        _,reward,done,truncated,_=env.step(action)
        if done or truncated:
            win=reward>0;end='won' if win else ('fell' if done else 'limit');break
    env.close()
    return dict(seed=seed,size=n,slippery=slip,mode=mode,success=bool(win),end=end,
                steps=len(actions),actions=actions,ms=lat,compute=compute)
try:
    rows=[]
    for n in [4,8]:
        for slip in [False,True]:
            for mode in ['uncalibrated','calibrated','random']:
                for seed in range(101,121):rows.append(trial(seed,n,slip,mode))
    print(json.dumps(dict(gymnasium=gym.__version__,rows=rows)))
finally:
    agent.stdin.close();agent.wait(timeout=5)
