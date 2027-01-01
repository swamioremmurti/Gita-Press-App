import json,glob,re,sys
S_=sys.argv[1]
S=json.load(open('tools/audio_books/summaries.json',encoding='utf-8'))
ok=0;bad=[];done=0
for f in sorted(glob.glob(S_+'/sum/out/p*.json')):
    n=f.replace('\\','/').split('/')[-1]
    if n<'p060.json': continue          # merged earlier and since edited (लेखक renamed): do not overwrite
    try:
        out={(x['book'],x['ch']):x['summary'].strip() for x in json.load(open(f,encoding='utf-8'))}
        want=[(x['book'],x['ch']) for x in json.load(open(S_+'/sum/in/'+n,encoding='utf-8'))]
    except Exception as e: bad.append((n,'unreadable',str(e)[:80])); continue
    done+=1
    for k in want:
        t=out.get(k,'')
        if not 800<=len(t)<=1600 or 'अध्याय' in t or re.search('लेखक(?![\u093e-\u094c\u0902\u0901])',t) or '\n' in t: bad.append((n,k,len(t))); continue
        S[k[0]][k[1]]=t; ok+=1
json.dump(S,open('tools/audio_books/summaries.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print('packets',done,'merged',ok,'rejected',len(bad)); print(bad[:40])
