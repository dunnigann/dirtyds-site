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
   const picks=new Map(rows.filter(r=>Number(r.year)===LeagueRules.current&&r.id).map(r=>[r.id,r]));
   const starts=JSON.parse(JSON.stringify(base.starts));
   const extra=[];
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
         if(starts[owner]&&nick[t]){
           starts[owner][t]=(starts[owner][t]||0)+1;
           const name=nick[id]?t+' D/ST':SL.data.snapshots[w]?.players?.[id]?.full_name||SL.fullName(id)||p?.name||id;
           extra.push({owner,club:t,row:[2026,w,name,points]});
         }
       });
     }
   }
   return {rows,starts,through,extra};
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
   return `<section aria-label="Auction facts" class="draft-wire"><div class="wire-bar"><strong>Draft wire</strong><div class="wire-window"><div><ol>${items}</ol><ol aria-hidden="true">${items}</ol></div></div><button type="button" id="wire-toggle" aria-expanded="false" aria-controls="wire-list">All 10</button></div><div id="wire-list" hidden><ol>${data.map(([label,value,ties])=>`<li><b>${e(label)}</b>${e(value)}${ties?'<details><summary>All tied players</summary>'+e(ties)+'</details>':''}</li>`).join('')}</ol><p>2018 through 2026 Week ${through} · Includes keepers. Player averages require two drafts. Lowest average cost and points per dollar exclude K and DEF. For each drafted season, divide the player’s starter points across all managers by the draft price. Average those results, counting zero starts as zero. Undrafted seasons are excluded. Manager profiles count only points earned in the drafter’s starting lineup.</p></div></section>`;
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
     return [all.map(([k])=>nick[k]||k).join(' / '),all[0][1],all.map(([k])=>k)];
   };
   const records=(a)=>[...new Set(top(a,r=>r[0]).map(([v,n,y])=>n+' · '+y))].join(' / ');
   const high=top(picks,r=>r.cost),claims=[...base.bids[owner]];
   for(const t of completedTransactions()){
     if(t.type!=='waiver'||!t.settings?.waiver_bid)continue;
     for(const [id,r] of Object.entries(t.adds||{})){
       if(SL.roster(r)&&managerFor(SL.roster(r))===owner)claims.push([Number(t.settings.waiver_bid),SL.fullName(id),2026]);
     }
   }
   const entry=(label,[value,n,keys],unit='',kind='')=>{
     const amount=e(String(n))+(unit&&n===1?unit.slice(0,-1):unit)+(keys?.length>1?' each':'');
     const content=`<small>${e(label)}</small><strong>${e(value)}</strong><b>${amount}</b>`;
     if(!kind)return `<div>${content}</div>`;
     return `<div class="scout-link"><button type="button" data-label="${e(label)}" data-kind="${kind}" data-keys="${e(JSON.stringify(keys))}">${content}</button></div>`;
   };
   const played={...bucket(),...starts[owner]};
   return `<section class="scouting"><h3>Draft & lineup</h3><div class="scout-grid">
    ${entry('Average points per dollar',[mean(paid,r=>r.own/100/r.cost).toFixed(2)+' pts/$',paid.length],' picks')}
    ${entry('Most drafted college',edge(schools),' picks','school')}
    ${entry('Most started',edge(played),' starts','start')}${entry('Least started',edge(played,true),' starts','start')}
    ${entry('Most drafted',edge(clubs),' picks','club')}${entry('Least drafted',edge(clubs,true),' picks','club')}
    ${entry('Highest draft cost',[high.map(r=>r.name+' · '+r.year).join(' / '),cash(high[0].cost)])}
    ${entry('Highest recorded FAAB',[records(claims),cash(Math.max(...claims.map(r=>r[0])))])}
    </div><details><summary>How these numbers work</summary><p>2018–2026 · Starts through Week ${through}. Points per dollar averages each paid pick’s starter points for ${e(owner)} divided by cost, including zero starts. Keepers count as picks. K and DEF are excluded from value. Other teams’ starts and undrafted acquisitions earn no credit.</p><p>Franchise totals cover all 32 teams, including zeros, kickers and defenses. Drafts use the opening roster or nearest available week for Yahoo and draft metadata for Sleeper. Starts use weekly affiliations when available. College uses the last school before the NFL. FAAB uses winning claims with a recorded price.</p></details></section>`;
 }
 // Keys come from the same leader calculation as the summary, including every tie.
 function connectDetails(el,owner){
   const grid=el.querySelector('.scout-grid'),method=el.querySelector('details');
   const modal=el.closest('#modal'),panel=document.createElement('div');
   panel.className='scout-detail';panel.hidden=true;el.append(panel);
   let trigger,priorTop=0,request=0;
   const count=(n,unit)=>n+' '+unit+(n===1?'':'s');
   const moneyPoints=n=>(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
   function back(restore=true){
     if(panel.hidden)return;
     request++;
     panel.hidden=true;panel.replaceChildren();grid.hidden=method.hidden=false;
     if(restore){modal.scrollTop=priorTop;trigger.focus({preventScroll:true});}
   }
   el.addEventListener('keydown',ev=>{
     if(!panel.hidden&&ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();back();}
   });
   el.closest('.lv-profile').querySelector('.lv-choices').addEventListener('click',ev=>{
     if(ev.target.closest('button')){back(false);modal.scrollTop=0;}
   });
   function draftList(rows){
     const keepers=new Set([...D.draftHistory.filter(r=>r.keeper),...K26.map(k=>({...k,year:2026}))]
       .filter(r=>r.owner===owner).map(r=>r.year+'|'+norm(r.player)));
     return '<ol class="pick-log">'+rows.sort((a,b)=>b.year-a.year||b.cost-a.cost||a.name.localeCompare(b.name)).map(r=>{
       const keeper=keepers.has(r.year+'|'+norm(r.name));
       return `<li><time>${r.year}</time><div><strong>${e(r.name)}</strong><small>${e([r.pos,r.club,keeper?'Keeper':'Auction'].filter(Boolean).join(' · '))}</small></div><b>${cash(r.cost)}</b></li>`;
     }).join('')+'</ol>';
   }
   function startList(rows){
     const players=new Map();
     for(const row of rows){
       if(!players.has(row[2]))players.set(row[2],[]);
       players.get(row[2]).push(row);
     }
     return '<div class="start-log">'+[...players].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0])).map(([name,games])=>{
       const points=sum(games,g=>g[3]);
       return `<details><summary><span><strong>${e(name)}</strong><small>${moneyPoints(points)} pts</small></span><b>${count(games.length,'start')}</b></summary><ol>${games.sort((a,b)=>b[0]-a[0]||b[1]-a[1]).map(([year,week,,score])=>`<li><span>${year} · Week ${week}</span><strong>${moneyPoints(score)} pts</strong></li>`).join('')}</ol></details>`;
     }).join('')+'</div>';
   }
   grid.addEventListener('click',ev=>{
     const button=ev.target.closest('button[data-kind]');if(!button)return;
     trigger=button;priorTop=modal.scrollTop;
     const {kind,keys,label}=button.dataset,all=JSON.parse(keys),snapshot=book();
     const isStart=kind==='start',unit=isStart?'start':'pick';
     const display=key=>kind==='school'?key:nick[key];
     grid.hidden=method.hidden=true;panel.hidden=false;
     panel.innerHTML=`<div class="log-nav"><button type="button" class="log-back">← Back</button><span>${e(label)}</span></div>
       ${all.length>1?`<label class="log-tie">Tied teams<select aria-label="Tied teams">${all.map(key=>`<option value="${e(key)}">${e(display(key))}</option>`).join('')}</select></label>`:''}
       <div class="log-body" aria-live="polite"></div>`;
     const body=panel.querySelector('.log-body'),selector=panel.querySelector('select');
     const backButton=panel.querySelector('.log-back');
     backButton.onclick=()=>back();
     async function draw(){
       const token=++request,key=selector?.value||all[0];
       const picks=snapshot.rows.filter(r=>r.owner===owner&&(kind==='school'?r.college:r.club)===key);
       const total=isStart?(snapshot.starts[owner][key]||0):picks.length;
       body.innerHTML=`<div class="log-title"><h4>${e(display(key))}</h4><b>${count(total,unit)}</b></div><div class="log-results"></div>`;
       const results=body.lastElementChild;
       if(!total){
         results.innerHTML=`<p class="log-empty">${e(owner)} has ${isStart?'no recorded starts':'no recorded draft picks'} for the ${e(display(key))} through 2026 Week ${snapshot.through}.</p>`;
         return;
       }
       if(!isStart){
         results.innerHTML=`<p>${cash(sum(picks,r=>r.cost))} spent · ${count(new Set(picks.map(r=>r.key)).size,'player')}</p>`+draftList(picks);
         return;
       }
       results.textContent='Loading weekly starts…';
       try{
         const history=await window.DIRTY_DS_ARCHIVE.startLog();
         if(token!==request||!el.isConnected)return;
         const games=[...(history[owner]?.[key]||[]),...snapshot.extra.filter(g=>g.owner===owner&&g.club===key).map(g=>g.row)];
         if(games.length!==total)throw new Error('Start total mismatch');
         results.innerHTML=`<p>${moneyPoints(sum(games,g=>g[3]))} pts · Select a player for weekly scores</p>`+startList(games);
       }catch{
         if(token===request){results.innerHTML='<p>Couldn’t load the full start history.</p><button type="button" class="log-back">Retry</button>';results.querySelector('button').onclick=draw;}
       }
     }
     if(selector)selector.onchange=draw;
     draw();modal.scrollTop=0;backButton.focus({preventScroll:true});
   });
 }
 function refresh(owner){
   const el=modalContent.querySelector('.scouting');
   if(!el)return;
   connectDetails(el,owner);
   if(!SL.data.league||!SL.getTransactions||SL.currentWeek()<15)return;
   Promise.allSettled(Array.from({length:Math.max(1,SL.currentWeek()-13)},(_,i)=>SL.getTransactions(i+14))).then(()=>{
     if(el.isConnected){const t=document.createElement('template');t.innerHTML=tendencies(owner);el.querySelector('.scout-grid>div:last-child').replaceWith(t.content.querySelector('.scout-grid>div:last-child'));}
   });
 }
 return {wire,bind,tendencies,refresh,book,facts};
})();
