"""Download one pinned GGUF for an optional, offline comparison."""
import hashlib, json, sys, urllib.request, shutil
from pathlib import Path

specs=json.loads(Path(__file__).with_name('slow-models.json').read_text())
if len(sys.argv)!=2 or sys.argv[1] not in specs:
    raise SystemExit('Usage: python3.11 fetch-slow.py smol|q2|q3|jevos')
spec=specs[sys.argv[1]]
folder=Path(__file__).parent/'.slow-models'
folder.mkdir(exist_ok=True)
path=folder/spec['file']
tmp=path.with_suffix('.gguf.part')
if not path.exists():
    url='https://huggingface.co/{repo}/resolve/{rev}/{file}'.format(**spec)
    with urllib.request.urlopen(url,timeout=90) as data, tmp.open('wb') as out:
        shutil.copyfileobj(data,out,length=1024*1024)
with (path if path.exists() else tmp).open('rb') as f:
    if hashlib.file_digest(f,'sha256').hexdigest()!=spec['sha']:
        raise SystemExit('Unexpected checkpoint digest')
if not path.exists(): tmp.rename(path)
print('Verified',path.name)
