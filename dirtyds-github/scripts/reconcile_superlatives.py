"""Reconcile Dirty D regular standings and split lineup records from the weekly Yahoo export.
Run after regenerating history-data or award-data, before npm run build. Requires scipy.
"""
import json, gzip, re
from collections import defaultdict, Counter
from pathlib import Path
from datetime import date,timedelta
from scipy.optimize import linear_sum_assignment

root=Path(__file__).resolve().parents[1]
data=root/'public/data'
source=root/'source'
def read(p):return json.loads(p.read_text().split('=',1)[1].strip(' ;\n'))
def save(p,name,obj):p.write_text('window.'+name+'='+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+';\n')
A=read(data/'award-data.js')
H=read(data/'history-data.js')
D=json.loads((source/'original-site-data.json').read_text())
S=json.load(gzip.open(source/'weekly-player-rows.json.gz'))
def cents(n):return round(n*100)
def norm(n):
 key=re.sub('[^a-z0-9]','',n.lower())
 return {'mvaldesscantling':'marquezvaldesscantling'}.get(key,key)
positions={(int(y),norm(p['name'])):p['pos'].replace('DST','DEF') for y,rows in read(source/'original-scoring-data.js').items() for p in rows}
fallback={norm(p['name']):p['position'] for p in H['players']}
fallback.update(harrisonmevis='K',mikenugent='K',marquezvaldesscantling='WR')
draft={(p['year'],norm(p['player'])):p['owner'] for p in D['draftHistory']}
roles=defaultdict(set)
rosters={}
for r in S['rosters']:
 y,w,i=r['year'],r['week'],r['teamId']
 assert (y,w,i) not in rosters
 rosters[y,w,i]=r['players']
 for p in r['players']:
  if p['slot'] in ['QB','RB','WR','TE','K','DEF']:roles[y,norm(p['player'])].add(p['slot'])
def production(y,w,tid,owner,score):
 rows=rosters[y,w,tid]
 slots=['QB','QB' if y==2018 else 'SF','WR','WR','RB','RB','TE','FLEX','K','DEF']
 stats=Counter();pool=[]
 for p in rows:
  if p['status']=='ir':continue
  name=norm(p['player']);pts=cents(p['points'])
  pos=positions.get((y,name),fallback[name])
  if y==2018 and name=='devinfunchess':pos='WR'
  possible=roles[y,name]|{pos}
  assert possible <= {'QB','RB','WR','TE','K','DEF'},(name,possible)
  pool.append((possible,pts))
  if p['status']=='bench':stats['bench']+=pts;continue
  assert p['status']=='starter'
  if p['slot'] in possible:pos=p['slot']
  stats[pos]+=pts
  stats['ownDraft' if draft.get((y,name))==owner else 'otherDraft']+=pts
  if paid_stint(y,w,owner,name):stats['cheapPoints']+=pts
 assert stats['ownDraft']+stats['otherDraft']==score,(y,w,tid)
 # Fill every available legal slot, even when the only eligible player scored below zero.
 choices={'SF':{'QB','RB','TE','WR'},'FLEX':{'RB','TE','WR'}}
 cost=[[-1000000-v if positions&choices.get(slot,{slot}) else 1000000 for positions,v in pool]+[0]*len(slots) for slot in slots]
 ii,jj=linear_sum_assignment(cost)
 best=sum(pool[j][1] for j in jj if j<len(pool))
 stats['unused']=max(best-score,0)
 stats['eff']=score/(score+stats['unused']) if score+stats['unused'] else 1
 return stats

opening={2018:6,2019:5,2020:10,2021:9,2022:8,2023:7,2024:5,2025:4}
events=defaultdict(list)
for p in D['players']:
 for e in p.get('events',[]):
  if e['type'] not in ('Add','Trade','Drop'):continue
  events[e['year'],e['owner'],norm(p['name'])].append(e)
def paid_stint(y,w,owner,name):
 end=(date(y,9,opening[y])+timedelta(days=7*(w-1)+4)).isoformat()
 prior=[e for e in events[y,owner,name] if e['date']<=end]
 if not prior:return False
 last=max(prior,key=lambda e:e['date'])
 return last['type']=='Add' and last.get('method')=='Waiver' and (last.get('cost') or 0)>0

def totals(rows):
 out=Counter()
 for r in rows:out.update(r)
 return dict(games=len(rows),efficiency=100*out['eff']/len(rows),positions={p:out[p]/100 for p in ['QB','WR','RB','TE','K','DEF']},
    **{k:out[k]/100 for k in ['ownDraft','otherDraft','bench','unused','opponentUnused','cheapPoints']})
stats=defaultdict(list)
seen=set()
regular=[]
for scope,owners in H['h2h'].items():
 for pairs in owners.values():
  for pair in pairs.values():pair.update(w=0,l=0,t=0,pf=0,pa=0,gp=0)
for meta in H['league']:
 y=meta['year'];yr=str(y);end=13 if y<=2020 else 14
 counts=Counter();record=defaultdict(Counter)
 table=H['standings'][yr]
 for w,gs in H['matchups'][yr].items():
  w=int(w);post=w>end
  assert len(gs)==(6 if not post or w==end+2 else 4)
  for g in gs:
   g['playoff']=post
   counts[post]+=1
   a,b=g['a'],g['b']
   parts=[]
   for team,opp in ((a,b),(b,a)):
    owner=team['owner'];tid=team['teamId'];pf=cents(team['score']);pa=cents(opp['score'])
    weekly=next(x for x in H['weekly'][yr][str(w)] if x['teamId']==tid)
    assert weekly['owner']==owner and cents(weekly['score'])==pf and (y,w,tid) not in seen
    seen.add((y,w,tid))
    v=production(y,w,tid,owner,pf)
    assert cents(weekly['bench'])==v['bench']
    parts.append(v)
    stats[y,owner,post].append(v)
    outcome='w' if pf>pa else 'l' if pf<pa else 't'
    for scope in ('all','playoffs' if post else 'regular'):
     r=H['h2h'][scope][owner][opp['owner']]
     r[outcome]+=1;r['gp']+=1
     r['pf']=round(r['pf']+pf/100,2);r['pa']=round(r['pa']+pa/100,2)
    if not post:
     r=record[owner];r[outcome]+=1;r['pf']+=pf;r['pa']+=pa
   parts[0]['opponentUnused']=parts[1]['unused']
   parts[1]['opponentUnused']=parts[0]['unused']
 meta.update(regularWeeks=end,regularGames=counts[False],playoffGames=counts[True])
 for t in table:
  r=record[t['owner']]
  assert r['w']+r['l']+r['t']==end
  t.update(w=r['w'],l=r['l'],t=r['t'],pf=r['pf']/100,pa=r['pa']/100,pct=round((r['w']+.5*r['t'])/end,4))
 table.sort(key=lambda t:(-t['w']-.5*t['t'],-t['pf']))
 for i,t in enumerate(table,1):t['rank']=i
 regular.extend(table)
 for row in A['seasons'][yr]:
  owner=row['owner']
  reg=stats[y,owner,False];post=stats[y,owner,True]
  row['splits']={'regular':totals(reg),'playoffs':totals(post),'both':totals(reg+post)}
  both=row['splits']['both']
  assert cents(row['starterPoints'])==cents(both['ownDraft']+both['otherDraft'])
  row.update({k:both[k] for k in ['ownDraft','otherDraft','unused','opponentUnused','efficiency','cheapPoints']})
  row['positions']={('DST' if k=='DEF' else k):v for k,v in both['positions'].items()}
  row['cheapRatio']=row['cheapPoints']/row['faab'] if row['faab'] else None
  if y<=2019:
   assert row['faab']==0
   row.update(faabKnown=True,spend=row['auction'],pointsPerDollar=row['starterPoints']/row['auction'] if row['auction'] else None)
assert seen==set(rosters)
for r in H['records']:
 if r['title'] in ('Most Points · Regular Season','Fewest Points · Regular Season'):
  t=(max if r['title'].startswith('Most') else min)(regular,key=lambda x:x['pf'])
  r.update(owner=t['owner'],team=t['team'],year=t['year'],value=t['pf'])
save(data/'history-data.js','DIRTY_DS_HISTORY',H)
A['meta']['coverage']['2018-2019']='FAAB was not used; auction spend only'
save(data/'award-data.js','DIRTY_DS_AWARDS',A)
print(len(seen),'team-weeks reconciled')
