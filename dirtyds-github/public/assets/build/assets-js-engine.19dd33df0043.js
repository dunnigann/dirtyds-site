/* League engine. No DOM, storage or network access. Scores are integer hundredths.
   Providers own the conversion. A start belongs to a manager in a particular game. */
globalThis.LeagueEngine=(()=>{
'use strict';
const rules=globalThis.LeagueRules;
const rule=y=>rules.seasons[y], sum=(a,fn)=>a.reduce((t,x)=>t+fn(x),0);
const check=(ok,message)=>{if(!ok)throw Error(message)};
const cents=x=>Number.isFinite(x)?Math.round(x*100):null;
const role=s=>({'W/R/T':'FLEX','Q/W/R/T':'SUPER_FLEX','Q/WR/T':'SUPER_FLEX','DST':'DEF'}[s]||s);
const positions=['QB','RB','WR','TE','K','DEF'];
const starter=p=>!['IR','IR+','BN','TAXI','UNKNOWN'].includes(p.slot);
const normalize=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
const dateFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'});
function day(time){
 const d=Object.fromEntries(dateFmt.formatToParts(new Date(time)).map(k=>[k.type,k.value]));
 return d.year+'-'+d.month+'-'+d.day;
}
function weekOf(year,date){return Math.max(0,1+Math.ceil((Date.parse(date)-Date.parse(rule(year).firstMonday))/604800000))}
function record(w,l,t){return w+'–'+l+(t?'–'+t:'')}
function eligible(p){
 const slots=[p.position,...(p.positions||p.eligible||[]),p.slot].map(role);
 return [...new Set(slots.filter(x=>positions.includes(x)))];
}
function yahooOptimal(rows,year=rules.current){
 const pool=rows.filter(p=>starter(p)||p.slot==='BN').map(p=>({...p,id:p.id||p.playerId,positions:eligible(p)}));
 const result=assignLegalLineup(rule(year).slots,pool);
 return {ids:result.lineup.filter(p=>p.id).map(p=>p.id),score:Math.round(result.mean*100)/100}
}
function assignLegalLineup(slots,players){
 const order=slots.map((slot,index)=>({slot,index})).sort((a,b)=>(['FLEX','REC_FLEX','WRRB_FLEX','SUPER_FLEX'].indexOf(a.slot)+1)-(['FLEX','REC_FLEX','WRRB_FLEX','SUPER_FLEX'].indexOf(b.slot)+1));
 const eligible=(p,slot)=>p.available!==false&&p.points!==null&&Number.isFinite(p.points)&&(slot==='SUPER_FLEX'?p.positions.some(x=>['QB','RB','WR','TE'].includes(x)):slot==='FLEX'?p.positions.some(x=>['RB','WR','TE'].includes(x)):slot==='REC_FLEX'?p.positions.some(x=>['WR','TE'].includes(x)):slot==='WRRB_FLEX'?p.positions.some(x=>['WR','RB'].includes(x)):p.positions.includes(slot==='DST'?'DEF':slot));
 // Rectangular assignment: maximize filled legal slots, then projected points.
 // Dummy columns allow genuinely unfillable slots without reusing a player.
 const n=order.length,m=players.length+n,bonus=1+2*players.reduce((sum,p)=>sum+Math.abs(p.points||0),0);
 const cost=(i,j)=>j>=players.length?0:eligible(players[j],order[i].slot)?-bonus-players[j].points:1e12;
 const u=Array(n+1).fill(0),v=Array(m+1).fill(0),assigned=Array(m+1).fill(0),way=Array(m+1).fill(0);
 for(let i=1;i<=n;i++){
  assigned[0]=i;let j0=0;const min=Array(m+1).fill(Infinity),seen=Array(m+1).fill(false);
  do{seen[j0]=true;const i0=assigned[j0];let delta=Infinity,j1=0;
   for(let j=1;j<=m;j++)if(!seen[j]){const value=cost(i0-1,j-1)-u[i0]-v[j];if(value<min[j]){min[j]=value;way[j]=j0;}if(min[j]<delta){delta=min[j];j1=j;}}
   for(let j=0;j<=m;j++)if(seen[j]){u[assigned[j]]+=delta;v[j]-=delta;}else min[j]-=delta;
   j0=j1;
  }while(assigned[j0]!==0);
  do{const j1=way[j0];assigned[j0]=assigned[j1];j0=j1;}while(j0!==0);
 }
 const columns=Array(n).fill(-1);for(let j=1;j<=m;j++)if(assigned[j])columns[assigned[j]-1]=j-1;
 const lineup=order.map((s,i)=>columns[i]<players.length?{...players[columns[i]],slot:s.slot,index:s.index}:{id:null,pos:s.slot,slot:s.slot,index:s.index,points:0,source:'Unfilled slot'}).sort((a,b)=>a.index-b.index),used=new Set(lineup.map(p=>p.id));
 return {mean:lineup.reduce((sum,p)=>sum+p.points,0),lineup,backup:players.filter(p=>!used.has(p.id)&&p.available&&p.points!==null).sort((a,b)=>b.points-a.points)};
}

// Retain provider rosters for teams without a game outside the scoring ledger.
function idleRosters(games,playersAtWeek){
 const idle=[];
 for(const week of new Set(games.map(g=>g.week))){
  const played=new Set(games.filter(g=>g.week===week).flatMap(g=>g.sides.map(x=>x.owner)));
  for(const {owner,players} of playersAtWeek(week))if(owner&&!played.has(owner)&&players?.length)idle.push({week,owner,players});
 }
 return idle
}
function yahoo(s){
 check(s.league.key===rule(s.year).key&&s.settings.playoffStart==rule(s.year).playoffStart&&s.settings.playoffTeams==rule(s.year).playoffTeams,'Yahoo rules changed');
 const slots=s.settings.rosterPositions.filter(p=>p.starting).flatMap(p=>Array(p.count).fill(role(p.position)));
 check(slots.sort().join()===rule(s.year).slots.slice().sort().join(),'Yahoo starting positions changed');
 check(s.teams.every(t=>rule(s.year).owners[t.id]===t.owner),'Yahoo team ownership changed');
 const official=s.teams.map(t=>({owner:t.owner,w:t.w,l:t.l,t:t.t,pf:cents(t.pf),pa:cents(t.pa)}));
 const year=s.year,games=[],schedule=[],teams=Object.fromEntries(s.teams.map(t=>[t.owner,t.name]));
 const draft=s.drafts.map(p=>({id:String(p.playerId),name:p.name,position:p.position,owner:p.owner,cost:p.cost,pick:p.overall}));
 for(const g of s.games){
  if(g.week<rule(year).playoffStart)schedule.push([g.week,g.aOwner,g.bOwner]);
  if(!g.complete)continue;
  const sides=['a','b'].map(k=>{
   const owner=g[k+'Owner'],rr=s.weeks[g.week]?.players?.filter(p=>p.owner===owner)||[];
   check(!s.rosterFinal||s.rosterFinal[g.week+':'+g[k+'Id']]||rr.every(p=>p.source==='published-snapshot'),'Pending final roster, Week '+g.week);
   const players=rr.map(p=>({id:String(p.playerId),name:p.name,slot:role(p.slot),position:p.position,positions:eligible(p),points:cents(p.points)}));
   return {owner,score:cents(g[k+'Score']),players}
  });
  games.push({week:g.week,sides});
 }
 const moves=s.transactions.filter(t=>t.status==='successful'&&['trade','add','drop','add/drop'].includes(t.type)).map(t=>{
  const date=day(t.timestamp);
  return {id:t.id,date,time:t.timestamp,type:t.type,week:weekOf(year,date),legs:t.players.map(p=>({id:String(p.playerId),name:p.name,src:p.from,to:p.to,cost:p.action==='add'?Number(t.faab||0):0,waiver:p.source==='waivers'}))};
 });
 const idle=idleRosters(games,week=>week<rule(year).playoffStart?[]:Object.keys(teams).map(owner=>({owner,players:s.weeks[week].players.filter(p=>p.owner===owner).map(p=>({id:String(p.playerId),name:p.name,position:p.position}))})));
 return {year,games,idle,official,teams,draft,moves,schedule,closed:s.league.finished,through:s.updatedAt,rank:Object.fromEntries(Object.entries(s.powerRankings||{}).map(([w,x])=>[w,x.order||x.rows?.map(t=>t.owner)])),pending:!s.transactionsComplete};
}
function sleeper(data,keepers=[]){
 const year=Number(data.season),r=rule(year),games=[],schedule=[],moves=[],teams={},ids={};
 check(data.league.league_id===r.key&&Number(data.league.settings.playoff_teams)===r.playoffTeams,'Sleeper league configuration changed');
 const manager=(id,w)=>{
  const snap=data.snapshots?.[w],roster=snap?.rosters?.find(x=>x.roster_id==id)||data.rosters.find(x=>x.roster_id==id);
  return r.owners[roster?.owner_id]||ids[id]
 };
 for(const t of data.rosters){
  const u=data.users.find(x=>x.user_id===t.owner_id),m=r.owners[t.owner_id];
  check(m,'Unknown manager for roster '+t.roster_id);
  teams[m]=u?.metadata?.team_name||m;ids[t.roster_id]=m;
 }
 const player=(id,w)=>data.snapshots?.[w]?.players?.[id]||data.players[id]||{};
 const draftMeta=new Map(data.picks.map(p=>[String(p.player_id),p.metadata||{}]));
 const name=(id,w)=>player(id,w).full_name||[draftMeta.get(id)?.first_name,draftMeta.get(id)?.last_name].filter(Boolean).join(' ')||(/^[A-Z]{2,3}$/.test(id)?id+' D/ST':'Player '+id);
 const confirmed=new Map(keepers.map(k=>[normalize(k.player),k]));
 const draft=data.picks.map(p=>{
  const id=String(p.player_id||p.metadata?.player_id),n=name(id),k=confirmed.get(normalize(n));
  confirmed.delete(normalize(n));
  return {id,name:k?.player||n,position:p.metadata?.position||player(id).position,owner:k?.owner||manager(p.roster_id),cost:k?.cost??Number(p.metadata?.amount??p.metadata?.price??p.amount??0),keeper:Boolean(k||p.is_keeper),pick:p.pick_no}
 });
 for(const [key,k] of confirmed){
  const id=Object.keys(data.players).find(i=>normalize(name(i))===key);
  check(id,'Missing keeper: '+k.player);draft.push({id,name:k.player,position:player(id).position,owner:k.owner,cost:k.cost,keeper:true});
 }
 const slots=data.league.roster_positions.filter(x=>!['BN','IR','TAXI'].includes(x)).map(role);
 check(slots.slice().sort().join()===r.slots.slice().sort().join()&&Number(data.league.settings.playoff_week_start)===r.playoffStart,'Check season rules');
 const last=Math.min(18,Number(data.league.settings.last_scored_leg||0));
 for(let week=1;week<=Math.max(last,r.playoffStart-1);week++){
  const group=new Map(),snap=data.snapshots?.[week];
  for(const t of data.weeks[week]||[]){
   if(!t.matchup_id)continue;
   if(!group.has(t.matchup_id))group.set(t.matchup_id,[]);
   group.get(t.matchup_id).push(t);
  }
  if(week<=last&&week<r.playoffStart)check(group.size*2===r.teamCount,'Incomplete schedule, Week '+week);
  for(const pair of group.values()){
   if(pair.length!==2&&week>last)continue;
   check(pair.length===2,'Unpaired matchup, Week '+week);
   if(week<r.playoffStart)schedule.push([week,...pair.map(t=>manager(t.roster_id,week))]);
   if(week>last)continue;
   const sides=pair.map(t=>{
    const roster=snap?.rosters?.find(x=>x.roster_id===t.roster_id);
    const reserve=new Set([...(roster?.reserve||[]),...(roster?.taxi||[])].map(String));
    const known=roster&&!snap.historicalMetadataUnknown||week<=r.benchConfirmedThrough;
    const starters=t.starters.map(String);
    const players=t.players.filter(id=>id&&id!=='0').map(id=>{
     id=String(id);const i=starters.indexOf(id),p=player(id,week);
     const slot=i>=0?slots[i]:!known?'UNKNOWN':reserve.has(id)?'IR':'BN';
     const position=p.position||(/^[A-Z]{2,3}$/.test(id)?'DEF':null);
     const points=cents((i>=0?t.starters_points?.[i]:null)??t.players_points?.[id]??(i<0?0:null));
     return {id,name:name(id,week),position,positions:eligible({position,slot,positions:p.fantasy_positions}),slot,points}
    });
    check(starters.filter(i=>i!=='0').length===players.filter(starter).length,'Invalid starter count, Week '+week);
    return {team:snap?.users?.find(u=>u.user_id===roster?.owner_id)?.metadata?.team_name,owner:manager(t.roster_id,week),score:cents(t.custom_points??t.points),adjust:t.custom_points!=null?cents(t.custom_points)-cents(t.points):0,players}
   });
   games.push({week,sides});
  }
 }
 const seen=new Set();
 for(const t of Object.values(data.transactions).flat()){
  if(t.status!=='complete'||seen.has(t.transaction_id))continue;
  seen.add(t.transaction_id);
  const time=t.status_updated||t.created,date=day(time),week=weekOf(year,date);
  const legs=[...new Set([...Object.keys(t.adds||{}),...Object.keys(t.drops||{})])].map(id=>({
   id,name:name(id,week),src:manager(t.drops?.[id],week),to:manager(t.adds?.[id],week),cost:t.adds?.[id]?Number(t.settings?.waiver_bid||0):0,waiver:t.type==='waiver'
  }));
  moves.push({id:t.transaction_id,time,date,week,type:t.type,legs,extras:(t.draft_picks?.length||0)+(t.waiver_budget?.length||0)});
 }
 const official=data.rosters.map(t=>{
  const a=t.settings;
  return {owner:ids[t.roster_id],w:a.wins,l:a.losses,t:a.ties,pf:a.fpts*100+(a.fpts_decimal||0),pa:a.fpts_against*100+(a.fpts_against_decimal||0)};
 });
 const idle=idleRosters(games,w=>w<r.playoffStart?[]:(data.weeks[w]||[]).filter(t=>!t.matchup_id).map(t=>({owner:manager(t.roster_id,w),players:(t.players||[]).filter(id=>id&&id!=='0').map(id=>({id:String(id),name:name(id,w),position:player(id,w).position}))})));
 return {year,games,idle,official,teams,ids,draft,moves,schedule,closed:data.league.status==='complete',through:new Date().toISOString()};
}

function season(raw){
 const {year,teams,draft}=raw,r=rule(year),rounds=new Map(),appearances=new Map(),ownership=new Map(),managers=Object.create(null);
 check(r&&Object.keys(teams).length===r.teamCount,'Missing teams in '+year);
 const picks=new Map();
 check(new Set(raw.moves.map(t=>t.id)).size===raw.moves.length,'Duplicate transaction');
 check(Object.values(r.owners).every(o=>Object.hasOwn(teams,o)),'Unrecognized manager');
 check(draft.length||!raw.games.length,'Missing draft');
 for(const p of draft){
  check(p.id&&p.id!=='undefined'&&!picks.has(p.id)&&teams[p.owner]!=null,'Invalid draft pick '+p.name);picks.set(p.id,p)
 }
 for(const owner of Object.keys(teams)){
  const bought=draft.filter(p=>p.owner===owner);
  managers[owner]={owner,team:teams[owner],year,auction:sum(bought,p=>p.cost||0),moves:0,faab:0,waiver:0,points:0,events:[],games:[]};
 }
 const moves=raw.moves.slice().sort((a,b)=>a.date.localeCompare(b.date)||(a.time||0)-(b.time||0));
 for(const t of moves){
  const counted=new Set();
  check(t.id&&Number.isInteger(t.week)&&t.week>=0,'Invalid event');
  if(t.type==='trade')check(t.legs.every(l=>managers[l.to]&&managers[l.src]&&l.to!==l.src),'Missing trade participants: '+t.date);
  for(const leg of t.legs){
   const {src,to,id}=leg;
   if(!ownership.has(id))ownership.set(id,[]);
   ownership.get(id).push({t,leg,starts:[]});
   if(to&&managers[to])managers[to].faab+=leg.cost||0;
   if(r.moveRule==='addDrop'&&t.type!=='trade'){if(to||src)counted.add(to||src)}
   if(r.moveRule==='addsTrades'&&to)counted.add(to);
   if(r.moveRule==='addsTrades'&&src&&t.type==='trade')counted.add(src);
  }
  for(const owner of counted)if(managers[owner]){managers[owner].moves++;managers[owner].events.push(t)}
 }
 const games=raw.games.slice().sort((a,b)=>a.week-b.week).map(({week,sides})=>{
  check(Number.isInteger(week)&&week>=1&&week<=18,'Invalid game week');
  if(!rounds.has(week))rounds.set(week,{teams:new Set(),players:new Set()});
  const seen=rounds.get(week),post=week>=r.playoffStart;
  check(sides.length===2,'Unpaired matchup');
  const pair=sides.map(({players,owner,score,team,adjust=0})=>{
   const m=managers[owner],key=year+' W'+week+' '+owner;
   check(m&&!seen.teams.has(owner)&&Number.isInteger(score),'Invalid matchup '+key);seen.teams.add(owner);
   const st=players.filter(starter),pts=sum(st,p=>p.points);
   check(st.every(p=>r.slots.includes(p.slot)&&st.filter(q=>q.slot===p.slot).length<=r.slots.filter(v=>v===p.slot).length),'Invalid starting slots: '+key);
   check(st.length<=r.slots.length&&assignLegalLineup(r.slots,st).lineup.filter(p=>p.id).length===st.length,'Illegal starting lineup: '+key);
   check(st.length&&pts+adjust===score,'Starter total mismatch: '+key);
   const row={year,week,post,owner,team:team||m.team,pf:score,players,st,own:0,other:0,waiver:0,adjust};
   for(const pos of positions)row[pos]=0;
   for(const p of players){
    check(p.id&&p.id!=='undefined'&&p.slot&&!seen.players.has(p.id)&&Number.isInteger(p.points),'Duplicate or unscored player: '+key+' '+p.name);seen.players.add(p.id);
    if(!appearances.has(p.id))appearances.set(p.id,[]);
    appearances.get(p.id).push({week,owner,player:p});
    if(!starter(p))continue;
    const pos=positions.includes(p.slot)?p.slot:p.position;
    check(positions.includes(pos),'Unknown position: '+p.name);
    row[pos]+=p.points;
    row[picks.get(p.id)?.owner===owner?'own':'other']+=p.points;
    const link=ownership.get(p.id)?.findLast(x=>x.t.week<=week);
    if(link?.leg.to===owner){
     link.starts.push({week,points:p.points});
     if(link.leg.waiver&&(r.moveRule==='addDrop'||link.leg.cost>0))row.waiver+=p.points
    }
   }
   check(row.own+row.other===pts&&sum(positions,p=>row[p])===pts,'Production mismatch: '+key);
   const pool=players.filter(p=>starter(p)||p.slot==='BN');
   const opt=assignLegalLineup(r.slots,pool);
   check(opt.mean>=pts,'Optimal lineup below actual: '+key);
   row.opt=opt.lineup.filter(p=>p.id);row.unused=opt.mean-pts;row.eff=score+row.unused>0?100*score/(score+row.unused):100;row.kd=row.K+row.DEF;
   row.unknown=players.some(p=>p.slot==='UNKNOWN');
   m.games.push(row);m.points+=pts;m.waiver+=row.waiver;
   return row
  });
  for(const [i,x] of pair.entries()){
   const other=pair[1-i];x.opp=other.owner;x.pa=other.pf;x.diff=x.pf-x.pa;x.against=other.unused;x.oppUnknown=other.unknown;
  }
  return {week,post,sides:pair}
 });
 const through=Math.max(0,...rounds.keys());
 if(raw.closed)check(through>=r.playoffStart,'Closed season missing playoffs');
 if(raw.official)check(raw.official.length===r.teamCount,'Incomplete standings');
 for(let i=1;i<=through;i++)check(rounds.has(i)&&(i>=r.playoffStart||rounds.get(i).teams.size===r.teamCount),'Incomplete week '+i);
 const rows=games.flatMap(g=>g.sides);
 check(sum(rows,x=>x.diff)===0,'PF/PA mismatch');
 const issues=[],errors=[];
 const table=standings({managers},through);
 for(const v of raw.official||[]){
  const x=table.find(t=>t.owner===v.owner);
  check(x,'Unmapped standings: '+v.owner);
  for(const k of ['w','l','t','pf','pa'])if(Number.isFinite(v[k])&&x[k]!==v[k]){
   const divisor=k==='pf'||k==='pa'?100:1;
   issues.push(v.owner+' '+k.toUpperCase()+': '+(x[k]/divisor).toFixed(divisor===100?2:0)+' vs '+(v[k]/divisor).toFixed(divisor===100?2:0));
   if(divisor===1||Math.abs(v[k]-x[k])>1)errors.push(issues.at(-1));
  }
 }
 return {...raw,issues,errors,rule:r,through,games,rows,managers,moves,ownership,appearances,picks,schedule:raw.schedule||games.filter(g=>!g.post).map(g=>[g.week,...g.sides.map(x=>x.owner)])};
}
function standings(s,week){
 return Object.values(s.managers).map(m=>({owner:m.owner,team:m.games.findLast(g=>g.week<=week)?.team||m.team,...annual(s,m.owner,week)})).sort(order)
}
const order=(a,b)=>2*(b.w-a.w)+b.t-a.t||b.pf-a.pf||a.owner.localeCompare(b.owner);
// Reconstruct odds from results to date and scheduled pairings only. No future scores.
function odds(s,w){
 const table=standings(s,w),left=s.schedule.filter(([n])=>n>w&&n<s.rule.playoffStart);
 if(w>=s.rule.playoffStart-1||!w||left.length!==table.length*(s.rule.playoffStart-1-w)/2)return {};
 const all=table.flatMap(t=>t.games.map(g=>g.pf)),avg=sum(all,x=>x)/all.length;
 const sd=Math.sqrt(sum(all,x=>(x-avg)**2)/all.length);
 let seed=100*s.year+w;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)+.5)/4294967296;
 const draw=t=>(t.pf+4*avg)/(w+4)+Math.sqrt(-2*Math.log(rand()))*Math.cos(6.2831853*rand())*sd;
 const by=Object.fromEntries(table.map(t=>[t.owner,t])),out=Object.fromEntries(table.map(t=>[t.owner,0]));
 for(let i=0;i<1000;i++){
  for(const t of table){t.sim=t.w+.5*t.t;t.total=t.pf}
  for(const [,a,b] of left){
   const x=draw(by[a]),y=draw(by[b]);by[a].total+=x;by[b].total+=y;by[x>y?a:b].sim++;
  }
  table.sort((a,b)=>b.sim-a.sim||b.total-a.total);
  for(const t of table.slice(0,s.rule.playoffTeams))out[t.owner]++;
 }
 return out
}


/* A deal is a package. A downstream transaction is counted once, even when
   two players received in the original deal are subsequently moved together. */
function returnsFor(s,trade,owner){
 const seen=new Set(),later=[];
 function follow(t){
  seen.add(t);
  const receipts=t.legs.filter(p=>p.to===owner).map(leg=>{
   const path=s.ownership.get(leg.id),i=path.findIndex(l=>l.t===t);
   const before=path[i-1]?.t,after=path[i+1]?.t,starts=path[i].starts;
   return {leg,before,after,starts,points:sum(starts,x=>x.points),pick:s.picks.get(leg.id)}
  });
  const direct=sum(receipts,r=>r.points);let downstream=0;
  for(const {leg,after} of receipts){
   if(!after||after.type!=='trade'||seen.has(after)||!after.legs.some(p=>p.id===leg.id&&p.src===owner))continue;
   later.push(after);const next=follow(after);downstream+=next.direct+next.downstream
  }
  return {receipts,direct,downstream,later}
 }
 return follow(trade)
}

function annual(s,owner,through=s.through){
 const games=s.managers[owner].games.filter(g=>g.week<=through),reg=games.filter(g=>!g.post);
 const w=reg.filter(g=>g.diff>0).length,t=reg.filter(g=>!g.diff).length;
 return {w,t,l:reg.length-w-t,pf:sum(reg,g=>g.pf),pa:sum(reg,g=>g.pa),allPF:sum(games,g=>g.pf),allPA:sum(games,g=>g.pa),games:reg}
}
function timeline(s,id,through=s.through){
 const events=(s.ownership.get(id)||[]).filter(x=>x.t.week<=through);
 const pick=s.picks.get(id);
 const starts=s.appearances.get(id)||[];
 const rows=[];
 for(const x of starts){
  if(x.week>through)continue;
  const event=events.findLast(e=>e.t.week<=x.week&&e.leg.to===x.owner);
  let row=rows.at(-1);
  if(!row||row.owner!==x.owner||row.event!==event){
   row={owner:x.owner,event,first:x.week,starts:0,bench:0,points:0,weeks:[]};rows.push(row)
  }
  row.last=x.week;row.weeks.push(x);
  if(starter(x.player)){row.starts++;row.points+=x.player.points}else if(x.player.slot==='BN')row.bench++
 }
 return {pick,events,rows}
}
// Scoring and auction leaderboards share weekly ownership with the records.
function details(seasons){
 const starters=[],bench=[],valuePool=[],secondHigh=[],secondLow=[];
 for(const s of seasons){
  const year=s.year,totals=new Map(),weeks=new Map();
  for(const x of s.rows){
   if(!weeks.has(x.week))weeks.set(x.week,[]);
   weeks.get(x.week).push({owner:x.owner,opponent:x.opp,points:x.pf});
   for(const p of x.players){
    const row={year,week:x.week,name:p.name,slot:p.slot,owner:x.owner,points:p.points,position:p.position,playerId:p.id};
    if(starter(p)){
     starters.push(row);
     if(s.picks.get(p.id)?.owner===x.owner)totals.set(p.id,(totals.get(p.id)||0)+p.points)
    }else if(p.slot==='BN')bench.push(row)
   }
  }
  for(const [week,sides] of weeks){
   const playoffs=week>=s.rule.playoffStart;
   if(playoffs&&!s.rule.weeklyRanksIncludePostseason)continue;
   for(const [out,dir] of [[secondHigh,-1],[secondLow,1]]){
    const [first,next]=sides.slice().sort((a,b)=>dir*(a.points-b.points));
    const second=sides.find(x=>x.owner===first.opponent);
    if(first.points!==next.points&&second.points===next.points)out.push({year,week,first,second,playoffs})
   }
  }
  if(s.rule.draft==='auction'&&s.rows.length)for(const p of s.draft){
   if(!p.keeper&&p.cost>0&&['QB','RB','WR','TE'].includes(p.position))valuePool.push({...p,year,points:totals.get(p.id)||0});
  }
 }
 const dated=(a,b)=>a.year-b.year||a.week-b.week;
 const rank=(ps,sign)=>ps.slice().sort((a,b)=>sign*(a.points-b.points)||dated(a,b)||a.owner.localeCompare(b.owner)||a.name.localeCompare(b.name)).slice(0,10);
 const price=sign=>valuePool.slice().sort((a,b)=>sign*(a.points*b.cost-b.points*a.cost)||b.cost-a.cost||b.year-a.year||a.name.localeCompare(b.name)||a.owner.localeCompare(b.owner)).slice(0,10);
 return {top:rank(starters,-1),bottom:rank(starters,1),bench:rank(bench,-1),value:price(-1),busts:price(1),secondHigh:secondHigh.sort(dated),secondLow:secondLow.sort(dated)}
}

return {annual,timeline,details,returnsFor,season,yahoo,sleeper,rule,rules,assignLegalLineup,yahooOptimal,eligible,starter,role,positions,standings,odds,record,weekOf,day,sum,cents,normalize,check};})();