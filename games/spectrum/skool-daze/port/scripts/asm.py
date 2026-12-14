import json,sys
d=json.load(open('/home/user/gamesexplained/games/spectrum/skool-daze/listing.json'))
recs=d['records']
args=sys.argv[1:]
nocom='-n' in args; args=[a for a in args if a!='-n']
lo=int(args[0],16); hi=int(args[1],16) if len(args)>1 else lo
for r in recs:
    a=r['a']
    if a<lo or a>hi: continue
    if r.get('l'): print('%s:'%r['l'] + ('' if nocom or not r.get('c') or r['t']!='code' else '  ; '+r['c'][:300]))
    if r['t']=='code':
        s='%04X %-5s %-14s'%(a,r.get('m',''),r.get('o',''))
        if not nocom and r.get('n'): s+=' ; '+r['n'][:160]
        print(s)
    elif r['t'] not in ('note',):
        print('%04X %s [%d] %s'%(a,r['t'],len(r.get('b',[])),' '.join('%02X'%x for x in r.get('b',[])[:16])))
