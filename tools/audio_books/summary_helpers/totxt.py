import json,re,glob,sys
for f in glob.glob(sys.argv[1]+'/sum/in/p*.json'):
    out=[]
    for c in json.load(open(f,encoding='utf-8')):
        out.append(f"\n### {c['book']} | {c['ch']} | {c['title']}")
        line=''
        for part in re.split(r'(?<=[।॥?!])\s+',c['text']):
            line+=part+' '
            if len(line)>400: out.append(line.strip()); line=''
        if line: out.append(line.strip())
    open(f[:-4]+'txt','w',encoding='utf-8').write('\n'.join(out))
