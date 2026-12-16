"""Guarded, offline policy experiment. No access to reference answers."""
import fcntl, hashlib, json, os, re, resource, sys, tempfile, time
from pathlib import Path
if os.getenv('SLIPSTREAM_SUPERVISED')!='yes': raise SystemExit('Use guard.js slow')
lock=(Path(tempfile.gettempdir())/('slipstream-'+str(os.getuid())+'.lock')).open('a')
fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
backend=sys.argv[2]
spec=json.loads(Path(__file__).with_name('slow-models.json').read_text())[backend]
path=Path(sys.argv[1])/spec['file']
with path.open('rb') as f:
    if hashlib.file_digest(f,'sha256').hexdigest()!=spec['sha']: raise ValueError('Checkpoint digest mismatch')
from llama_cpp import Llama
model=Llama(model_path=str(path),n_ctx=256,n_batch=128,n_threads=4,n_threads_batch=4,
            n_gpu_layers=-1,use_mmap=True,verbose=False)
regions={'upper':'top half, north','lower':'bottom half, south','left':'left side, west','right':'right side, east','center':'middle of the screen','perimeter':'patrol the edge or border'}
actions={'seek':'move closer to, catch up to or collect','avoid':'stay far away from','align':'match horizontal position, line up below','intercept':'predict the destination and catch'}
def score(prompt,letters):
    global tokens,passes
    ids=model.tokenize(prompt.encode(),add_bos=False,special=True)
    if backend=='jevos': ids.insert(0,model.token_bos())
    if len(ids)>256: raise ValueError('Over 256 tokens')
    tokens+=len(ids)
    passes+=1
    model.reset()
    model.eval(ids)
    logits=model._ctx.get_logits()
    codes=[model.tokenize(c.encode(),add_bos=False) for c in letters]
    if any(len(x)!=1 for x in codes): raise ValueError('Expected one token per answer')
    return [float(logits[x[0]]) for x in codes]
def classify(clause,options):
    choices='\n'.join(f'{chr(65+i)}. {op} {n} ({desc})' for i,(op,n,desc) in enumerate(options))
    if backend=='jevos':
        scores=[]
        for op,n,desc in options:
            q=f'Does the user want to {op} {n} ({desc})?'
            no,yes=score(f'<evidence>\n{clause}\n</evidence>\n\nQuestion: {q}\nAnswer:','01')
            scores.append(yes-no)
    else:
        prompt='Choose the movement command closest in meaning to the user request. Answer with only the matching capital letter.\n'+choices
        scores=score(f'<|im_start|>system\n{prompt}<|im_end|>\n<|im_start|>user\n{clause}<|im_end|>\n<|im_start|>assistant\n','ABCDEF'[:len(options)])
    return options[max(range(len(scores)),key=scores.__getitem__)]
def compile_request(req):
    global tokens,passes
    labels=req['labels']
    if not isinstance(labels,list) or not 1<=len(labels)<=11 or not all(isinstance(x,str) and re.fullmatch('[a-z][a-z0-9]{0,15}',x) for x in labels):
        raise ValueError('Invalid labels')
    if req['axis'] not in ('x','xy') or not isinstance(req['text'],str) or not 1<=len(req['text'])<=160 or '<' in req['text']:
        raise ValueError('Invalid request')
    start=time.perf_counter()
    tokens=passes=0
    rules=[]
    clauses=re.split(r'\s*(?:,|;|\band\b|\bwhile\b|\bbut\b)\s*',req['text'].lower())
    if not 1<=len(clauses)<=4 or not all(clauses): raise ValueError('Invalid clauses')
    for clause in clauses:
        names=[n for n in req['labels'] if n in re.findall('[a-z0-9]+',clause)]
        if len(names)>1: raise ValueError('Ambiguous object')
        opts=[('stay',r,s) for r,s in regions.items()] if not names else [(a,names[0],s) for a,s in actions.items() if req['axis']=='x' or a in ('seek','avoid')]
        op,n,_=classify(clause,opts)
        rules.append(dict(op=op,target=n,weight=40 if op=='stay' else 1))
    return dict(plan=dict(version=1,rules=rules),ms=1000*(time.perf_counter()-start),inputTokens=tokens,passes=passes,peakMiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/2**20)

if '--serve' in sys.argv:
    from lab_server import serve
    from speech import recognizer
    serve(compile_request,backend=backend,transcribe=recognizer(sys.argv[1]) if '--voice' in sys.argv else None)
else:
    for line in sys.stdin:
        print(json.dumps(compile_request(json.loads(line))),flush=True)
