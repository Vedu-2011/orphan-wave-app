import sys,fitz
for p in sys.argv[1:]:
    try:
        d=fitz.open(p); open(p[:-4]+'.txt','w').write(''.join(f'\n=====PAGE {i+1}\n'+x.get_text(sort=True) for i,x in enumerate(d))); print(p,len(d),d.metadata.get('title'))
    except Exception as e: print(p,e)
