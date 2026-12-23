/* 2026 SEASON */
function renderSeason2026(){
  app.innerHTML=liveLoading('Weekly Recap');
  ensureLive().then(async()=>{
    if(currentPage!=='season2026')return;
    drawSeason2026();
    await Promise.allSettled([SL.loadStats(),SL.loadWinnerBracket()]);
    const root=app.querySelector('#gd-week');
    if(root&&!root.querySelector('dialog[open]')&&!root.contains(document.activeElement))dirtyDay.recap(root,liveWeek);
  }).catch(err=>{if(currentPage==='season2026')app.innerHTML=liveError(err);});
}
function drawSeason2026(){
  if(currentPage!=='season2026')return;
  const groups=matchupGroups(liveWeek);
  const scored=groups.flat().filter(Boolean);
  const highTeam=scored.slice().sort((a,b)=>num(b.points)-num(a.points))[0];
  const highRoster=highTeam?SL.roster(highTeam.roster_id):null;
  let closest=null;
  groups.forEach(g=>{if(g.length<2)return;const margin=Math.abs(num(g[0].points)-num(g[1].points));if(!closest||margin<closest.margin)closest={margin,g};});
  let topPlayer={id:'',score:-Infinity};
  scored.forEach(r=>Object.entries(r.players_points||{}).forEach(([id,v])=>{if(num(v)>topPlayer.score)topPlayer={id,score:num(v)};}));
  app.innerHTML=`<div class="page z-page">${pageHeading('Weekly Recap')}${LeagueLab.shortcut(liveWeek)}<div class="wrap"><div class="page-week-tools">${liveWeekButtons()}<a class="z-text-link" href="#matchups" data-go="matchups">Matchups</a></div><div class="z-week-highlights"><div><small>HIGH SCORE</small><strong>${highTeam?pts(highTeam.points):'—'}</strong><span>${highRoster?e(SL.teamName(highRoster)):'—'}</span></div><div><small>CLOSEST GAME</small><strong>${closest?pts(closest.margin):'—'}</strong><span>${closest?'Point margin':'—'}</span></div><div><small>BIGGEST PLAYER SCORE</small><strong>${topPlayer.id?pts(topPlayer.score):'—'}</strong><span>${topPlayer.id?e(SL.fullName(topPlayer.id)):'—'}</span></div></div>
  <div class="gd-week" id="gd-week"></div></div></div>`;
  dirtyDay.recap(app.querySelector('#gd-week'),liveWeek);
  app.querySelector('[data-go]').onclick=ev=>{ev.preventDefault();matchIndex=0;matchMode='dirtyds';go('matchups');};
  bindLiveWeekButtons(drawSeason2026);
}
