"""Compile a bounded visual instruction once. Run through guard.js."""
import os, sys, time, json, resource, hashlib
from pathlib import Path
if os.environ.get('SLIPSTREAM_SUPERVISED') != 'yes':
    raise SystemExit('Use node guard.js visual PATH')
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
from mlx_lm import generate
mx.eval(model.parameters())
loaded=time.perf_counter()
system="""Turn an instruction into one visual rule. Format: CLICK color shape. Use a CSS color name. Only square, rectangle and circle are supported. Reply STOP for other actions.
Click a purple rectangle -> CLICK purple rectangle
Click the white circle -> CLICK white circle
Click every orange square -> CLICK orange square
Do nothing -> STOP"""
for i,line in enumerate(sys.stdin):
    if i>=16: break
    text=line.strip()
    if not 0<len(text)<=200 or '<' in text: raise ValueError('Invalid instruction')
    t=time.perf_counter()
    ids=tok.apply_chat_template([{'role':'system','content':system},{'role':'user','content':text+' ->'}],tokenize=True,add_generation_prompt=True)
    if len(ids)>256:raise ValueError('Instruction too long')
    output=generate(model,tok,prompt=ids,max_tokens=22,verbose=False)
    print(json.dumps(dict(instruction=text,rule=output.strip(),compileMs=(time.perf_counter()-t)*1000,loadMs=(loaded-start)*1000,checkpoint=hashlib.file_digest((root/'model.safetensors').open('rb'),'sha256').hexdigest() if i==0 else None,promptTokens=len(ids))),flush=True)
