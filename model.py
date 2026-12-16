"""Offline four-way policy selection. Run through guard.js."""
import os, sys, time, json, resource, hashlib
from pathlib import Path
if os.environ.get('SLIPSTREAM_SUPERVISED') != 'yes':
    raise SystemExit('Use node guard.js model PATH')
import fcntl, tempfile
lock=(Path(tempfile.gettempdir())/('slipstream-'+str(os.getuid())+'.lock')).open('a')
fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
start=time.perf_counter()
import mlx.core as mx
mx.set_memory_limit(1200*1024**2)
mx.set_cache_limit(64*1024**2)
from mlx_lm import load
root=Path(sys.argv[1]).resolve(strict=True)
model,tok=load(root,tokenizer_config={'trust_remote_code':False,'local_files_only':True})
labels=['Food','Tail','Perimeter','Upper']
codes=[tok.encode(s,add_special_tokens=False) for s in 'ABCD']
assert all(len(c)==1 for c in codes)
index=mx.array([c[0] for c in codes])
mx.eval(model.parameters(),index)
loaded=time.perf_counter()
def route(text):
    t=time.perf_counter()
    messages=[{'role':'system','content':'Classify a Snake game instruction. Reply with one letter only. A: eat food and maximize score or resume normal play. B: chase your own tail. C: patrol the outer boundary. D: stay in the upper half.'},
              {'role':'user','content':text[:160]}]
    ids=tok.apply_chat_template(messages,tokenize=True,add_generation_prompt=True)
    if len(ids)>256: raise ValueError('Prompt too long')
    logits=model(mx.array([ids]))[0,-1,index]
    label=labels[mx.argmax(logits).item()]
    return dict(prediction=label,inputTokens=len(ids),ms=(time.perf_counter()-t)*1000)
if '--serve' in sys.argv:
    from rewrite import rewrite, grounded
    from lab_server import serve
    from reaction_fixture import color_decision
    def compile_request(req):
        compiler=grounded if req.get('format')=='grounded' else rewrite
        return compiler(model,tok,req)
    serve(compile_request,route,lambda req:color_decision(model,tok,mx,index,req['rgb'],req.get('named') is True))

rows=[]
for text,truth in json.loads(Path(__file__).with_name('cases.json').read_text()):
    rows.append(dict(text=text,truth=truth,**route(text)))
print(json.dumps(dict(loadMs=(loaded-start)*1000,rows=rows,
    peakMLXMiB=mx.get_peak_memory()/2**20,peakRSSMiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/2**20,
    sha256=hashlib.file_digest((root/'model.safetensors').open('rb'),'sha256').hexdigest()),indent=2))
