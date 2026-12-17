// Keep the historical ledger immutable. Only add completed NFL weeks after its cutoff.
const AuctionInsights=(()=>{
 const base=window.DD_LEDGER;
 const clubs='Cardinals Falcons Ravens Bills Panthers Bears Bengals Browns Cowboys Broncos Lions Packers Texans Colts Jaguars Chiefs Chargers Rams Raiders Dolphins Vikings Patriots Saints Giants Jets Eagles Steelers Seahawks 49ers Buccaneers Titans Commanders'.split(' ');
 const nick=Object.fromEntries(base.teams.map((k,i)=>[k,clubs[i]]));
 const skill=r=>!['K','DEF'].includes(r.pos)&&r.cost>0;
 const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
 const mean=(a,f)=>sum(a,f)/a.length;
 const cash=n=>'$'+n.toFixed(2).replace(/\.00$/,'');
 const ppd=r=>r.points/100/r.cost;
 const top=(a,f,low=false)=>{
   const v=(low?Math.min:Math.max)(...a.map(f));
   return a.filter(r=>Math.abs(f(r)-v)<1e-9);
 };
 function book(){
   const rows=base.records.map(([year,name,owner,cost,pos,club,college,points,own,id,key])=>({year,name,owner,cost,pos,club,college,points,own,id,key}));
   const picks=new Map(rows.filter(r=>r.id).map(r=>[r.id,r]));
   const starts=JSON.parse(JSON.stringify(base.starts));
   let through=14;
   for(const w of completedWeeks(18)){
     if(w<=14||w!==through+1||String(SL.data.season)!=='2026')continue;
     through=w;
     for(const r of SL.data.weeks[w]){
       if(!r.matchup_id)continue;
       const owner=identityAtWeek(r.roster_id,w).manager;
       (r.starters||[]).forEach((id,i)=>{
         id=String(id);if(id==='0')return;
         const points=Math.round(100*num(r.starters_points?.[i]??r.players_points?.[id]));
         const p=picks.get(id);
         if(p){p.points+=points;if(owner===p.owner)p.own+=points;}
         const team=SL.data.snapshots[w]?.players?.[id]?.team||SL.player(id)?.team||id;
         const t=({LA:'LAR',WSH:'WAS',JAC:'JAX'})[team]||team;
         if(starts[owner]&&nick[t])starts[owner][t]=(starts[owner][t]||0)+1;
       });
     }
   }
   return {rows,starts,through};
 }
 function facts(rows){
   const groups=new Map();
   for(const r of rows){
     if(!groups.has(r.key))groups.set(r.key,[]);
     groups.get(r.key).push(r);
   }
   const players=[...groups.values()].map(p=>{
     const costs=p.map(r=>r.cost),lo=Math.min(...costs),hi=Math.max(...costs);
     return {...p.at(-1),n:p.length,lo,hi,swing:hi-lo,avg:mean(p,r=>r.cost),value:mean(p,ppd),total:sum(p,r=>r.cost)};
   });
   const multi=players.filter(p=>p.n>=2),eligible=multi.filter(skill),paid=rows.filter(skill);
   const leader=(label,a,k,low,format)=>{
     const leaders=top(a,r=>r[k],low).sort((a,b)=>(b.n||0)-(a.n||0)||a.name.localeCompare(b.name));
     const p=leaders[0];
     return [label,p.name+(leaders.length>1?' + '+(leaders.length-1)+' tied':'')+' · '+format(p),leaders.length>1?leaders.map(q=>q.name+(q.n?' ('+q.n+' drafts)':' · '+q.year)).join(' / '):''];
   };
   return [
     leader('Highest average cost',multi,'avg',false,p=>cash(p.avg)),
     leader('Lowest average cost',eligible,'avg',true,p=>cash(p.avg)),
     leader('Biggest price swing',multi,'swing',false,p=>cash(p.swing)+' ('+cash(p.lo)+' to '+cash(p.hi)+')'),
     leader('Most expensive pick',rows,'cost',false,p=>cash(p.cost)+' · '+p.owner+', '+p.year),
     ['League average points per dollar',mean(paid,ppd).toFixed(2)+' pts/$ · '+paid.length.toLocaleString('en-US')+' player-seasons'],
     leader('Highest average points per dollar',eligible,'value',false,p=>p.value.toFixed(2)+' pts/$'),
     leader('Lowest average points per dollar',eligible,'value',true,p=>p.value.toFixed(2)+' pts/$'),
     ['Average player cost',cash(mean(rows,r=>r.cost))+' · '+rows.length.toLocaleString('en-US')+' picks'],
     leader('Best $1 season',paid.filter(r=>r.cost===1),'points',false,p=>(p.points/100).toFixed(2)+' starter pts · '+p.year),
     leader('Most career draft dollars',players,'total',false,p=>cash(p.total)+' over '+p.n+' drafts')
   ];
 }
 function wire(){
   const {rows,through}=book(),data=facts(rows);
   const items=data.map(([label,value])=>'<li><b>'+e(label)+'</b> '+e(value)+'</li>').join('');
   return `<section aria-label="Auction facts" class="draft-wire"><div class="wire-bar"><strong>Draft wire</strong><div class="wire-window"><div><ol>${items}</ol><ol aria-hidden="true">${items}</ol></div></div><button type="button" id="wire-toggle" aria-expanded="false" aria-controls="wire-list">All 10</button></div><div id="wire-list" hidden><ol>${data.map(([label,value,ties])=>`<li><b>${e(label)}</b>${e(value)}${ties?'<details><summary>All tied players</summary>'+e(ties)+'</details>':''}</li>`).join('')}</ol><p>2018 through 2026 Week ${through} · Includes keepers. Player averages require two drafts. Lowest average cost and points per dollar exclude K and DEF. Each player-season counts once, using all league starter points divided by price, including zero starts.</p></div></section>`;
 }
 function bind(){
   const btn=document.getElementById('wire-toggle'),list=document.getElementById('wire-list');
   btn.onclick=()=>{list.hidden=!list.hidden;btn.setAttribute('aria-expanded',String(!list.hidden));btn.textContent=list.hidden?'All 10':'Close'};
 }
 function tendencies(owner){
   const {rows,starts,through}=book(),picks=rows.filter(r=>r.owner===owner),paid=picks.filter(skill);
   const bucket=()=>Object.fromEntries(base.teams.map(k=>[k,0])),clubs=bucket(),schools={};
   for(const r of picks){
     if(r.club)clubs[r.club]++;
     if(r.college)schools[r.college]=(schools[r.college]||0)+1;
   }
   const edge=(obj,low=false)=>{
     const all=top(Object.entries(obj),r=>r[1],low);
     return [all.map(([k])=>nick[k]||k).join(' / '),all[0][1]];
   };
   const records=(a)=>[...new Set(top(a,r=>r[0]).map(([v,n,y])=>n+' · '+y))].join(' / ');
   const high=top(picks,r=>r.cost),claims=[...base.bids[owner]];
   for(const t of completedTransactions()){
     if(t.type!=='waiver'||!t.settings?.waiver_bid)continue;
     for(const [id,r] of Object.entries(t.adds||{})){
       if(SL.roster(r)&&managerFor(SL.roster(r))===owner)claims.push([Number(t.settings.waiver_bid),SL.fullName(id),2026]);
     }
   }
   const entry=(label,[value,n],unit='')=>`<div><small>${e(label)}</small><strong>${e(value)}</strong><b>${e(String(n))}${unit}</b></div>`;
   const played={...bucket(),...starts[owner]};
   return `<section class="scouting"><h3>Draft & lineup</h3><div class="scout-grid">
    ${entry('Average points per dollar',[mean(paid,r=>r.own/100/r.cost).toFixed(2)+' pts/$',paid.length],' picks')}
    ${entry('Most drafted college',edge(schools),' picks')}
    ${entry('Most started',edge(played),' starts')}${entry('Least started',edge(played,true),' starts')}
    ${entry('Most drafted',edge(clubs),' picks')}${entry('Least drafted',edge(clubs,true),' picks')}
    ${entry('Highest draft cost',[high.map(r=>r.name+' · '+r.year).join(' / '),cash(high[0].cost)])}
    ${entry('Highest recorded FAAB',[records(claims),cash(Math.max(...claims.map(r=>r[0])))])}
    </div><details><summary>How these numbers work</summary><p>2018–2026 · Starts through Week ${through}. Points per dollar averages each paid pick’s starter points for ${e(owner)} divided by cost, including zero starts. Keepers count as picks. K and DEF are excluded from value. Other teams’ starts and undrafted acquisitions earn no credit.</p><p>Franchise totals cover all 32 teams, including zeros, kickers and defenses. Drafts use the opening roster or nearest available week for Yahoo and draft metadata for Sleeper. Starts use weekly affiliations when available. College uses the last school before the NFL. FAAB uses winning claims with a recorded price.</p></details></section>`;
 }
 function refresh(owner){
   const el=modalContent.querySelector('.scouting');
   if(!el||!SL.data.league||!SL.getTransactions||SL.currentWeek()<15)return;
   Promise.allSettled(Array.from({length:Math.max(1,SL.currentWeek()-13)},(_,i)=>SL.getTransactions(i+14))).then(()=>{
     if(el.isConnected){const t=document.createElement('template');t.innerHTML=tendencies(owner);el.querySelector('.scout-grid').replaceWith(t.content.querySelector('.scout-grid'));}
   });
 }
 return {wire,bind,tendencies,refresh,book,facts};
})();
