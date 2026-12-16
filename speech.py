"""Short push-to-talk utterances. The model runs locally with no vocabulary hints."""
import hashlib, os, time
from pathlib import Path

def recognizer(root):
    if os.environ.get('SLIPSTREAM_SUPERVISED')!='yes':
        raise RuntimeError('Use guard.js serve-voice')
    path=Path(root)/'ggml-base.en-q5_1.bin'
    with path.open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!='4baf70dd0d7c4247ba2b81fafd9c01005ac77c2f9ef064e00dcf195d0e2fdd2f':
            raise ValueError('Unexpected voice checkpoint')
    import numpy as np
    from pywhispercpp.model import Model
    model=Model(str(path),language='en',n_threads=3,no_context=True,single_segment=True,
                print_progress=False,print_realtime=False,print_timestamps=False,temperature=0.0,temperature_inc=0.0)
    def recognize(data):
        start=time.perf_counter()
        if not 8000<=len(data)<=256000 or len(data)%2: raise ValueError('Invalid PCM length')
        audio=np.frombuffer(data,dtype='<i2').astype(np.float32)/32768.
        if np.max(np.abs(audio))<0.01: raise ValueError('Silence')
        segments=model.transcribe(np.pad(audio,(6400,6400)))
        text=' '.join(s.text.strip() for s in segments).strip()
        if not text or len(text)>160 or text.startswith(('[','(')): raise ValueError('No speech')
        return dict(text=text,asrMs=(time.perf_counter()-start)*1000)
    return recognize

if __name__=='__main__':
    import sys, fcntl, tempfile
    from lab_server import serve
    lock=(Path(tempfile.gettempdir())/('slipstream-'+str(os.getuid())+'.lock')).open('a')
    fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    serve(None,backend='grammar',transcribe=recognizer(sys.argv[1]))
