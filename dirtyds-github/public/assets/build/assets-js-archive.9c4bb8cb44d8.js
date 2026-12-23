/* ALL SEASONS */
function renderSeasons(){
  app.innerHTML=liveLoading('All Seasons');
  ensureLive().then(drawSeasons).catch(()=>drawSeasons(false));
}
function drawSeasons(hasLive=true){
  if(currentPage!=='seasons')return;
  if(!hasLive && seasonYear===2026) seasonYear=2025;
  const st=hasLive?liveStandings():[],lead=st[0];
  app.innerHTML=`<div class="page">${pageHeading('All Seasons')}<section class="section"><div class="wrap">${heading('SEASON ARCHIVE','Choose a year.','')}<div class="season-grid"><button class="season-card live ${seasonYear===2026?'selected':''}" data-season-year="2026"><div class="season-status">LIVE</div><div class="season-year">2026</div><h3>${e(lead?.team||'Sleeper season')}</h3><p>${lead?`${e(lead.manager)} · ${rosterRecord(lead.r)} current leader`:'Current season'}</p></button>${years.map(y=>{const c=D.champions.find(x=>Number(x.year)===y);return `<button class="season-card live ${seasonYear===y?'selected':''}" data-season-year="${y}"><div class="season-status">Complete</div><div class="season-year">${y}</div><h3>${e(c?.owner||'')} · ${e(c?.team||'')}</h3><p>${e(c?.record||'')} regular season · champion</p></button>`;}).join('')}</div><div id="seasonDetail"></div></div></section></div>`;
  document.querySelectorAll('[data-season-year]').forEach(b=>b.onclick=async()=>{seasonYear=Number(b.dataset.seasonYear);syncRoute();if(seasonYear!==2026)await ensureArchive({years:[seasonYear]});if(currentPage!=='seasons')return;drawSeasonDetail();document.getElementById('seasonDetail').scrollIntoView({behavior:'smooth',block:'start'});});drawSeasonDetail();
}
function historicalStandingsTable(y){
  const rows=H.standings?.[String(y)]||[];
  return `<div class="dd-table-wrap"><table class="dd-table"><thead><tr><th>#</th><th>Manager / Team</th><th>W–L</th><th>PF</th><th>PA</th><th>Diff</th></tr></thead><tbody>${rows.map(x=>`<tr><td><strong>${x.rank}</strong></td><td><strong>${e(x.owner)}</strong><small>${e(x.team)}</small></td><td>${x.w}–${x.l}${x.t?`–${x.t}`:''}</td><td>${fmt(x.pf)}</td><td>${fmt(x.pa)}</td><td>${fmt(num(x.pf)-num(x.pa))}</td></tr>`).join('')}</tbody></table></div>`;
}
function drawSeasonDetail(){
  const root=document.getElementById('seasonDetail');if(!root)return;
  document.querySelectorAll('[data-season-year]').forEach(b=>b.classList.toggle('selected',Number(b.dataset.seasonYear)===seasonYear));
  if(seasonYear===2026){
    const st=liveStandings();root.innerHTML=`<div class="dd-preview" style="margin:32px 0 20px"><div class="dd-year-label">2026 season file · live</div><h2 style="margin:5px 0">${e(SL.data.league?.name||"Dirty D's")}</h2><p style="margin:0">Week ${SL.currentWeek()}</p></div><div class="z-standings-shell"><table class="z-standings"><thead><tr><th>#</th><th>Manager / Team</th><th>Record</th><th>PF</th><th>PA</th></tr></thead><tbody>${st.map((x,i)=>`<tr><td>${i+1}</td><td><strong>${e(x.manager)}</strong><small style="display:block">${e(x.team)}</small></td><td>${rosterRecord(x.r)}</td><td>${fmt(rosterPF(x.r))}</td><td>${fmt(rosterPA(x.r))}</td></tr>`).join('')}</tbody></table></div>`;return;
  }
  const c=D.champions.find(x=>Number(x.year)===seasonYear),games=Object.values(H.matchups?.[String(seasonYear)]||{}).flat(),high=games.flatMap(g=>[g.a,g.b]).sort((a,b)=>num(b.score)-num(a.score))[0];
  root.innerHTML=`<div class="dd-preview" style="margin:32px 0 20px"><div class="dd-year-label">${seasonYear} season file</div><h2 style="margin:5px 0">${e(c?.team||'')}</h2><p style="margin:0">${e(c?.owner||'')} · Champion · ${e(c?.record||'')} regular season.</p><div class="dd-stat-row"><div><strong>${games.length}</strong><small>Known matchups</small></div><div><strong>${high?fmt(high.score):'—'}</strong><small>Highest archived week · ${e(high?.owner||'')}</small></div></div></div>${heading('REGULAR SEASON','The standings.','')}${historicalStandingsTable(seasonYear)}`;
}

function seasonRows(year){
  if(year===2026){
    const end=Math.min(Math.max(...completedWeeks(),0),num(SL?.data?.league?.settings?.playoff_week_start||15)-1);
    return liveTeams().map(x=>{const r=recordAt(x.r.roster_id,end);return {year:2026,owner:x.manager,team:x.team,pf:r.pf,pa:r.pa,w:r.w,l:r.l,t:r.t,rosterId:x.r.roster_id};});
  }
  return H.standings?.[String(year)]||[];
}
function seasonDraft(year){return year===2026?liveDraftRows():(D.draftHistory||[]).filter(x=>x.year===year);}
function seasonPlayerRows(year){
  if(year===2026){
    const out=new Map();
    for(const week of completedWeeks())for(const p of weeklyStarterRows(week)){
      const key=p.owner+':'+p.id;
      if(!out.has(key))out.set(key,{year,owner:p.owner,id:p.id,player:p.name,position:p.position,slot:p.slot,points:0,starts:0,lastWeek:week});
      const row=out.get(key);row.points+=num(p.points);row.starts++;row.lastWeek=week;
    }
    return [...out.values()];
  }
  return (H.players||[]).flatMap(p=>(p.seasons||[]).filter(s=>s.year===year&&s.starts).map(s=>({...s,player:p.name,position:p.position})));
}
// Three independent filters. Existing scope buttons supply both themes and wrapping.
const recordFilters=(()=>{
 let phase='regular',rate=false;
 const periods=[['regular','Regular Season Only'],['playoffs','Playoffs Only'],['both','Both Included']];
 function markup(style){
  const group=(key,label,items,selected)=>`<div class="${style}" role="group" aria-label="${label}">${items.map(([value,text])=>`<button type="button" data-split="${key}" value="${value}" class="${value===selected?'active':''}" aria-pressed="${value===selected}">${text}</button>`).join('')}</div>`;
  return `<div style="display:flex;align-items:center;flex-wrap:wrap;gap:10px 24px;margin-bottom:20px">${group('period','Games included',periods,phase)}${group('rate','Scoring basis',[['sum','Total'],['avg','Per Game']],rate?'avg':'sum')}</div>`;
 }
 function bind(root,draw){
  for(const b of root.querySelectorAll('[data-split]'))b.onclick=()=>{
   if(b.dataset.split==='period')phase=b.value;else rate=b.value==='avg';
   for(const other of b.parentElement.querySelectorAll('button')){
    other.classList.toggle('active',other===b);
    other.setAttribute('aria-pressed',String(other===b));
   }
   draw();
  };
 }
 return {markup,bind,get phase(){return phase},get rate(){return rate}};
})();

// A phase changes game production, not the season's auction or transaction ledger.
function drawRecords(){
  LeagueLab.wall(document.getElementById('recordWall'),recordYear,recordFilters.phase,recordFilters.rate);
  document.querySelectorAll('[data-record-year]').forEach(b=>{b.classList.toggle('active',b.dataset.recordYear===recordYear);b.setAttribute('aria-pressed',String(b.dataset.recordYear===recordYear));});
}
function h2hWithCurrent(scope){
  const source=H.h2h?.[scope]||{},out={};
  for(const [a,opp] of Object.entries(source)){out[a]={};for(const [b,v] of Object.entries(opp))out[a][b]={...v};}
  for(const w of completedWeeks()){
    const playoff=w>=num(SL?.data?.league?.settings?.playoff_week_start||15);
    if(scope==='regular'&&playoff||scope==='playoffs'&&!playoff)continue;
    for(const [a,b] of matchupGroups(w)){
    const aa=managerFor(SL.roster(a.roster_id)),bb=managerFor(SL.roster(b.roster_id));
    if(!out[aa]||!out[bb])continue;
    for(const [me,other] of [[a,b],[b,a]]){
      const m=managerFor(SL.roster(me.roster_id)),o=managerFor(SL.roster(other.roster_id));
      const v=out[m][o]??={w:0,l:0,t:0,gp:0,pf:0,pa:0};v.gp++;v.pf+=num(me.points);v.pa+=num(other.points);
      if(num(me.points)>num(other.points))v.w++;else if(num(me.points)<num(other.points))v.l++;else v.t++;
    }
    }
  }
  return out;
}

/* HISTORY */
function auctionRecordCards(){
  const avg=Object.entries(H.auction?.averageBids||{}).filter(([,x])=>x.count).sort((a,b)=>num(b[1].average)-num(a[1].average));
  const spend=Object.entries(H.auction?.keeperSpend||{}).sort((a,b)=>num(b[1])-num(a[1]));
  const high=H.auction?.highest?.[0];
  return [
    high&&{title:'Largest Auction Purchase',value:dollar(high.cost),owner:high.owner,team:high.player,year:high.year},
    avg[0]&&{title:'Highest Average Auction Bid',value:dollar(avg[0][1].average),owner:avg[0][0],detail:`${avg[0][1].count} purchases`},
    avg.at(-1)&&{title:'Lowest Average Auction Bid',value:dollar(avg.at(-1)[1].average),owner:avg.at(-1)[0],detail:`${avg.at(-1)[1].count} purchases`},
    spend[0]&&{title:'Most Historical Keeper Spend',value:dollar(spend[0][1]),owner:spend[0][0]}
  ].filter(Boolean);
}
function renderHistory(){
  app.innerHTML=`<div class="page"><section class="history-hall"><div class="wrap"><h1>Hall of Fame</h1><div class="hall-banners">${D.champions.map(hallBanner).join('')}</div></div></section><section class="section"><div class="wrap">${heading('THE PODIUM','Champions, runners-up & third.')}<div class="dd-table-wrap"><table class="dd-table"><thead><tr><th>Season</th><th>Champion</th><th>Runner-up</th><th>Third</th></tr></thead><tbody>${(D.podium||[]).map(x=>`<tr><td><strong>${x.year}</strong></td><td><strong>🥇 ${e(x.gold)}</strong><small>${e(x.goldTeam)}</small></td><td>🥈 ${e(x.silver)}<small>${e(x.silverTeam)}</small></td><td>🥉 ${e(x.bronze)}<small>${e(x.bronzeTeam)}</small></td></tr>`).join('')}</tbody></table></div></div></section><section class="section alt"><div class="wrap">${heading('HEAD TO HEAD','Who owns whom?')}<div class="dd-season-bar">${[['all','All Games'],['regular','Regular'],['playoffs','Playoffs']].map(([k,v])=>`<button data-h2h="${k}" class="${h2hScope===k?'active':''}">${v}</button>`).join('')}</div><div id="h2h"></div></div></section></div>`;
  wireBanners();
  historyExtras();
  document.querySelectorAll('[data-h2h]').forEach(b=>b.onclick=()=>{h2hScope=b.dataset.h2h;syncRoute();document.querySelectorAll('[data-h2h]').forEach(x=>x.classList.toggle('active',x===b));drawH2H();});drawH2H();
  ensureLive().then(()=>{if(currentPage==='history'){drawH2H();return refreshTradeGrid();}}).catch(()=>{});
}
function drawH2H(){
  const root=document.getElementById('h2h');if(!root)return;const data=h2hWithCurrent(h2hScope),order=D.ownerOrder||[];
  root.innerHTML=`<div class="matrix-shell"><table class="matrix"><thead><tr><th>Manager</th>${order.map(o=>`<th>${e(o)}</th>`).join('')}</tr></thead><tbody>${order.map(a=>`<tr><td>${e(a)}</td>${order.map(b=>{if(a===b)return'<td class="diagonal">—</td>';const v=data[a]?.[b];return v?.gp?`<td class="${v.w>v.l?'positive':v.w<v.l?'negative':'even'}">${v.w}–${v.l}${v.t?`–${v.t}`:''}</td>`:'<td>—</td>';}).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function liveIdForName(name){
  const draft=currentAuctionByName(name);if(draft)return draft.id;
  return Object.keys(SL?.data?.players||{}).find(id=>norm(SL.fullName(id))===norm(name));
}
function uniquePlayerYears(entries){
  const byYear=new Map();
  for(const entry of entries){
    const key=Number(entry.year),old=byYear.get(key);
    if(!old||entry.type==='Keeper'&&old.type!=='Keeper')byYear.set(key,entry);
  }
  return [...byYear.values()].sort((a,b)=>b.year-a.year);
}
function livePlayerHistory(id){
  const byManager=new Map(),unknownBench=new Set(),active=SL.currentWeek(),year=Number(SL.data.season)||2026;
  if(id){
    id=String(id);
    for(const week of new Set([...completedWeeks(active),active])){
      for(const row of SL.data.weeks[week]||[]){
        const starter=starterEntries(row,week).find(p=>p.id===id);
        const {benchIds,unknownIds}=starter?{}:weeklyBenchSlots(row,week);
        const bench=benchIds?.includes(id),unknown=unknownIds?.includes(id);
        if(!starter&&!bench&&!unknown)continue;
        if(!weekComplete(week)){
          const points=starter?.points??scoreFor(row,id);
          const nflTeam=SL.data.snapshots?.[week]?.players?.[id]?.team||SL.player(id).team;
          const game=(SL.data.nflGames?.[week]||[]).find(g=>g.a===nflTeam||g.b===nflTeam);
          if(!(Number.isFinite(points)&&points!==0)&&!game?.completed&&game?.state!=='in'&&game?.state!=='post')continue;
        }
        if(unknown){unknownBench.add(week);continue;}
        const {manager:owner,team}=identityAtWeek(row.roster_id,week);
        const entry=byManager.get(owner)||{year,owner,starts:0,benchApps:0,points:0};
        entry.team=team;entry.lastWeek=week;
        if(starter){entry.starts++;entry.points+=num(starter.points);}
        else entry.benchApps++;
        byManager.set(owner,entry);
        break;
      }
    }
  }
  const rows=[...byManager.values()].sort((a,b)=>b.lastWeek-a.lastWeek||a.owner.localeCompare(b.owner));
  return {rows,unknownBench:[...unknownBench],starts:rows.reduce((n,x)=>n+x.starts,0),points:rows.reduce((n,x)=>n+x.points,0)};
}
function rosterHistoryRow(x){
  const label=x.owner&&x.team&&x.owner!==x.team?`${x.owner} · ${x.team}`:x.owner||x.team;
  return `<div class="dd-history-row"><strong>${x.year}</strong><span>${e(label)}<br><small>${x.starts} ${x.starts===1?'start':'starts'} · ${x.benchApps} bench</small></span><b>${fmt(x.points,1)} pts</b></div>`;
}
function liveRosterHistoryHtml(live){
  const missing=live.unknownBench;
  return live.rows.map(rosterHistoryRow).join('')+(missing.length?`<p class="dd-modal-caption">Bench counts exclude unverified slots in ${missing.length===1?'Week':'Weeks'} ${missing.join(', ')}.</p>`:'');
}
function openLivePlayerHistory(){
  return backdrop.hidden?null:modalContent.querySelector('[data-player-roster-history]');
}
function refreshPlayerHistory(target){
  if(!target?.isConnected||target!==openLivePlayerHistory())return;
  const live=livePlayerHistory(target.dataset.playerRosterHistory);
  const html=liveRosterHistoryHtml(live);
  if(target.innerHTML!==html)target.innerHTML=html;
  modalContent.querySelector('[data-player-career-starts]').textContent=num(target.dataset.archiveStarts)+live.starts;
  modalContent.querySelector('[data-player-career-points]').textContent=fmt(num(target.dataset.archivePoints)+live.points,1);
  modalContent.querySelector('[data-player-history-empty]').hidden=!!(html||target.dataset.hasArchive==='true');
}
function playerProfile(name,id){
  const historical=(H.players||[]).find(p=>norm(p.name)===norm(name));
  id=id||liveIdForName(name);
  const current=id?SL.player(id):null;
  const playerName=current?.full_name||historical?.name||name;
  const history=(historical?.seasons||[]).slice().sort((a,b)=>b.year-a.year);
  const auctionEntries=(historical?.events||[]).filter(x=>['Draft','Keeper'].includes(x.type)).map(x=>({year:x.year,owner:x.owner,cost:x.cost,type:x.type}));
  const pick=id?SL.data.picks.find(x=>SL.pickPlayerId(x)===String(id)):null;
  if(pick)auctionEntries.push({year:2026,owner:managerFor(SL.roster(pick.roster_id)),cost:SL.pickCost(pick),type:pick.is_keeper?'Keeper':'Draft'});
  const confirmed=K26.find(k=>norm(k.player)===norm(playerName));
  if(confirmed)auctionEntries.push({year:2026,owner:confirmed.owner,cost:confirmed.cost,type:'Keeper'});
  const auction=uniquePlayerYears(auctionEntries);
  const priced=auction.filter(x=>x.cost!=null);
  const live=livePlayerHistory(id),liveHistory=liveRosterHistoryHtml(live);
  const currentRoster=id?findRosterByPlayer(id):null;
  const trophies={gold:[],silver:[],bronze:[],last:[]};
  if(historical){
    const appeared=new Set(history.filter(x=>num(x.weeks)>0||num(x.starts)>0||num(x.benchApps)>0).map(x=>`${x.year}:${x.owner}`));
    for(const finish of D.podium||[])for(const medal of ['gold','silver','bronze'])if(appeared.has(`${finish.year}:${finish[medal]}`))trophies[medal].push(finish.year);
    for(const finish of D.wallOfShame||[])if(appeared.has(`${finish.year}:${finish.owner}`))trophies.last.push(finish.year);
  }
  const trophyRows=[['gold','🥇','Gold'],['silver','🥈','Silver'],['bronze','🥉','Bronze'],['last','💀','Last']].filter(([key])=>trophies[key].length);
  const head=(id&&current?.position!=='DEF'?SL.headshot(id):'')||(historical?archivePortrait(historical):'');
  const summary=history.map(rosterHistoryRow).join('');
  openModal(`<div class="modal-hero"><div class="modal-hero-grid">${head?photo(head,playerName):`<div class="modal-avatar">${e(historical?.position||current?.position||initials(playerName))}</div>`}<div><div class="eyebrow">PLAYER FILE</div><h2>${e(playerName)}</h2><p>${posBadge(current?.position||historical?.position)} · ${e(current?.team||historical?.nflTeam||'NFL')}${currentRoster?` · ${e(managerFor(currentRoster))}`:''}</p></div></div></div><div class="modal-body"><div class="player-career-grid"><div><strong data-player-career-starts>${num(historical?.starts)+live.starts}</strong><small>Career starts</small></div><div><strong data-player-career-points>${fmt(num(historical?.points)+live.points,1)}</strong><small>Starter pts</small></div><div><strong>${priced.length?dollar(priced.reduce((n,x)=>n+num(x.cost),0)/priced.length):'—'}</strong><small>Avg cost</small></div><div><strong>${auction.length}</strong><small>Drafts</small></div></div><div class="player-profile-columns"><div class="dd-modal-block"><h3>Trophy case</h3>${trophyRows.length?trophyRows.map(([key,icon,label])=>`<div class="dd-history-row"><strong>${icon}</strong><span>${trophies[key].length}× ${label}<br><small>${trophies[key].join(', ')}</small></span></div>`).join(''):'No recorded podium or last-place roster appearance.'}</div><div class="dd-modal-block"><h3>Draft history</h3>${auction.length?auction.map(x=>`<div class="dd-history-row"><strong>${x.year}</strong><span>${e(x.owner)} · ${e(x.type)}</span><b>${x.cost==null?'—':dollar(x.cost)}</b></div>`).join(''):'No recorded auction or keeper entry.'}</div></div><div class="dd-modal-block"><h3>Roster history</h3><div ${id?`data-player-roster-history="${e(id)}" data-archive-starts="${num(historical?.starts)}" data-archive-points="${num(historical?.points)}" data-has-archive="${!!summary}"`:''}>${liveHistory}</div>${summary}<p data-player-history-empty ${liveHistory||summary?'hidden':''}>No recorded roster appearances.</p></div></div>`);
  LeagueView.profile(modalContent,'player');
  wireImageFallback(modalContent);
  const target=openLivePlayerHistory();
  if(target)SL.getNflGames?.(SL.currentWeek()).then(()=>refreshPlayerHistory(target)).catch(()=>{});
}

function historyExtras(){
 const rows=(D.wallOfShame||[]).slice().sort((a,b)=>b.year-a.year);
 app.querySelector('.page').insertAdjacentHTML('beforeend',`<section class="section"><div class="wrap">
 ${heading('LAST PLACE','Wall of Shame')}
 <ol class="last-wall">${rows.map(row=>`<li><time>${row.year}</time><b>${e(row.owner)}</b><span>${e(row.team)}</span></li>`).join('')}</ol>
 </div></section><section class="section"><div class="wrap">
 ${heading('DEAL DESK','Trade Matrix','Completed trades between each pair of managers.')}
 <div id="tradeGrid"></div></div></section>`);
 drawTradeGrid('2018–2025');
}
function drawTradeGrid(label){
 const root=document.getElementById('tradeGrid');if(!root)return;
 const order=D.ownerOrder,counts=Object.fromEntries(Object.entries(D.tradeMatrix||{}).map(([a,v])=>[a,{...v}]));
 if(label!=='2018–2025')for(const t of completedTransactions().filter(t=>t.type==='trade')){
  const parties=[...new Set((t.roster_ids||[]).map(id=>SL.roster(id)).filter(Boolean).map(managerFor))];
  for(const a of parties)for(const b of parties)if(a!==b){
   counts[a]??={};counts[a][b]=(counts[a][b]||0)+1;
  }
 }
 const most=Math.max(1,...Object.values(counts).flatMap(row=>Object.values(row)));
 const selected=root.querySelector('select')?.value;
 root.innerHTML=`<p class="dd-muted">${label}</p><div class="matrix-shell"><table class="matrix" aria-label="Trades by manager"><thead><tr><th>Manager</th>${order.map(o=>`<th>${e(o)}</th>`).join('')}</tr></thead><tbody>${order.map(a=>`<tr><td>${e(a)}</td>${order.map(b=>{
  if(a===b)return '<td class="diagonal">—</td>';
  const n=counts[a]?.[b]||0;
  return `<td class="${n===most?'trade-most':''}" title="${e(a)} and ${e(b)}">${n}</td>`;
 }).join('')}</tr>`).join('')}</tbody></table></div>`;
 if(selected&&typeof prepareResponsiveTables==='function'){
  prepareResponsiveTables();const sel=root.querySelector('select');if(sel){sel.value=selected;sel.dispatchEvent(new Event('change'));}
 }
}
async function refreshTradeGrid(){
 const results=await Promise.allSettled(Array.from({length:SL.currentWeek()+1},(_,w)=>SL.getTransactions(w)));
 if(currentPage==='history')drawTradeGrid(results.some(r=>r.status==='rejected')?'2018–2025 · 2026 partially loaded':'2018–2026');
}
