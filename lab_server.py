"""Loopback server shared by the local Lab backends."""
from pathlib import Path
import json

def serve(compile_request,route=None,color=None,backend=None,transcribe=None):
    from http.server import BaseHTTPRequestHandler, HTTPServer
    import secrets
    page=Path(__file__).with_name('Snake.html').read_bytes()
    lab=Path(__file__).with_name('Lab.html').read_bytes()
    lab_only=backend is not None
    if lab_only:
        if backend not in ('jevos','smol','q2','q3','grammar'): raise ValueError('Invalid backend')
        lab=lab.replace(b'<html lang="en"',f'<html lang="en" data-backend="{backend}"'.encode(),1)
    if transcribe:
        lab=lab.replace(b'<html lang="en"',b'<html lang="en" data-whisper="yes"',1)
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
            return self.path in ((session+'/lab',) if lab_only else (session,session+'/lab',session+'/color')) and self.headers.get('Host')==host
        def do_GET(self):
            if not self.valid():return self.send_error(404)
            self.send(lab if self.path.endswith('/lab') else page,'text/html; charset=utf-8')
        def do_POST(self):
            if not self.valid() or self.headers.get('Origin')!='http://'+host:return self.send_error(403)
            size=self.headers.get('Content-Length','')
            audio=self.headers.get('Content-Type')=='application/octet-stream'
            if audio and (not transcribe or self.path!=session+'/lab'):return self.send_error(415)
            if not size.isdecimal() or len(size)>6 or not 0<int(size)<=(256000 if audio else 640):return self.send_error(400)
            if self.server.calls>=100:return self.send_error(429)
            self.server.calls+=1
            try:
                raw=self.rfile.read(int(size))
                if len(raw)!=int(size):raise ValueError()
                if audio:
                    return self.send(json.dumps(transcribe(raw)).encode(),'application/json')
                body=raw.decode()
                if self.path.endswith('/color'):
                    request=json.loads(body)
                    if not isinstance(request,dict):raise ValueError()
                    answer=color(request)
                elif self.path.endswith('/lab'):
                    if compile_request is None:return self.send_error(405)
                    request=json.loads(body)
                    if not isinstance(request,dict):raise ValueError()
                    answer=compile_request(request)
                else:
                    answer=route(body)
            except (ValueError,UnicodeError,TypeError,KeyError):
                return self.send_error(400)
            self.send(json.dumps(answer).encode(),'application/json')
    with HTTPServer(('127.0.0.1',0),Handler) as server:
        server.calls=0
        host='127.0.0.1:'+str(server.server_port)
        print('http://'+host+session+('/lab' if lab_only else ''),flush=True)
        server.serve_forever()
