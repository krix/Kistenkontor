import json,math,os,sys
L=[json.loads(l) for l in open(sys.argv[1]) if l.strip()]
bad=[l['seed'] for l in L if not l['s']]
L=[l for l in L if l['s']]
seen=set();U=[]
for l in L:
    if l['m'] in seen: continue
    seen.add(l['m'])
    fl=sum(c in ' .$*@+' for c in l['m'])
    l['d']=l['lines']+1.5*l['changes']+.15*l['pushes']+3*math.log10(l['mstates']+10)+ .05*len(l['s'])
    l['fl']=fl;U.append(l)
U.sort(key=lambda l:l['d'])
N=120
one=[l for l in U if l['b']==1][:2]; rest=[l for l in U if l['b']>1]
need=N-len(one)
# gleichmäßig ausdünnen
pick=[rest[round(i*(len(rest)-1)/(need-1))] for i in range(need)] if len(rest)>=need else (rest*3)[:need]
P=one+pick
print(len(L),'ok',bad,'ohne Lösung; ausgewählt',len(P),'eindeutig',len({p['m'] for p in P}))
for w in range(6):
    q=P[w*20:w*20+20];print(w+1,'Kisten',sorted({x['b'] for x in q}),'Schübe',q[0]['pushes'],'-',q[-1]['pushes'],'Züge',min(len(x['s']) for x in q),'-',max(len(x['s']) for x in q),'d %.0f-%.0f'%(q[0]['d'],q[-1]['d']))
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','levels.js'),'w').write('// 120 Level: [Karte (Zeilen mit | getrennt, # Mauer, $ Kiste, . Ziel, * Kiste auf Ziel, @ Figur, + Figur auf Ziel, _ außen), kürzeste Lösung (groß = Schub)]\nconst LEVELS = [\n'+',\n'.join(json.dumps([p['m'],p['s']]) for p in P)+'\n];\nif (typeof module !== "undefined") module.exports = LEVELS;\n')
