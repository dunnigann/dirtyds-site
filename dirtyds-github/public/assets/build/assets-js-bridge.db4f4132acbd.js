/* Read through validated snapshots. Keep the most recent complete revision, never merge partial weeks. */
globalThis.LeagueBridge=(()=>{
 'use strict';
 const E=LeagueEngine,{slug,current,seasons}=E.rules,dd=slug==='dirtyd';
 const years=Object.keys(seasons).map(Number).sort((a,b)=>b-a);
 const checked=new Map(),base=new Map(),cache=new Map(),inflight=new Map(),warnings=new Map();
 const key=y=>'history-v1:'+slug+':'+y;
 const signature=s=>JSON.stringify([s.rows.map(r=>[r.week,r.owner,r.pf,r.players.map(p=>[p.id,p.slot,p.points]).sort()]),s.moves,s.draft]);
 function verify(raw,old){
  const s=E.season(raw);
  E.check(!s.pending,'Incomplete transactions');
  E.check(!s.errors.length,'Standings disagree with final scores: '+s.errors[0]);
  if(old){
   E.check(s.through>=old.through&&s.games.length>=old.games.length&&old.rows.every(x=>s.managers[x.owner].games.some(r=>r.week===x.week&&x.opp===r.opp))&&s.draft.length>=old.draft.length&&s.moves.length>=old.moves.length,'Incomplete update');
   if(old.closed)E.check(signature(old)===signature(s),'Archived results changed. Review before replacing.');
   const diffs=old.rows.filter(x=>!s.managers[x.owner].games.some(r=>r.week===x.week&&r.pf===x.pf));
   if(diffs.length)s.issues.push('Revised final scores: '+diffs.map(r=>r.owner+' W'+r.week).join(', '));
  }
  return s;
 }
 async function saved(year){
  const response=await fetch('data/league/'+year+'.json?v=261223');
  E.check(response.ok,'Missing '+year+' archive');
  const raw=await response.json();E.check(raw.year===year,'Wrong season');
  let value=verify(raw);
  if(year===current)try{
   const prev=JSON.parse(localStorage.getItem(key(year)));
   if(prev?.year===year&&prev.games.length>raw.games.length)value=verify(prev,value)
  }catch{}
  return value
 }
 async function live(){
  if(!dd){
   const y=window.ZYNFL_YAHOO_SEASONS?.find(s=>s.year===current)||window.ZYNFL_PLAYOFF_LIVE;
   if(y?.year===current)return E.yahoo(y);
   throw Error('Waiting for Yahoo');
  }
  const data=await ensureLive();
  const max=Math.max(SL.currentWeek(),data.league.settings.last_scored_leg||0);
  await Promise.all([...Array.from({length:max+1},(_,i)=>SL.getTransactions(i)),...Array.from({length:E.rule(current).playoffStart-1},(_,i)=>SL.getWeek(i+1))]);
  return E.sleeper(data,window['DIRTY_DS_KEEPERS_'+current]||[]);
 }
 async function load(y){
  if(!base.has(y))base.set(y,saved(y).catch(e=>{base.delete(y);throw e}));
  let old=cache.get(y)?.s;
  try{old=old||await base.get(y)}catch(e){if(y!==current)throw e}
  if(y!==current)return old;
  const stamp=dd?SL.data.updatedAt:window.ZYNFL_PLAYOFF_LIVE?.updatedAt;
  const last=cache.get(y);
  if(last?.stamp===stamp&&last&&Date.now()-last.at<45000)return last.s;
  if(inflight.has(y))return inflight.get(y);
  const work=(async()=>{
   try{
    const raw=await live();
    E.check(raw.year===y,'The provider has switched seasons.');
    raw.rank={...old?.rank,...raw.rank};
    const s=verify(raw,old);
    warnings.delete(y);cache.set(y,{s,at:Date.now(),stamp:dd?SL.data.updatedAt:stamp});
    try{localStorage.setItem(key(y),JSON.stringify(raw))}catch{}
    return s
   }catch(e){
    if(!old)throw e;
    warnings.set(y,e.message);return old;
   }finally{inflight.delete(y)}
  })();inflight.set(y,work);return work
 }
 async function rankings(s){
  if(s.year!==current)return;
  if(dd){
   try{await loadPublishedRankings()}catch{}
   s.rank||={};
   for(const [w,v] of Object.entries(publishedAnalystEditions))s.rank[w]=v.teams.slice().sort((a,b)=>a.rank-b.rank).map(t=>s.ids[t.roster_id]);
   s.jack=Object.fromEntries(Object.entries(jackEditions).map(([w,list])=>[w,list.map(x=>x[0])]));
  }else{s.jack=window['ZYNFL_'+current]?.jackRankings}
 }
 const get=scope=>Promise.all((scope==='all'?years:[Number(scope)]).map(async y=>{
  const s=await load(y);checked.set(y,s);return s
 }));
 function snapshot(scope){
  const selected=(scope==='all'?years:[Number(scope)]).map(y=>checked.get(y));
  return selected.every(Boolean)?selected:null
 }
 return {snapshot,get,years,current,rankings,warnings,verify};
})();
