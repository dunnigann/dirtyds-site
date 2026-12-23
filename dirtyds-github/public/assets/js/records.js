/* One definition supplies the leaderboard, tie handling, explanation and drill-down. */
globalThis.LeagueRecords=(()=>{
 const E=LeagueEngine,dd=E.rules.slug==='dirtyd',defs=[];
 const add=(id,title,label,kind='season',low=false)=>defs.push({id,title,label,kind,low});
 add('pf',dd?'Goat':'GOAT','Points scored');
 add('pa',dd?'SEC Schedule':'SEC','Points scored by opponents');
 add('diff',dd?'Fantasy GOD':'Fantasy God','Largest PF − PA');
 add('diff','Loser','Smallest PF − PA','season',true);
 add('eff','COTY','Mean weekly efficiency · actual ÷ best legal score');
 add('unused','Spectator Sport','Points gained by setting the best legal lineup');
 add('own','Our Guys','Starter points from players drafted by that manager');
 add('other','Moneyball','Starter points from players not drafted by that manager');
 add('kd','True Gambler','Kicker + defense starter points');
 add('against',"God's Favorite",'Points opponents left unused in a legal lineup');
 add('pf','Highest Scoring Week','Highest single team score','week');
 add('pf','Lowest Scoring Week','Lowest single team score','week',true);
 add('diff','Closest Matchup','Smallest margin of victory','margin',true);
 add('diff','Biggest Blowout','Largest margin of victory','margin');
 add('waiver',dd?'Cheapskate':'Nick Special',dd?'Paid waiver starter points per FAAB dollar':'Waiver starter points per FAAB dollar','ledger');
 add('moves','Waiver Wire Warrior',dd?'Recorded adds plus distinct trades':'Successful add/drop events','ledger');
 if(dd){
  add('price','Revolutionary','Most starter points per dollar spent','ledger');
  add('price','Troubled Times','Least starter points per dollar spent','ledger',true);
  add('bid','Largest Auction Purchase','Auction bids excluding keepers','ledger');
 }
 for(const pos of E.positions)for(const low of [false,true])add(pos,(low?(dd?'Least ':'Fewest '):'Most ')+pos+' Points'+(dd?' · Season':''),'Starter points at '+pos,'position',low);
 const fmt=(n,digits=2)=>n.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
 const score=n=>fmt(n/100);
 function qualifies(d,p,s,owner){
  if(d.id==='other'||d.id==='own')return (s.picks.get(p.id)?.owner===owner)===(d.id==='own');
  const pos=E.positions.includes(p.slot)?p.slot:p.position;
  return d.id==='kd'?['K','DEF'].includes(pos):d.kind==='position'?d.id===pos:true
 }
 function board(seasons,d,phase,rate){
  const rows=[],ledger=d.kind==='ledger',single=['margin','week'].includes(d.kind);
  const per=rate&&!single&&!ledger&&d.id!=='eff';
  for(const s of seasons){
   const year=s.year;
   for(const m of Object.values(s.managers)){
    const games=m.games.filter(x=>ledger||phase==='both'||x.post===(phase==='playoffs'));
    const owner=m.owner,team=m.team;
    function push(value,extra){if(Number.isFinite(value))rows.push({value,year,owner,team,games,s,m,...extra})}
    if(ledger){
     if(d.id==='bid'){for(const p of s.draft)if(p.owner===owner&&!p.keeper&&p.cost!=null)push(p.cost,{pick:p});continue}
     if(s.pending)continue;
     if(d.id==='moves')push(m.moves);
     if(d.id==='waiver'&&s.rule.faab&&m.faab)push(m.waiver/m.faab);
     if(d.id==='price'&&m.auction&&games.length)push(m.points/(m.auction+m.faab));
    }else if(single){
     for(const x of games)if(d.kind!=='margin'||x.diff>0)push(x[d.id],{game:x})
    }else if(games.length){
     if(['eff','unused','against'].includes(d.id)&&games.some(g=>d.id==='against'?g.oppUnknown:g.unknown))continue;
     push(E.sum(games,x=>x[d.id])/(per||d.id==='eff'?games.length:1))
    }
   }
  }
  rows.sort((a,b)=>(d.low?1:-1)*(a.value-b.value)||a.year-b.year||a.owner.localeCompare(b.owner));
  const format=v=>d.id==='eff'?fmt(v,1)+'%':d.id==='moves'?String(v):d.id==='bid'?'$'+v:score(v)+(per?' / game':'');
  const top=rows[0],ties=rows.filter(r=>Math.abs(r.value-top.value)<1e-7);
  const title=d.title,label=d.label+(ledger?' · full season':'');
  const who=r=>r.owner+(d.kind==='margin'?' over '+r.game.opp:'');
  const desc=r=>who(r)+' · '+r.year+(r.game?' · Week '+r.game.week:r.pick?' · '+r.pick.name:'');
  const g=top?.game;
  const detail=!top?(ledger?'No qualifying transactions.':'No verified games in this period.'):g?'Week '+g.week+' · '+(g.post?'Playoffs':'Regular season')+(d.kind==='margin'?' · '+score(g.pf)+' to '+score(g.pa):''):label+(per&&ties.length===1?' · '+top.games.length+(top.games.length===1?' game':' games'):'');
  const card=top?{title,owner:who(top),value:format(top.value),year:top.year,team:top.pick?.name||top.team,detail}: {title,owner:'',value:dd?'Unavailable':'—',detail};
  if(!top&&d.id==='waiver'&&seasons.every(s=>!s.rule.faab)){card.value='N/A';card.detail='FAAB was not used this season.'}
  if(ties.length>1){card.owner=ties.map(desc).join(' / ');card.team='';card.year=''}
  return {d,card,desc,format,rows,per,phase,label}
 }
 return {defs,board,fmt,score,qualifies};
})();

