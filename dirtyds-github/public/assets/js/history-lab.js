/* History pages are projections of the same checked league dataset. */
globalThis.LeagueLab=(()=>{
 'use strict';
 const E=LeagueEngine,B=LeagueBridge,R=LeagueRecords,{score,fmt}=R,dd=E.rules.slug==='dirtyd';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=n=>'<b class="lab-num">'+n+'</b>';
 const empty=text=>'<p class="lab-empty">'+esc(text)+'</p>';
 const line=(text,value,detail='')=>`<div class="lab-line"><span>${esc(text)}${detail?'<small>'+esc(detail)+'</small>':''}</span>${num(esc(value))}</div>`;
 const group=(label,body,open=false)=>`<details class="lab-item" ${open?'open':''}><summary>${label}</summary><div class="lab-inside">${body}</div></details>`;
 function dialog(title,info,html){
  document.querySelector('#league-dialog')?.close();
  const box=document.createElement('dialog');box.className='lab';box.id='league-dialog';box.setAttribute('aria-labelledby','league-title');
  box.innerHTML=`<header><h2 id="league-title">${esc(title)}</h2><button type="button" aria-label="Close" autofocus>×</button></header><div class="lab-body"><p>${esc(info)}</p>${html}</div>`;
  document.body.append(box);box.querySelector('button').onclick=()=>box.close();
  box.onclose=()=>box.remove();box.onclick=e=>{if(e.target===box)box.close()};
  box.showModal();return box
 }
 window.addEventListener('hashchange',()=>document.querySelector('#league-dialog')?.close());
 function status(set){
  const stale=set.filter(s=>B.warnings.has(s.year)),count=E.sum(set,s=>s.games.length);
  const summary=stale.length?'Saved results through Week '+stale[0].through:count.toLocaleString('en-US')+' final matchups';
  return `<details class="lab-check"><summary>${summary} · Data checks</summary><p>Starter totals, draft credit, eligible lineups and opponent scores are checked for each completed matchup. Byes are excluded. Discrepancies below compare the game log with the provider.</p>${set.map(s=>line(s.year+' · '+s.games.length+' games','W'+s.through,[s.rule.slots.join(' / '),'Playoffs from Week '+s.rule.playoffStart,s.rule.faab?'FAAB':'No FAAB',B.warnings.get(s.year),...s.issues,...(s.rows.some(x=>x.unknown)?['Unverified bench slots excluded from efficiency records.']:[])].filter(Boolean).join(' · '))).join('')}</details>`
 }
 const slots=p=>p.slot==='SUPER_FLEX'?'SF':p.slot==='UNKNOWN'?'Unverified':p.slot;
 function lineup(s,x){
  if(!x)return empty('No head-to-head lineup recorded for this week.');
  const list=ps=>ps.map(p=>{
   const pick=s.picks.get(p.id),link=s.ownership.get(p.id)?.findLast(l=>l.t.week<=x.week);
   const origin=link?.leg.to===x.owner?(link.t.type==='trade'?'Trade from '+link.leg.src:link.leg.waiver?'Waivers':'Added')+' · '+link.t.date:pick?.owner===x.owner?(pick.keeper?'Kept':'Drafted'):'';
   return line(slots(p)+'  ·  '+p.name,score(p.points),origin);
  }).join('');
  const rest=x.players.filter(p=>!E.starter(p));
  return '<h4>'+esc(x.owner)+' · '+score(x.pf)+' vs '+esc(x.opp)+' · '+score(x.pa)+'</h4>'+list(x.st)+(x.adjust?line('Commissioner adjustment',score(x.adjust)):'')+(rest.length?group('Bench & reserves',list(rest)):'')
 }
 const weekLabel=x=>'Week '+x.week+' · '+x.owner+' vs '+x.opp;
 function roster(s,owner,w){
  const x=s.managers[owner].games.find(g=>g.week===w);
  if(x)return lineup(s,x);
  const idle=s.idle?.find(r=>r.week===w&&r.owner===owner);
  if(!idle)return empty('No game or saved roster this week.');
  return '<h4>Roster only · No matchup</h4><p>These players do not count as starts, bench performances or team points this week.</p>'+idle.players.map(p=>line(p.name,p.position||'')).join('')
 }
 function performance(x,s,d){
  if(d.id==='against')x=s.managers[x.opp].games.find(g=>g.week===x.week);
  if(['against','eff','unused'].includes(d.id)){
   if(x.unknown)return empty('Bench information incomplete.');
   const diff=(a,b)=>a.filter(p=>!b.some(q=>q.id===p.id));
   const section=(t,ps)=>ps.length?'<h4>'+t+'</h4>'+ps.map(p=>line(slots(p)+' · '+p.name,score(p.points))).join(''):'';
   return line('Started',score(x.pf))+line('Best legal lineup',score(x.pf+x.unused))+line('Available gain',score(x.unused))+(!x.unused?'':section('Start instead',diff(x.opt,x.st))+section('Move to bench',diff(x.st,x.opt)))+group('Best lineup by slot',section('Starters',x.opt))
  }
  if(d.kind==='margin'||d.id==='diff')return lineup(s,x)+lineup(s,s.managers[x.opp].games.find(g=>g.week===x.week));
  if(d.id==='pa')return lineup(s,s.managers[x.opp].games.find(g=>g.week===x.week));
  if(d.id==='pf')return lineup(s,x);
  return x.st.filter(p=>R.qualifies(d,p,s,x.owner)).map(p=>line(p.name,score(p.points),s.picks.has(p.id)?'Drafted by '+s.picks.get(p.id).owner:'Undrafted')).join('')||empty('No qualifying starts.')
 }
 function evidence(b,r){
  const {d}=b,{m,s,owner}=r;
  if(r.pick)return line(r.pick.name,'$'+r.pick.cost,r.team);
  if(d.id==='moves')return m.events.map(t=>line(t.date,t.type,t.legs.filter(p=>p.to===owner||p.src===owner).map(p=>(p.to===owner?'+ ':'− ')+p.name).join(' · '))).join('')||empty('No moves.');
  if(d.id==='price')return line('Starter points',score(m.points))+line('Draft & keepers','$'+m.auction)+line('FAAB','$'+m.faab);
  if(d.id==='waiver')return line('Waiver starts',score(m.waiver),'$'+m.faab+' spent')+[...s.ownership.values()].flat().filter(x=>x.leg.to===owner&&x.leg.waiver&&(!dd||x.leg.cost)).map(x=>line(x.leg.name,score(E.sum(x.starts,g=>g.points)),'$'+x.leg.cost+' · '+x.t.date+' · '+x.starts.length+' starts')).join('');
  if(r.game)return performance(r.game,s,d);
  return r.games.map(x=>group(esc(weekLabel(x))+num(d.id==='eff'?fmt(x.eff,1)+'%':score(x[d.id])),performance(x,s,d))).join('')
 }
 function guide(){
  const body='<p>Season records compare one manager-season at a time. All-Time selects the best of those seasons. Per Game divides by games actually played, including only the selected period. A bye is never a zero.</p>'+
   '<p>Efficiency is the average of each week’s percentage, not a ratio of season totals. The best legal lineup fills as many slots as possible before maximizing points. It excludes IR and taxi players. A player in a flex spot earns points for their position.</p>'+
   '<p>Draft credit follows the original drafter. A traded player counts for Moneyball with the new manager. A waiver claim earns credit only until the player leaves. Ties share a rank.</p>'+
   R.defs.filter(d=>d.kind!=='position').map(d=>line(d.title,d.kind==='ledger'?'Full season':d.kind==='season'?'Season':'Game',d.label)).join('');
  dialog('How records work','Final matchups only · Scores use the league’s own scoring settings.',body)
 }
 function leaderboard(b){
  const {d,rows}=b;
  const info=b.label+(d.kind==='ledger'?'':' · '+({regular:'Regular season',playoffs:'Playoffs',both:'Regular season + playoffs'})[b.phase])+(b.per?' · per game':'');
  const box=dialog(d.title,info,rows.length?'':empty(b.card.detail));
  const body=box.querySelector('.lab-body');
  let rank=0;
  // Defer detailed rosters until opened, even for large all-time leaderboards.
  for(let i=0;i<rows.length;i++){
   const r=rows[i];if(!i||Math.abs(rows[i-1].value-r.value)>1e-7)rank=i+1;
   body.insertAdjacentHTML('beforeend',group(`<span><i>${rank}</i> ${esc(b.desc(r))}</span>${num(b.format(r.value))}`,''));
   const node=body.lastElementChild;
   node.ontoggle=()=>{if(node.open){node.lastElementChild.innerHTML=evidence(b,r);node.ontoggle=null}}
  }
 }
 function failed(root,error){
  console.warn('League history:',error.message);
  root.innerHTML=empty('Could not verify the requested season. '+error.message)+'<button type="button">Retry</button>';
  root.querySelector('button').onclick=()=>location.reload()
 }
 async function wall(root,scope,phase='regular',rate=false){
  if(!root)return;
  const token=root.loadToken={};root.dataset.grouped='true';
  root.innerHTML='<div class="lab" role="status">Checking results…</div>';
  try{
   const set=await B.get(scope);if(!root.isConnected||root.loadToken!==token)return;
   const boards=R.defs.map(d=>R.board(set,d,phase,rate)),groups={};
   for(const [i,b] of boards.entries()){
    const d=b.d,k=d.kind==='position'?'Position Records':dd?(['bid','price','waiver'].includes(d.id)?'Auction & value':['moves','own','other','eff','unused'].includes(d.id)?'Management':'Scoring'):d.kind==='ledger'?'Manager':d.kind==='season'?'Season Long':'Single Week';
    const c=b.card;
    const card=recordCard(dd?c:{...c,owner:esc(c.owner),team:esc(c.team),detail:esc(c.detail)});
    (groups[k]??=[]).push(card.replace('<article ',`<article data-board="${i}" tabindex="0" role="button" aria-haspopup="dialog" `))
   }
   const grouped=Object.entries(groups).map(([k,items])=>{
    const grid='<div class="record-grid">'+items.join('')+'</div>';
    return dd?`<details class="record-category" open><summary>${k}</summary>${grid}</details>`:`<div><div class="award-group-title">${k}</div>${grid}</div>`
   }).join('');
   root.innerHTML=`<div class="lab lab-meta"><button data-glossary type="button">How records work</button>${status(set)}</div>`+(dd?grouped:'<div class="award-groups">'+grouped+'</div>');
   root.querySelector('[data-glossary]').onclick=guide;
   for(const card of root.querySelectorAll('[data-board]')){
    card.onclick=()=>leaderboard(boards[card.dataset.board]);
    card.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();card.click()}}
   }
   if(root.id==='embeddedAwards'){
    const c=boards.find(b=>b.d.id==='eff').card;
    document.querySelector('#embedded-eff').textContent=c.value;document.querySelector('#embedded-manager').textContent=c.owner;
   }
  }catch(e){if(root.loadToken===token)failed(root,e)}
 }


 const state={year:B.current,week:0,tab:'Standings',filter:'all',query:'',manager:'all'};
 const select=(id,label,values,chosen,format=String)=>`<label>${label}<select data-control="${id}">${values.map(v=>`<option value="${esc(v)}" ${v==chosen?'selected':''}>${esc(format(v))}</option>`).join('')}</select></label>`;
 function ranking(s,w){
  const order=(title,list)=>list?.length?'<section><h3>'+title+'</h3>'+list.map((n,i)=>line((i+1)+' · '+n,s.teams[n]||'')).join('')+'</section>':'';
  const html=order('Analyst',s.rank?.[w])+order('Jack',s.jack?.[w]);
  return html?'<div class="lab-two">'+html+'</div>':empty('No published rankings saved for this week.')
 }
 function games(s,w){
  return '<div class="lab-two">'+s.games.filter(g=>g.week===w).map(({sides:[x,y]})=>group(`<span>${esc(x.owner)} vs ${esc(y.owner)}</span>${num(score(x.pf)+' – '+score(y.pf))}`,lineup(s,x)+lineup(s,y))).join('')+'</div>'
 }
 const moves=(s,w)=>s.moves.filter(t=>t.week===w).reverse().map(t=>group(esc(t.date)+' · '+esc(t.type)+num(esc([...new Set(t.legs.map(l=>l.to||l.src))].join(' / '))),t.legs.map(l=>line(l.name,(l.src?l.src+' → ':'')+(l.to||'Released'),l.cost?'$'+l.cost:'')).join(''))).join('')||empty('No recorded moves that week.');
 async function clock(root,s){
  if(!s.through){root.innerHTML=empty('No final games yet.');return}
  const w=state.week=Math.min(state.week||s.through,s.through);
  root.innerHTML=`<div class="lab-bar">${select('year','Season',B.years,s.year)}
   <div class="lab-step"><button data-step="-1" aria-label="Previous week" ${w===1?'disabled':''}>‹</button>${select('week','Through',Array.from({length:s.through},(_,i)=>i+1),w,v=>'Week '+v)}<button data-step="1" aria-label="Next week" ${w===s.through?'disabled':''}>›</button></div>
   <div class="lab-tabs">${['Standings','Matchups','Power Rankings','Transactions'].map(k=>`<button data-tab="${k}" aria-pressed="${k===state.tab}">${k}</button>`).join('')}</div></div>
   <div class="lab-meta"><h2>${s.year} · Week ${w}</h2><span>${w>=s.rule.playoffStart?'Playoffs · Round '+(w-s.rule.playoffStart+1):'Regular season'} · Final</span></div><div id="lab-view" aria-live="polite"></div>${status([s])}`;
  const view=root.querySelector('#lab-view');
  const draw=()=>clock(root,s);
  root.querySelector('[data-control=year]').onchange=e=>{state.year=+e.target.value;state.week=0;loadPage(root,false)};
  root.querySelector('[data-control=week]').onchange=e=>{state.week=+e.target.value;draw();root.querySelector('[data-control=week]').focus()};
  root.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{state.week+=Number(b.dataset.step);draw();root.querySelector('[data-step="'+b.dataset.step+'"]').focus()});
  root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{state.tab=b.dataset.tab;draw();root.querySelector('[aria-pressed=true]').focus()});
  if(state.tab==='Power Rankings'){
   view.textContent='Checking published editions…';await B.rankings(s);view.innerHTML=ranking(s,w);return
  }
  if(state.tab==='Transactions'){view.innerHTML=moves(s,w);return}
  if(state.tab==='Matchups'){view.innerHTML=games(s,w);return}
  const table=E.standings(s,w),odds=E.odds(s,w),forecast=Object.keys(odds).length>0;
  view.innerHTML=`<p>${w>=s.rule.playoffStart?'Final regular-season standings. ':''}Select a manager for that week’s lineup.${forecast?' Playoff odds are estimates reconstructed from scores through Week '+w+' and the remaining schedule (1,000 simulations).':''}</p>
   <div class="lab-table"><div class="lab-row"><span>Manager</span><span>Record</span><span>PF</span><span>PA</span><span>${forecast?'Playoffs':w>=s.rule.playoffStart?'Week '+w:'Cut'}</span></div>
   ${table.map((t,i)=>{
    const x=s.managers[t.owner].games.find(r=>r.week===w);
    const result=forecast?fmt(odds[t.owner]/10,1)+'%':w>=s.rule.playoffStart?(x?(x.diff>0?'W':x.diff<0?'L':'T')+' '+score(x.pf):'No game'):i<s.rule.playoffTeams?'In':'Out';
    return `<button data-team="${i}" class="lab-row ${i===s.rule.playoffTeams?'lab-cut':''}"><span><i>${i+1}</i> <strong>${esc(t.owner)}</strong><small>${esc(t.team)}</small></span><span>${E.record(t.w,t.l,t.t)}</span><span>${score(t.pf)}</span><span>${score(t.pa)}</span>${num(result)}</button>`
   }).join('')}</div>`;
  view.querySelectorAll('[data-team]').forEach(b=>b.onclick=()=>{
   const t=table[b.dataset.team];
   dialog(t.owner+' · Week '+w,t.team+' · '+s.year,roster(s,t.owner,w))
  })
 }
 function trade(set,idx){
  const {s,t}=set[idx],owners=[...new Set(t.legs.map(p=>p.to).filter(Boolean))];
  const jump=(tx,label)=>{
   const i=set.findIndex(a=>a.t===tx);
   return i<0?'':`<button data-jump="${i}">${esc(label)} <span aria-hidden="true">›</span></button>`
  };
  const html=owners.map(owner=>{
   const branch=E.returnsFor(s,t,owner);
   return `<section><h3>${esc(owner)} received</h3>${branch.receipts.map(({leg,points,starts,before,after,pick})=>{
    const timeline=E.timeline(s,leg.id).rows.map(stint=>line(stint.owner,score(stint.points),'W'+stint.first+(stint.first!==stint.last?'–'+stint.last:'')+' · '+stint.starts+' starts · '+stint.bench+' bench')).join('');
    const origin=before?.type==='trade'?jump(before,'Previous deal · '+before.date):'';
    const next=after?.type==='trade'?jump(after,'Traded to '+after.legs.find(p=>p.id===leg.id)?.to+' · '+after.date):after?'<small>Released · '+esc(after.date)+'</small>':'';
    const draft=pick?'Drafted by '+pick.owner+(pick.cost?' · $'+pick.cost:pick.pick?' · #'+pick.pick:''):'Undrafted';
    return `<div class="lab-asset">${line(leg.name,score(points),draft)}${group(starts.length+(starts.length===1?' start':' starts'),starts.map(x=>line('Week '+x.week,score(x.points))).join('')||empty('No starts for '+owner+' on this stint.'))}${group('Season history',timeline||empty('No recorded appearances.'))}${origin}${next}</div>`
   }).join('')}${line('Direct points',score(branch.direct))}${branch.later.length?line('Later packages',score(branch.downstream))+branch.later.map(l=>jump(l,'Return · '+l.date)).join(''):''}</section>`
  }).join('');
  const box=dialog(owners.join(' ↔ '),t.date+' · '+(t.week?'Week '+t.week:'Preseason')+' · Starter points through Week '+s.through,'<div class="lab-two">'+html+'</div><p>Direct points cover each player’s stint until the next move. Later packages count the full return from each linked deal once for that manager, including bundled players. Picks and cash are not scored.</p>'+(s.rule.provider==='archive'?'<p>Archive trades between the same managers on the same date are grouped together.</p>':''));
  box.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>trade(set,+b.dataset.jump))
 }
 function trees(root,data){
  const set=data.flatMap(s=>s.moves.filter(t=>t.type==='trade').map(t=>({s,t}))).sort((a,b)=>b.t.date.localeCompare(a.t.date));
  const owners=[...new Set(set.flatMap(({t})=>t.legs.map(l=>l.to).filter(Boolean)))].sort();
  root.innerHTML=`<div class="lab-bar">${select('filter','Season',['all',...B.years],state.filter,v=>v==='all'?'All seasons':v)}${select('manager','Manager',['all',...owners],state.manager,v=>v==='all'?'All managers':v)}<label>Player<input type="search" placeholder="Search players" value="${esc(state.query)}"></label></div><div id="lab-list" aria-live="polite"></div>${status(data)}`;
  const list=root.querySelector('#lab-list');
  function draw(){
   const hits=[];
   for(const [i,{s,t}] of set.entries()){
    const owners=[...new Set(t.legs.map(l=>l.to).filter(Boolean))];
    if(state.filter!=='all'&&s.year!=state.filter||state.manager!=='all'&&!owners.includes(state.manager)||!t.legs.some(l=>E.normalize(l.name).includes(E.normalize(state.query))))continue;
    const labels=owners.map(o=>{
     const b=E.returnsFor(s,t,o);
     return line(o,score(b.direct),b.receipts.map(x=>x.leg.name).join(' · '))
    }).join('');
    hits.push(`<button data-trade="${i}"><span class="lab-meta"><strong>${esc(t.date)} · ${t.week?'W'+t.week:'Preseason'}</strong><b>View tree <span aria-hidden="true">›</span></b></span>${labels}</button>`)
   }
   list.innerHTML=hits.length?`<p>${hits.length} ${hits.length===1?'trade':'trades'} · Starter points for the receiving manager. Open a deal to follow each player.</p><div class="lab-two">${hits.join('')}</div>`:empty('No trades match these filters.');
   list.querySelectorAll('[data-trade]').forEach(b=>b.onclick=()=>trade(set,+b.dataset.trade))
  }
  root.querySelectorAll('select').forEach(a=>a.onchange=()=>{state[a.dataset.control]=a.value;draw()});
  root.querySelector('input').oninput=e=>{state.query=e.target.value;draw()};draw()
 }
 async function loadPage(root,isTrade){
  const token=root.token={};root.textContent='Loading checked results…';
  try{
   const data=await B.get(isTrade?'all':state.year);
   if(root.isConnected&&root.token===token)await(isTrade?trees(root,data):clock(root,data[0]))
  }catch(e){failed(root,e)}
 }
 function mount(page){
  const isTrade=page==='tradeTrees',title=isTrade?'Trade Trees':'Time Machine';
  app.innerHTML=`<div class="page">${dd?pageHeading(title):pageHeader(title)}<section class="section"><div class="wrap lab" id="lab-main"></div></section></div>`;
  return loadPage(document.querySelector('#lab-main'),isTrade)
 }
 function shortcut(week){
  const name=week?'Time Machine':'Trade Trees',page=week?'timeMachine':'tradeTrees';
  return `<div class="wrap lab lab-shortcut"><a href="#${page}" ${week?'data-rewind="'+Number(week)+'"':''}>${name} <span aria-hidden="true">›</span></a></div>`
 }
 document.addEventListener('click',e=>{
  const link=e.target.closest?.('[data-rewind]');
  if(link){state.year=B.current;state.week=+link.dataset.rewind;state.tab='Standings'}
 });
 function enrich(stats,verified){
  Object.assign(stats,E.details(verified));
  for(const s of verified){
   const row=stats.coverage.find(c=>c.year===s.year);
   if(!row)continue;
   if(dd)Object.assign(row,{lastWeek:s.through,matchupWeeks:s.through,lineupWeeks:s.through,lineupGaps:[],benchConfirmations:{},benchGaps:[...new Set(s.rows.filter(x=>x.unknown).map(x=>x.week))],draftAvailable:!!s.draft.length});
   else Object.assign(row,{lastMatchWeek:s.through,lastLineupWeek:s.through,lineupGaps:[]});
  }
 }
 return {wall,mount,shortcut,enrich}
})();
