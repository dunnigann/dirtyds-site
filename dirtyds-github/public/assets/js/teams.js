/* TEAMS */
function franchiseLogo(owner){
 return owner==='Hunter'?'':'assets/images/helmets/'+encodeURIComponent(owner)+'.'+(['James','Bobby','Fritz','Brent'].includes(owner)?'png':'jpeg');
}
function renderTeams(){
  app.innerHTML=liveLoading('Teams');
  ensureLive().then(drawTeamsPage).catch(()=>drawTeamsPage(false));
}
function drawTeamsPage(hasLive=true){
  if(currentPage!=='teams')return;
  const current=hasLive?liveStandings():[];
  const byOwner=Object.fromEntries(current.map(x=>[x.manager,x]));
  const card=owner=>{
    const x=byOwner[owner],profile=D.owners[owner],history=years.flatMap(y=>(H.standings?.[String(y)]||[]).filter(r=>r.owner===owner));
    const oldW=history.reduce((n,r)=>n+num(r.w),0),oldL=history.reduce((n,r)=>n+num(r.l),0);
    const currentRecord=x?recordAt(x.r.roster_id,LeagueEngine.rule(LeagueRules.current).playoffStart-1):{w:0,l:0};
    return `<button class="team-card ${owner==='Hunter'?'alumni':''}" data-manager="${e(owner)}"><div class="team-photo">${franchiseLogo(owner)?`<img src="${franchiseLogo(owner)}" alt="" loading="lazy">`:`<div class="team-initials">${e(initials(owner))}</div>`}</div><div class="team-body"><div class="team-name">${e(owner)}</div><div class="team-franchise">${e(x?.team||profile.currentTeam)}</div><div class="team-record"><strong>${oldW+currentRecord.w}–${oldL+currentRecord.l}</strong><span>Reg. season</span></div></div></button>`;
  };
  app.innerHTML=`<div class="page">${pageHeading('Teams')}<section class="section"><div class="wrap">${heading('CURRENT MANAGERS','The franchises.')}<div class="team-grid">${(D.ownerOrder||[]).filter(owner=>owner!=='Hunter').map(card).join('')}</div></div></section><section class="section alt"><div class="wrap">${heading('HISTORICAL MANAGERS','Past members of the league.')}<div class="team-grid">${card('Hunter')}</div></div></section></div>`;
  document.querySelectorAll('[data-manager]').forEach(b=>b.onclick=()=>showManager(b.dataset.manager));wireImageFallback(app);
}
function managerFinalPlace(owner,year){
  if(year===LeagueRules.current)return 'In progress';
  const row=(H.standings?.[String(year)]||[]).find(r=>r.owner===owner),place=Number(row?.finalPlace);
  return place?`${place}${place===1?'st':place===2?'nd':place===3?'rd':'th'}`:'—';
}
function managerMostStarted(owner){
  const entries=new Map();
  for(const p of L?.managerLeaders?.[owner]||[])entries.set(norm(p.name),{...p});
  for(const p of seasonPlayerRows(LeagueRules.current)){
    if(p.owner!==owner||['K','DEF'].includes(p.position))continue;
    const key=norm(p.player),value=entries.get(key)||{name:p.player,starts:0,points:0};
    value.starts+=p.starts;value.points+=p.points;entries.set(key,value);
  }
  return [...entries.values()].sort((a,b)=>b.starts-a.starts||b.points-a.points||a.name.localeCompare(b.name)).slice(0,10);
}
function managerSeasonTotals(owner,year,fallback){
  const games=Object.values(H.matchups?.[String(year)]||{}).flat(),totals={pf:0,pa:0,games:0};
  for(const g of games){
    const a=g.a?.owner===owner,b=g.b?.owner===owner;
    if(!a&&!b)continue;
    totals.pf+=num(a?g.a.score:g.b.score);totals.pa+=num(a?g.b.score:g.a.score);totals.games++;
  }
  return totals.games?{pf:totals.pf,pa:totals.pa}:fallback;
}
// Official completed-season honors, in the same order as the ZYNFL manager shelf.
function managerTrophyShelf(trophies){
  const awards=[['gold','🏆','First'],['silver','🥈','Second'],['bronze','🥉','Third'],['brown','💩','Last']];
  const parts=awards.flatMap(([key,icon,place])=>{
    const count=Number(trophies?.[key])||0;
    if(count<=0)return [];
    const label=place+' place: '+count;
    return [`<span class="trophy-unit" role="img" aria-label="${label}" title="${label}">${icon} x${count}</span>`];
  });
  return parts.length?`<div class="trophy-shelf dd-manager-trophies" role="group" aria-label="Career trophies">${parts.join('')}</div>`:'';
}
function showManager(owner){
  const p=D.owners[owner],r=liveTeams().find(x=>x.manager===owner),history=years.flatMap(y=>(H.standings?.[String(y)]||[]).filter(x=>x.owner===owner));
  const last=Math.max(...completedWeeks(),0);
  const regular=r?recordAt(r.r.roster_id,Math.min(last,LeagueEngine.rule(LeagueRules.current).playoffStart-1)):null;
  const totals=r?recordAt(r.r.roster_id,last):null;
  const current=r?{...regular,pf:totals.pf,pa:totals.pa}:null;
  const rows=[...(current?[{year:LeagueRules.current,team:r.team,...current}]:[]),...history.map(x=>({...x,...managerSeasonTotals(owner,x.year,x)}))];
  const leaders=managerMostStarted(owner);
  const finishes=history.map(row=>Number(row.finalPlace)).filter(n=>n>0);
  const averageFinish=finishes.length?(finishes.reduce((a,b)=>a+b,0)/finishes.length).toFixed(2):'—';
  openModal(`<div class="modal-hero"><div class="modal-hero-grid">${franchiseLogo(owner)?photo(franchiseLogo(owner),owner):`<div class="modal-avatar">${e(initials(owner))}</div>`}<div><div class="eyebrow">MANAGER FILE</div><h2>${e(owner)}</h2><p>${e(r?.team||p.currentTeam)}</p>${managerTrophyShelf(p.trophies)}</div></div></div><div class="modal-body"><div class="dd-profile-grid"><div><strong>${p.trophies?.gold||0}</strong><small>Titles</small></div><div><strong>${rows.reduce((n,x)=>n+num(x.w),0)}–${rows.reduce((n,x)=>n+num(x.l),0)}</strong><small>Reg. record</small></div><div><strong>${rows.length}</strong><small>Seasons</small></div><div><strong>${averageFinish}</strong><small>Avg finish</small></div></div><div class="dd-modal-block"><h3>Most started players</h3><div class="manager-ranked-header"><span>Rank</span><span>Player</span><span>Starts</span><span>Points</span></div><ol class="manager-ranked-starts">${leaders.map((x,i)=>`<li><span class="manager-rank">#${i+1}</span><strong>${e(x.name)}</strong><b>${x.starts}</b><span>${fmt(x.points,1)}</span></li>`).join('')||'<li class="manager-rank-empty">No recorded starts.</li>'}</ol></div><div class="dd-modal-block"><h3>Season history</h3><p class="dd-modal-caption">PF and PA include every recorded matchup that season. The W–L column is the regular-season record.</p>${rows.map(x=>`<div class="manager-season-row"><strong>${x.year} · ${e(x.team)}</strong><span>${x.w}–${x.l}${x.t?`–${x.t}`:''} · ${fmt(x.pf)} total PF · ${fmt(x.pa)} total PA</span><b>Final place: ${e(managerFinalPlace(owner,x.year))}</b></div>`).join('')}</div>${AuctionInsights.tendencies(owner)}</div>`);
  LeagueView.profile(modalContent,'dirty');ManagerAllTime.mount(modalContent,owner,p=>{const h=(H.players||[]).find(x=>ManagerAllTime.norm(x.name)===ManagerAllTime.norm(p.name)&&x.position===p.position);const id=p.providerIds.find(x=>/^\d+$/.test(x));const current=id?SL.player(id):null;return {portrait:id?SL.headshot(id):h?archivePortrait(h):'',backup:h?archivePortrait(h):'',club:String(current?.team||h?.nflTeam||'').toLowerCase()};},p=>{const h=(H.players||[]).find(x=>ManagerAllTime.playerKey(x)===p.id);playerProfile(h?.name||p.name,p.providerIds.find(x=>/^\d+$/.test(x)));});wireImageFallback(modalContent);AuctionInsights.refresh(owner);
}
function showLiveTeam(rosterId){
  const r=SL.roster(rosterId),u=SL.rosterUser(r),row=matchupRowForRoster(rosterId,liveWeek),players=(r.players||[]).map(id=>SL.player(id)).filter(Boolean);
  openModal(`<div class="modal-hero"><div class="modal-hero-grid">${photo(userAvatar(u),SL.managerName(r))}<div><div class="eyebrow">2026 FRANCHISE FILE</div><h2>${e(SL.teamName(r))}</h2><p>${e(SL.managerName(r))} · ${rosterRecord(r)}</p></div></div></div><div class="modal-body"><div class="dd-profile-grid"><div><strong>${fmt(rosterPF(r))}</strong><small>Points for</small></div><div><strong>${fmt(rosterPA(r))}</strong><small>Points against</small></div><div><strong>${num(r.settings?.total_moves)}</strong><small>Transactions</small></div></div><div class="dd-modal-block"><h3>Current roster</h3><div class="tag-list">${players.map(p=>`<span class="tag">${e(p.full_name||[p.first_name,p.last_name].filter(Boolean).join(' '))} · ${posBadge(p.position)}</span>`).join('')}</div></div></div>`);wireImageFallback(modalContent);
}
