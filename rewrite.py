"""Bounded program generation over scene-supplied nouns. No arbitrary code."""
import time, re
import mlx.core as mx
from mlx_lm.models.cache import make_prompt_cache

def rewrite(model, tok, request):
    t = time.perf_counter()
    names, text = request['labels'], request['text']
    if not isinstance(names,list) or not 1 <= len(names) <= 11 or not all(
        isinstance(n,str) and re.fullmatch('[a-z][a-z0-9]{0,15}', n) for n in names
    ) or not isinstance(text,str) or not 0 < len(text) <= 160:
        raise ValueError('Invalid input')
    zones = ['left','right','upper','lower','perimeter','center']
    ops = ['seek','avoid','align','intercept','stay']
    prompt = ('Translate to movement rules. Use one line for each instruction. '
              'Use seek for collect or chase, avoid for move away, align for horizontal tracking, '
              'intercept for predictive tracking. Visible objects: '+', '.join(names)+
              '. Use stay for regions: '+', '.join(zones)+
              '. Example: "follow star and stay left" becomes:\nseek star\nstay left\n'
              'Example: "patrol the outer edge" becomes:\nstay perimeter\n'
              'Output only rules in order, no explanation.')
    if request.get("format")!="original":
        prompt = ("Convert commands to lowercase control code. Write one rule per line, in order. "
                  "Allowed object names: "+", ".join(names)+". Allowed regions: "+", ".join(zones)+
                  ". Rules are seek OBJECT, avoid OBJECT, align OBJECT, intercept OBJECT, stay REGION. "
                  "Repeat valid rules exactly. Examples:\n"
                  "collect coin => seek coin\nrun away from tiger => avoid tiger\n"
                  "track disk on x axis => align disk\ncatch a falling disk => intercept disk\n"
                  "patrol edges => stay perimeter\nremain near the top => stay upper\n"
                  "follow coin and stay right => seek coin\nstay right\nReturn only code.")
        text = text.lower() + " =>"
    ids = tok.apply_chat_template([{'role':'system','content':prompt},{'role':'user','content':text}],
                                  tokenize=True,add_generation_prompt=True)
    if len(ids)>320: raise ValueError('Input too long')
    cache = make_prompt_cache(model)
    pending = ids[:]
    generated = []
    passes = 0
    def choose(options):
        nonlocal pending, passes
        candidates = [(tok.encode(o,add_special_tokens=False),o) for o in options]
        # Common or forced suffixes are appended in a batch. Only branch points need logits.
        while len(candidates)>1:
            if not all(seq for seq,_ in candidates):
                raise ValueError('Ambiguous spelling')
            keys = sorted(set(seq[0] for seq,_ in candidates))
            if len(keys)>1:
                logits=model(mx.array([pending]),cache=cache)[0,-1,mx.array(keys)]
                token=keys[mx.argmax(logits).item()]
                pending=[]; passes+=1
            else: token=keys[0]
            pending.append(token);generated.append(token)
            candidates=[(seq[1:],name) for seq,name in candidates if seq[0]==token]
        suffix, result = candidates[0]
        pending.extend(suffix); generated.extend(suffix)
        return result
    clauses=re.split(r'\s*(?:,|;|\band\b|\bwhile\b|\bbut\b)\s*',text.lower())
    if not 1<=len(clauses)<=4 or not all(clauses):raise ValueError('Clause count')
    rules=[]
    for i in range(len(clauses)):
        op=choose(ops)
        name=choose([' '+k+'\n' for k in (zones if op=='stay' else names)]).strip()
        rules.append(dict(op=op,target=name,weight=40 if op=='stay' else 1))
    return dict(plan=dict(version=1,rules=rules),ms=1000*(time.perf_counter()-t),
                inputTokens=len(ids),programTokens=len(generated),passes=passes)

def grounded(model,tok,request):
    """Construct a plan clause by clause, grounding explicit nouns before inference."""
    started=time.perf_counter()
    names=request['labels']
    text=request['text']
    if not isinstance(names,list) or not 1<=len(names)<=11 or not all(
        isinstance(n,str) and re.fullmatch('[a-z][a-z0-9]{0,15}',n) for n in names
    ) or not isinstance(text,str) or not 0<len(text)<=160: raise ValueError()
    clauses=re.split(r'\s*(?:,|;|\band\b|\bwhile\b|\bbut\b)\s*',text.lower())
    if not 1<=len(clauses)<=4 or not all(clauses): raise ValueError()
    regions={'upper':'top half, north','lower':'bottom half, south','left':'left side, west',
             'right':'right side, east','center':'middle of the screen','perimeter':'patrol the edge or border'}
    actions={'seek':'move closer to, catch up to or collect','avoid':'stay far away from',
             'align':'match horizontal position, line up below','intercept':'predict the destination and catch'}
    # Horizontal prediction only makes sense with a one-axis actuator.
    if request.get("axis")=="xy":
        actions={k:v for k,v in actions.items() if k in ("seek","avoid")}
    total=0
    rules=[]
    for clause in clauses:
        mentioned=[n for n in names if n in re.findall('[a-z0-9]+',clause)]
        if len(mentioned)>1:raise ValueError('Multiple objects')
        options=[('stay',r,s) for r,s in regions.items()] if not mentioned else [
            (op,mentioned[0],s) for op,s in actions.items()]
        choices='\n'.join(f'{chr(65+i)}. {op} {n} ({desc})' for i,(op,n,desc) in enumerate(options))
        prompt='Choose the movement command closest in meaning to the user request. Answer with only the matching capital letter.\n'+choices
        ids=tok.apply_chat_template([{'role':'system','content':prompt},{'role':'user','content':clause}],
                                    tokenize=True,add_generation_prompt=True)
        if len(ids)>256:raise ValueError()
        codes=[tok.encode(chr(65+i),add_special_tokens=False) for i in range(len(options))]
        if not all(len(c)==1 for c in codes):raise ValueError()
        logits=model(mx.array([ids]))[0,-1,mx.array([c[0] for c in codes])]
        op,n,_=options[mx.argmax(logits).item()]
        total+=len(ids)
        rules.append(dict(op=op,target=n,weight=40 if op=='stay' else 1))
    return dict(plan=dict(version=1,rules=rules),ms=1000*(time.perf_counter()-started),
                inputTokens=total,programTokens=0,passes=len(clauses))
