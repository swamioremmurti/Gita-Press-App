import json,re,os,sys
S_=sys.argv[1]
S=json.load(open('tools/audio_books/summaries.json',encoding='utf-8'))
src=open('tools/audio_books/build_batch.py',encoding='utf-8').read()
au={k:a for k,a in re.findall(r'"key":\s*"(\w+)"[^}]*?"author":\s*(\w+)',src)}
print('keys with author',len(au),'summary keys',len(S),'no author',[k for k in S if k not in au])
sys.path.insert(0,'tools/audio_books'); import build_summaries_colab as C
DIRS=C.splice_summaries.audio_dirs()
todo=[];
for k,a in au.items():
    if a!='SETHJI' or k not in S: continue
    p=f'audio-player/{k}_lines.js'
    if not os.path.exists(p): print('no lines',k); continue
    c=json.loads(open(p,encoding='utf-8').read().split('=',1)[1].strip().rstrip(';'))
    assert len(c)==len(S[k]),(k,len(c),len(S[k]))
    for i,ch in enumerate(c):
        n=sum(len(x[1]) for x in ch['full'])
        if n>2500 and len(S[k][i])<750 and C.recorded_seconds(k,i,DIRS)<=C.DONE_SECONDS: todo.append((k,i,n,ch['title'],' '.join(x[1] for x in ch['full'])))
books={}
for t in todo: books.setdefault(t[0],[]).append(t)
print('books',len(books),'chapters',len(todo),'chars',sum(t[2] for t in todo))
# packets of whole chapters, ~100k chars, smallest books first
order=sorted(books,key=lambda k:sum(t[2] for t in books[k]))
packs=[[]];size=0
for k in order:
    for t in books[k]:
        if size and size+t[2]>100000: packs.append([]); size=0
        packs[-1].append(t); size+=t[2]
for n,p in enumerate(packs):
    open(f'{S_}/sum/in/p{n:03d}.json','w',encoding='utf-8').write(json.dumps([{"book":k,"ch":i,"title":ti,"text":tx} for k,i,_,ti,tx in p],ensure_ascii=False,indent=1))
print('packets',len(packs),[len(p) for p in packs[:12]])
