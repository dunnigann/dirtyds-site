#!/usr/bin/env node
/* Offline checks and staging. Does not call a provider or write to production. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),pub=path.join(root,'public');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
for(const name of ['rulebook','engine','records','bridge'])require(path.join(pub,'assets/js',name+'.js'));
const {LeagueEngine:E,LeagueRecords:R,LeagueBridge:B}=globalThis;
const book=E.rules,year=book.current,active=E.rule(year),seed=y=>read(path.join(pub,'data/league',y+'.json'));
const [mode='check',file,input,out]=process.argv.slice(2);
function validate(y,r){
 assert(Number.isInteger(y)&&y>=1900);
 assert(['yahoo','sleeper','archive'].includes(r.provider));
 assert((r.provider==='yahoo'?/^\d+\.l\.\d+$/:/^\d+$/).test(r.key),'Set the provider league ID');
 assert(r.teamCount>1&&r.teamCount%2===0);
 const names=Object.values(r.owners);
 assert.equal(names.length,r.teamCount,'Manager map must cover every team');
 assert.equal(new Set(names).size,r.teamCount,'Duplicate manager');
 assert(names.every(n=>typeof n==='string'&&n.trim()===n&&n.length>0));
 assert(Object.keys(r.owners).every(id=>/^\d+$/.test(id)),'Use provider IDs, not display names');
 assert(Number.isInteger(r.playoffStart)&&r.playoffStart>1&&r.playoffStart<=18);
 assert(Number.isInteger(r.playoffTeams)&&r.playoffTeams>0&&r.playoffTeams<=r.teamCount);
 assert(r.slots.length&&r.slots.every(s=>[...E.positions,'FLEX','SUPER_FLEX','REC_FLEX','WRRB_FLEX'].includes(s)));
 assert(['snake','auction'].includes(r.draft)&&['addsTrades','addDrop'].includes(r.moveRule));
 assert(typeof r.faab==='boolean'&&typeof r.weeklyRanksIncludePostseason==='boolean');
 assert(Number.isInteger(r.benchConfirmedThrough)&&r.benchConfirmedThrough>=0&&r.benchConfirmedThrough<=18);
 assert(new RegExp('^'+y+'-\\d{2}-\\d{2}$').test(r.firstMonday)&&new Date(r.firstMonday).getUTCDay()===1,'Enter the Monday ending Week 1');
}
function check(){
 let total=0,trades=0,boards=0;
 const set=B.years.map(y=>{
  validate(y,E.rule(y));
  const raw=seed(y);assert.equal(raw.year,y);
  const s=B.verify(raw);
  assert.equal(s.rows.length,s.games.length*2);
  assert.equal(s.rows.reduce((n,x)=>n+x.pf-x.pa,0),0);
  const events=s.moves.filter(t=>t.type==='trade');
  for(const t of events)for(const o of new Set(t.legs.map(l=>l.to))){
   const b=E.returnsFor(s,t,o);assert.equal(b.later.length,new Set(b.later).size);
   for(const leg of b.receipts)for(const a of leg.starts){
    assert(s.managers[o].games.find(g=>g.week===a.week)?.st.some(p=>p.id===leg.leg.id&&p.points===a.points),'Wrong manager credited');
   }
  }
  for(const r of s.rows){
   assert.equal(r.own+r.other+r.adjust,r.pf);
   assert.equal(new Set(r.opt.map(p=>p.id)).size,r.opt.length);
   assert(!r.opt.some(p=>['IR','IR+','UNKNOWN','TAXI'].includes(r.players.find(q=>q.id===p.id).slot)));
   assert.equal(E.sum(r.opt,p=>p.points)+r.adjust,r.pf+r.unused);
   assert(r.unused>=0);
  }
  for(const id of s.appearances.keys()){
   const log=E.timeline(s,id).rows;
   assert.equal(E.sum(log,r=>r.starts),s.appearances.get(id).filter(x=>E.starter(x.player)).length)
  }
  if(s.through>=3){
   const w=Math.min(7,s.through-1,s.rule.playoffStart-2);
   const odds=E.odds(s,w);
   if(Object.keys(odds).length){
    assert.equal(Object.values(odds).reduce((n,v)=>n+v,0),1000*s.rule.playoffTeams);
    const truncated={...s,managers:Object.fromEntries(Object.entries(s.managers).map(([k,m])=>[k,{...m,games:m.games.filter(g=>g.week<=w)}]))};
    assert.deepEqual(E.odds(truncated,w),odds,'Future games leaked into historical forecast');
    assert.deepEqual(E.standings(truncated,w),E.standings(s,w),'Future games leaked into standings');
   }
  }
  if(s.rows.length){
   const wrong=structuredClone(raw);wrong.games[0].sides[0].score++;
   assert.throws(()=>B.verify(wrong,s),/Starter total mismatch/);
   const dup=structuredClone(raw);dup.games.push(dup.games[0]);
   assert.throws(()=>B.verify(dup,s),/Invalid matchup/);
   const short=structuredClone(raw);short.games=short.games.filter(g=>g.week!==s.through);
   assert.throws(()=>B.verify(short,s));
  }
  if(book.slug==='dirtyd'&&y===2026){
   const cmc=E.timeline(s,'4034',15);
   assert.equal(cmc.pick.owner,'Jack');
   assert.deepEqual(cmc.rows.map(r=>[r.owner,r.starts]),[['Jack',9],['Vinny',1],['Dan',4]]);
  }
  total+=s.games.length;trades+=events.length;
  console.log(y,s.games.length+' games',events.length+' trades',s.issues.join('; '));
  return s
 });
 for(const data of [set,...set.map(s=>[s])]){
  const stats=E.details(data);
  assert(stats.busts.concat(stats.value).every(p=>!p.keeper&&p.cost>0&&!['K','DEF'].includes(p.position)));
  for(const phase of ['regular','playoffs','both'])for(const rate of [true,false])for(const d of R.defs){
   const b=R.board(data,d,phase,rate);boards++;
   assert(!/NaN|Infinity|undefined/.test(JSON.stringify(b.card)));
   if(d.kind!=='ledger'&&phase!=='both')assert(b.rows.every(r=>r.games.every(x=>x.post===(phase==='playoffs'))));
   if(d.id==='waiver'&&data.every(s=>!s.rule.faab))assert.equal(b.rows.length,0);
  }
 }
 assert(R.defs.some(d=>d.title==='Our Guys'));
 console.log('Checked',total,'matchups,',trades,'deals and',boards,'record boards.');
}
function stage(){
 assert(file&&input&&out,'stage config.json normalized.json empty-output-directory');
 const {year:y,rule:r}=read(file);
 assert.equal(y,year+1,'Only stage the next season');
 validate(y,r);assert.equal(r.provider,active.provider);
 assert(!book.seasons[y]&&r.key!==active.key,'Do not reuse a league ID');
 const raw=read(input);assert.equal(raw.year,y);
 book.seasons[y]=r;
 const season=B.verify(raw);assert(!season.rows.some(g=>g.unknown),'Resolve unknown bench assignments before import');
 assert(raw.draft.length||!season.through);
 const target=path.resolve(out);assert(!fs.existsSync(target),'Choose a new staging directory');
 assert(!target.startsWith(pub+path.sep),'Stage outside public');
 fs.mkdirSync(target,{recursive:true});
 const write=(f,text)=>fs.writeFileSync(path.join(target,f),text,{flag:'wx'});
 write('rulebook.js','// Approved public identifiers only.\nglobalThis.LeagueRules='+JSON.stringify({...book,current:y},null,2)+';\n');
 write(y+'.json',JSON.stringify(raw));
 console.log('Validated and staged',y,'with',season.through,'completed weeks. Production unchanged.');
}
if(mode==='check')check();
else if(mode==='next'){
 const next=year+1;
 console.log(JSON.stringify({year:next,rule:{...active,key:'',firstMonday:'',owners:{},benchConfirmedThrough:0}},null,2))
}else if(mode==='stage')stage();
else if(mode==='sync'){
 assert(file,'Pass the path of the other league project');
 const shared=['assets/js/engine.js','assets/js/records.js','assets/js/bridge.js','assets/js/history-lab.js','assets/css/history-lab.css'];
 for(const p of shared)assert(fs.readFileSync(path.join(pub,p)).equals(fs.readFileSync(path.resolve(file,'public',p))),p+' is out of sync');
 console.log('Five shared files match.');
}else throw Error('Use check, next, stage, or sync.');

