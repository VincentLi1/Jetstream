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
    from http.server import BaseHTTPRequestHandler, HTTPServer
    import secrets
    page=Path(__file__).with_name('Snake.html').read_bytes()
    lab=Path(__file__).with_name('Lab.html').read_bytes()
    session='/session/'+secrets.token_urlsafe(24)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def setup(self):
            super().setup()
            self.connection.settimeout(2)
        def send(self,data,kind):
            self.send_response(200)
            self.send_header('Content-Type',kind)
            self.send_header('Content-Length',str(len(data)))
            self.send_header('Cache-Control','no-store')
            self.send_header('Referrer-Policy','no-referrer')
            self.send_header('X-Frame-Options','DENY')
            self.end_headers()
            self.wfile.write(data)
        def valid(self):
            return self.path in (session,session+'/lab',session+'/color') and self.headers.get('Host')==host
        def do_GET(self):
            if not self.valid():return self.send_error(404)
            self.send(lab if self.path.endswith('/lab') else page,'text/html; charset=utf-8')
        def do_POST(self):
            if not self.valid() or self.headers.get('Origin')!='http://'+host:return self.send_error(403)
            size=self.headers.get('Content-Length','')
            if not size.isdecimal() or len(size)>3 or not 0<int(size)<=640:return self.send_error(400)
            if self.server.calls>=100:return self.send_error(429)
            self.server.calls+=1
            try:
                body=self.rfile.read(int(size)).decode()
                if self.path.endswith('/color'):
                    request=json.loads(body)
                    if not isinstance(request,dict):raise ValueError()
                    from reaction_fixture import color_decision
                    answer=color_decision(model,tok,mx,index,request['rgb'],request.get('named') is True)
                elif self.path.endswith('/lab'):
                    request=json.loads(body)
                    if not isinstance(request,dict):raise ValueError()
                    compiler=grounded if request.get('format')=='grounded' else rewrite
                    answer=compiler(model,tok,request)
                else:
                    answer=route(body)
            except (ValueError,UnicodeError,TypeError,KeyError):
                return self.send_error(400)
            self.send(json.dumps(answer).encode(),'application/json')
    with HTTPServer(('127.0.0.1',0),Handler) as server:
        server.calls=0
        host='127.0.0.1:'+str(server.server_port)
        print('http://'+host+session,flush=True)
        server.serve_forever()

rows=[]
for text,truth in json.loads(Path(__file__).with_name('cases.json').read_text()):
    rows.append(dict(text=text,truth=truth,**route(text)))
print(json.dumps(dict(loadMs=(loaded-start)*1000,rows=rows,
    peakMLXMiB=mx.get_peak_memory()/2**20,peakRSSMiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/2**20,
    sha256=hashlib.file_digest((root/'model.safetensors').open('rb'),'sha256').hexdigest()),indent=2))
