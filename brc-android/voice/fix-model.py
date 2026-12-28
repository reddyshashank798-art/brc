# Repairs an export mistake in the "mobile" encoder of sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01:
# before each of its six downsamplings the last frame is repeated once, although 16 frames need no padding. The repeat now starts beyond the end, so it is empty.
# python3 fix-model.py <encoder ... .int8.onnx> <encoder.onnx>
import sys
def var(b,i):
    n=s=0
    while True:
        c=b[i]; i+=1; n|=(c&127)<<s; s+=7
        if c<128: return n,i
def put(n):
    o=bytearray()
    while n>127: o.append(n&127|128); n>>=7
    o.append(n); return bytes(o)
def parts(b): # every field: number, kind, raw bytes, contents
    i=0
    while i<len(b):
        a=i; k,i=var(b,i); w=k&7
        if w==2: n,i=var(b,i); c=b[i:i+n]; i+=n
        elif w==0: c,i=var(b,i)
        else: c=None; i+=4 if w==5 else 8
        yield k>>3,w,b[a:i],c
OLD=b'ortshared_7_1_1_20_token_802'; END=b'ortshared_7_1_1_1_token_738'; done=[]
def node(c):
    l=list(parts(c)); name=next((x for f,w,r,x in l if f==3),b''); op=next((x for f,w,r,x in l if f==4),b'')
    if op==b'Slice' and name.startswith(b'/downsample') and name.endswith(b'/Slice') and [x for f,w,r,x in l if f==1][1]==OLD: done.append(name.decode()); return b''.join(b'\x0a'+put(len(END))+END if f==1 and x==OLD else r for f,w,r,x in l)
    return c
def graph(c): return b''.join(b'\x0a'+put(len(n))+n if f==1 and (n:=node(x)) is not None else r for f,w,r,x in parts(c))
b=open(sys.argv[1],'rb').read(); o=b''.join(b'\x3a'+put(len(g))+g if f==7 and (g:=graph(x)) else r for f,w,r,x in parts(b)); assert len(done)==6,done; open(sys.argv[2],'wb').write(o); print('repaired',done,len(b),'->',len(o))
