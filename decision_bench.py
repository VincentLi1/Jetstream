"""Paired binary questions. The model receives only id, state, question."""
import sys,json,random,math,statistics as st
from pathlib import Path
def cases():
    rows=[]
    def add(group,state,question,truth):
        rows.append(dict(group=group,state=state,question=question,truth=truth))
    for rgb,name in [((240,111,90),'red'),((112,239,98),'green'),((15,31,231),'blue'),((179,32,46),'red'),((36,190,82),'green'),((33,79,247),'blue')]:
        for target in [name,{'red':'green','green':'blue','blue':'red'}[name]]:
            q=f'Click only if the object is {target}. Should you click?'
            add('named',f'The object is {name}.',q,target==name)
            add('rgb','Object RGB: Red={}, Green={}, Blue={}.'.format(*rgb),q,target==name)
    for x,y in [(8,3),(2,7),(13,14),(22,16),(102,97),(41,49)]:
        for direction in ['left','right']:
            add('position',f'Cursor x is {x}. Target x is {y}. Larger x is farther right.',f'To reach the target, should the cursor move {direction}?',(x>y)==(direction=='left'))
        for direction in ['above','below']:
            add('threshold',f'The current temperature is {x} degrees.',f'Alert only when the temperature is {direction} {y} degrees. Should an alert fire?',(x>y)==(direction=='above'))
    for name,other in [('Save','Cancel'),('Pause','Play'),('Next','Back'),('Undo','Redo'),('Mute','Unmute'),('Export','Import')]:
        for target in [name,other]:
            add('controls',f'The {name} button is enabled. The {other} button is disabled.',f'Is the {target} button enabled?',target==name)
    for state,yes,no in [('The file finished downloading.','complete','in progress'),('The connection was lost.','offline','online'),('The build failed.','unsuccessful','successful'),('The battery is charging.','receiving power','discharging'),('Playback is paused.','paused','playing'),('The document has unsaved edits.','modified','fully saved')]:
        for target in [yes,no]:
            add('status',state,f'Is the current state {target}?',target==yes)
    random.Random(874).shuffle(rows)
    return [dict(id=i,**row) for i,row in enumerate(rows)]
if __name__=='__main__':
    data=cases()
    if len(sys.argv)==1:
        for row in data: print(json.dumps({k:row[k] for k in ('id','state','question')}))
    for file in sys.argv[1:]:
        answers=[json.loads(l) for l in Path(file).read_text().splitlines()]
        assert [r['id'] for r in answers]==list(range(len(data)))
        scores=[(x['yes']>.5)==r['truth'] for r,x in zip(data,answers)]
        times=sorted(x['ms'] for x in answers[1:])
        print(file,sum(scores),'/',len(data),'median/p95',round(st.median(times),1),round(times[math.ceil(.95*len(times))-1],1),'first',round(answers[0]['ms'],1),'peak MiB',round(answers[-1]['peak_mib']),'load',round(answers[0]['load_ms']))
        for group in sorted(set(r['group'] for r in data)):
            idx=[i for i,r in enumerate(data) if r['group']==group]
            print(group,sum(scores[i] for i in idx),'/',len(idx),'yes',sum(answers[i]['yes']>.5 for i in idx))
