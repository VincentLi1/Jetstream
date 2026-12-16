"""One local, guarded text decision per JSON line. No action dispatch."""
import fcntl, hashlib, json, math, os, resource, sys, tempfile, time
from pathlib import Path
if os.environ.get('SLIPSTREAM_SUPERVISED')!='yes':
    raise SystemExit('Use node guard.js jevos PATH or node guard.js qwen PATH')
lock=(Path(tempfile.gettempdir())/('slipstream-'+str(os.getuid())+'.lock')).open('a')
fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
root=Path(sys.argv[1])
backend=sys.argv[2]
clock=time.perf_counter
start=clock()
if backend=='jevos':
    path=root/'jevos-v4-q4_k_m.gguf'
    with path.open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!='6303272b640dfd97f37b2a204ead7915cc799b09de18a6a9d1c7659c94ce53a0':
            raise ValueError('Unexpected JevOS checkpoint')
    from llama_cpp import Llama
    compact=os.getenv('SLIPSTREAM_COMPACT')=='1' and os.getenv('SLIPSTREAM_METAL')=='1'
    context=96 if compact else 256
    model=Llama(model_path=str(path),n_ctx=context,n_batch=64 if compact else 256,n_threads=4,n_threads_batch=4,
                n_gpu_layers=-1 if os.environ.get('SLIPSTREAM_METAL')=='1' else 0,use_mmap=True,verbose=False)
    codes=[model.tokenize(w,add_bos=False) for w in [b'0',b'1']]
    if any(len(x)!=1 for x in codes): raise ValueError('Bad answer tokens')
    def decide(state,q):
        prompt=f'<evidence>\n{state}\n</evidence>\n\nQuestion: {q}\nAnswer:'
        ids=[model.token_bos()]+model.tokenize(prompt.encode(),add_bos=False)
        if len(ids)>context: raise ValueError('Over context limit')
        model.reset()
        model.eval(ids)
        logits=model._ctx.get_logits()
        return len(ids),float(logits[codes[1][0]]-logits[codes[0][0]])
elif backend=='qwen':
    import mlx.core as mx
    mx.set_memory_limit(1200*1024**2)
    mx.set_cache_limit(64*1024**2)
    from mlx_lm import load
    model,tok=load(root,tokenizer_config={'trust_remote_code':False,'local_files_only':True})
    codes=[tok.encode(w,add_special_tokens=False) for w in ['No','Yes']]
    if any(len(x)!=1 for x in codes): raise ValueError('Bad answer tokens')
    index=mx.array([x[0] for x in codes])
    mx.eval(model.parameters(),index)
    def decide(state,q):
        ids=tok.apply_chat_template([{'role':'system','content':'Answer Yes or No based on the evidence.'},
                                     {'role':'user','content':state+'\n\nQuestion: '+q}],tokenize=True,add_generation_prompt=True)
        if len(ids)>256: raise ValueError('Over 256 tokens')
        a,b=model(mx.array([ids]))[0,-1,index].tolist()
        return len(ids),b-a
else: raise ValueError('Unknown backend')
load_ms=1000*(clock()-start)
request_limit=4096 if os.getenv("SLIPSTREAM_TIMED_RUN")=="1" else 256
for i in range(request_limit):
    line=sys.stdin.buffer.readline(4097)
    if not line: break
    if len(line)>4096: raise ValueError('Oversized request')
    row=json.loads(line)
    state,q=[row[k].strip() for k in ('state','question')]
    if not state or not q or '<' in state or '<' in q: raise ValueError('Invalid request')
    t=clock()
    n,d=decide(state,q)
    if not math.isfinite(d): raise ValueError('Invalid model output')
    p=1/(1+math.exp(-max(-80,d)))
    print(json.dumps(dict(id=row.get('id'),yes=p,ms=1000*(clock()-t),tokens=n,backend=backend,metal=backend=='jevos' and os.environ.get('SLIPSTREAM_METAL')=='1',
                          load_ms=load_ms,peak_mib=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/2**20)),flush=True)
