"""Benchmark-only stimulus and prompt definitions for reaction.cjs."""
import os, time

def color_decision(model,tok,mx,index,rgb,named=False):
    if not isinstance(rgb,list) or len(rgb)!=3 or not all(type(c)==int and 0<=c<=255 for c in rgb):
        raise ValueError()
    t=time.perf_counter()
    color=['red','green','blue'][rgb.index(max(rgb))]
    messages=[{'role':'system','content':'Look at the RGB color of a circle. Click green, wait on red. A = click, B = wait. Reply with A or B only.'},
              {'role':'user','content':f'Color is {color}. Which action?' if named else f'Red={rgb[0]}, Green={rgb[1]}, Blue={rgb[2]}. Which action?'}]
    choices=index[:2]
    binary=os.environ.get('SLIPSTREAM_YES_NO')=='1'
    if binary:
        messages[0]['content']='Click only when the circle is green. Do not click a red circle. Should you click? Answer Yes or No.'
        messages[1]['content']=messages[1]['content'].replace('Which action?', 'Should you click?')
        words=[tok.encode(w,add_special_tokens=False) for w in ('Yes','No')]
        if any(len(w)!=1 for w in words):
            raise ValueError('Expected single-token answers')
        choices=mx.array([w[0] for w in words])
    ids=tok.apply_chat_template(messages,tokenize=True,add_generation_prompt=True)
    logits=model(mx.array([ids]))[0,-1,choices]
    return dict(click=bool(mx.argmax(logits).item()==0),prompt="yes_no" if binary else "ab",ms=(time.perf_counter()-t)*1000,rgb=rgb,tokens=len(ids))
