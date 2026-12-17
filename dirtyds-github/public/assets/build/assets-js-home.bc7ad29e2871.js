// Sleeper owns names, scores and weekly rosters. Helmet art follows the manager.
const dirtyDay=(()=>{
'use strict';
const paint={Jack:'#933e9f',Vinny:'#ec5096',Brent:'#343988',Jeff:'#c0412d',Jake:'#217950',
 Ben:'#ee9917',Bobby:'#7eaac4',Dan:'#ef6022',James:'#947342',Nick:'#da153e',Tyler:'#138cd8',Fritz:'#fbd437'};
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const points = x => Number.isFinite(x)?x.toFixed(2):'—';
let selected,modal,shell;
const finished=new Map();
const art=new Map();
function image(url){
  return new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>resolve(img); img.onerror=()=>resolve(null);
    img.src=url;
  });
}

function teamArt({owner}){
 if(!art.has(owner)){
  const ext=['James','Bobby','Fritz','Brent'].includes(owner)?'png':'jpeg';
  art.set(owner,image('assets/images/helmets/'+encodeURIComponent(owner)+'.'+ext)
   .then(pic=>({pic,color:paint[owner]})));
 }
 return art.get(owner);
}
// Tint only the cobalt shell. Keep the chrome, white cage and visor neutral.
// Mirror the shell first, then paint the curved decal so lettering always reads correctly.
// Artwork in helmet coordinates: width, height, focal point, pitch, pinstripe, motif.
// The painted layer sits UNDER the shell highlights and hardware.
const kits={

  Vinny:[200,192,151,134,6,'#ffe9a9','orbit'],
  Jack:[184,184,162,132,-8,'#ffbade','varsity'],
  Jake:[269,246,151,94,-6,'#f6cfa2','laurel'],
  James:[245,218,149,190,-5,'#e9dac3','volt'],
  Ben:[284,235,156,161,0,'#fff7ca','sun'],
  Jeff:[196,210,157,125,-12,'#fcdeb9','sign'],
  Bobby:[264,256,136,151,-7,'#def7ff','ice'],
  Nick:[230,211,152,153,-8,'#fff0cf','claw'],
  Brent:[148,165,155,124,-6,'#f5fbff','cup'],
  Dan:[249,238,136,197,-4,'#092556','podium'],
  Fritz:[234,227,158,121,-7,'#172155','circuit'],
  Tyler:[239,235,163,148,5,'#8edfff','slash']
};
function wrapTexture(pic,owner,reverse,w,h){
  const [pw,ph,x,y,angle,trim,motif]=kits[owner];
  const layer=document.createElement('canvas');
  layer.width=w;layer.height=h;
  const c=layer.getContext('2d',{willReadFrequently:true});
  c.scale(w/500,h/400);
  if(reverse){c.translate(500,0);c.scale(-1,1)}
  const line=(d,color,width)=>{c.lineWidth=width;c.strokeStyle=color;c.stroke(new Path2D(d))};
  // Racing stripes sweep over the crown and follow the contours of the rear vents.
  const spine='M-6 203 Q31 45 236 5 Q314 -8 392 61';
  const sill='M10 285 Q77 274 167 338 L240 372';
  line(spine,trim,9);line(sill,trim,5);
  c.save();c.translate(0,10);line(spine,'#ffffffbc',2);c.restore();
  const streaks={
   varsity:['M-15 213 L378 63','M-10 230 L370 86'],
   volt:['M0 152 113 58 89 99 246 13','M22 265 127 173 102 212 335 67'],
   claw:['M19 238 Q75 135 323 10','M29 260 Q119 122 368 26','M68 276 Q160 114 386 53'],
   ice:['M0 122 L300 45 276 66 388 49','M8 211 L312 123'],
   laurel:['M62 49 Q-6 212 210 244','M244 26 Q340 157 197 225'],
   sun:Array.from({length:12},(_,i)=>`M160 145 l${210*Math.cos(i*.524)} ${210*Math.sin(i*.524)}`),
   sign:['M12 176 Q134 55 374 88','M22 203 Q143 77 356 101'],
   slash:['M0 237 323 18','M12 254 337 35'],
   circuit:['M10 107 H62 L96 136 H256 L309 83 H420','M28 192 H114 L129 177 H287 L331 133'],
   podium:['M10 145 Q144 68 378 108','M16 163 Q160 82 372 119'],
   cup:['M2 155 Q208 38 349 75','M27 240 Q143 168 278 192'],
   orbit:['M6 199 C-60 84 333 2 311 75 S49 279 6 199']
  };
  streaks[motif].forEach((d,i)=>line(d,trim,i===0&&motif!=='sun'?10:3));
  c.save();c.translate(x,y);c.rotate(angle*Math.PI/180);
  if(reverse&&owner!=='Fritz')c.scale(-1,1);
  const cut=['Fritz','Vinny','Brent'].includes(owner);
  const decal=document.createElement('canvas');decal.width=decal.height=384;
  const pen=decal.getContext('2d',{willReadFrequently:true});
  pen.drawImage(pic,0,0,384,384);

  if(owner==='Jack'||owner==='Jeff'){
    pen.globalCompositeOperation='destination-in';
    pen.beginPath();
    if(owner==='Jack')pen.arc(192,192,178,0,2*Math.PI);
    else pen.roundRect(0,144,384,141,12);
    pen.fill();
  }else if(cut){
    // Remove only the exterior background; retain enclosed artwork.
    const img=pen.getImageData(0,0,384,384),p=img.data,queue=[];
    for(let j=0;j<384;j++)queue.push(j,383*384+j,j*384,j*384+383);
    while(queue.length){
      const i=queue.pop(),o=4*i;
      if(!p[o+3])continue;
      if(owner==='Vinny'?Math.max(p[o],p[o+1],p[o+2])>51:Math.min(p[o],p[o+1],p[o+2])<200)continue;
      p[o+3]=0;queue.push(i-1,i+1,i-384,i+384);
    }
    pen.putImageData(img,0,0);
    c.shadowColor='#07111d99';c.shadowBlur=4;
  }else{
    // Feather the square photo into the paint, preserving detail across the face.
    pen.globalCompositeOperation='destination-in';
    const high=['ice','volt','podium'].includes(motif);
    const fade=high?pen.createRadialGradient(192,114,82,192,138,232):pen.createRadialGradient(192,190,50,192,190,193);
    fade.addColorStop(0,'black');fade.addColorStop(.51,'#000f');fade.addColorStop(.82,'#0008');fade.addColorStop(1,'transparent');
    pen.fillStyle=fade;pen.fillRect(0,0,384,384);
    if(high){
      const edge=pen.createLinearGradient(0,0,0,384);
      edge.addColorStop(0,'transparent');edge.addColorStop(.054,'black');edge.addColorStop(.65,'black');edge.addColorStop(1,'transparent');
      pen.fillStyle=edge;pen.fillRect(0,0,384,384);
      const side=pen.createLinearGradient(0,0,384,0);
      side.addColorStop(0,'transparent');side.addColorStop(.17,'black');side.addColorStop(.83,'black');side.addColorStop(1,'transparent');
      pen.fillStyle=side;pen.fillRect(0,0,384,384);
    }
  }
  c.drawImage(decal,-pw/2,-ph/2,pw,ph);
  c.restore();
  return c.getImageData(0,0,w,h).data;
}


function renderHelmet(canvas,base,pic,color,reverse,owner){
  const texture=pic&&kits[owner]?wrapTexture(pic,owner,reverse,canvas.width,canvas.height):null;
  if(!base)return;
  const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.clearRect(0,0,w,h);
  ctx.save();
  if(reverse){ctx.translate(w,0);ctx.scale(-1,1)}
  ctx.drawImage(base,0,0,w,h);
  ctx.restore();
  const pixels=ctx.getImageData(0,0,w,h),data=pixels.data;
  const rgb=color.slice(1).match(/../g).map(x=>parseInt(x,16)/255);
  for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2],amount=b-Math.max(r,g);
    if(amount<=4||!data[i+3])continue;
    const k=Math.min(1,(amount-4)/36);
    const shine=r*.75+g*.25, shade=(b-shine)*1.16;
    const alpha=texture ? texture[i+3]/255 : 0;
    for(let c=0;c<3;c++){
      const paint=shine+shade*rgb[c];
      const ink=texture?texture[i+c]*Math.min(1.08,.49+shade/270)+shine*.65:0;
      data[i+c]=data[i+c]*(1-k)+k*(paint*(1-alpha)+ink*alpha);
    }
  }
  ctx.putImageData(pixels,0,0);
}
async function dress(el,team,reverse){
  const canvas=el.querySelector('canvas');
  shell ||= image('assets/images/game-day-shell.webp');

  const prepared=teamArt(team);
  const base=await shell;
  if(!el.isConnected)return;
  const cacheKey=team.owner+reverse;
  const prior=finished.get(cacheKey);
  if(prior)canvas.getContext('2d').drawImage(prior.canvas,0,0);
  else renderHelmet(canvas,base,null,paint[team.owner]||'#24539d',reverse);
  const {pic,color}=await prepared;
  if(!pic||!el.isConnected)return;
  el.style.setProperty('--paint',color);
  if(prior?.pic===pic)return;
  renderHelmet(canvas,base,pic,color,reverse,team.owner);
  if(base){
    const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;
    copy.getContext('2d').drawImage(canvas,0,0);
    finished.set(cacheKey,{pic,canvas:copy});
    if(finished.size>12)finished.delete(finished.keys().next().value);
  }
}
function lineups(parent,g){
  const dialog=modal=document.createElement('dialog');
  dialog.className='gd-sheet';dialog.setAttribute('aria-labelledby','gd-title');
  const sides=g.lineups,slots=g.slots;
  function cell(i,side){
    const row=sides[side][i];
    return `<span>${row?esc(row.name):sides[side].length?'Empty':'—'}${row&&Number.isFinite(row.points)?`<b>${points(row.points)}</b>`:''}</span>`;
  }
  dialog.innerHTML=`<form method="dialog"><button type="submit" aria-label="Close lineups">×</button></form>
   <p class="gd-label">Week ${g.week} · Starting lineups</p><h2 id="gd-title">${esc(g.aOwner)} vs ${esc(g.bOwner)}</h2>
   <div class="gd-total"><b>${points(g.aScore)}</b>${g.complete?'Final':'Score'}<b>${points(g.bScore)}</b></div>
   ${slots.map((slot,i)=>`<div class="gd-slot">${cell(i,0)}<em>${slot==='SUPER_FLEX'?'SFLX':esc(slot)}</em>${cell(i,1)}</div>`).join('')}
   <div class="gd-links"><button data-link="matchups">All matchups</button><button data-link="playoffs">Playoffs</button></div>`;
  parent.append(dialog);
  dialog.onclose=()=>{dialog.remove();if(modal===dialog)modal=null};
  dialog.onclick=e=>{
    const b=e.target.closest('[data-link]');
    if(b){dialog.close();if(b.dataset.link==='matchups'){liveWeek=g.week;matchMode='dirtyds';matchIndex=g.index}go(b.dataset.link)}
    else if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}
  };
  dialog.showModal();
}
function panel(t,away,post){
  const name=t.owner,number=post?t.seed||t.rank:t.rank;
  return `<article class="gd-team ${away?'gd-away':'gd-home'}" style="--paint:${paint[name]||'#24539d'}">
   <div class="gd-paper" aria-hidden="true"></div>
   <div class="gd-tag"><b>${away?'Away':'Home'}</b><span>${points(t.pf)} PF</span></div>
   <div class="gd-info"><div><strong>${number?'#'+number:'—'}</strong>${post?'Seed':'Rank'}</div>
     <div><strong>${t.w}–${t.l}${t.t?'–'+t.t:''}</strong>Record</div></div>
   <button type="button" class="gd-hat" aria-label="Open ${esc(name)}’s manager profile">
     <canvas aria-hidden="true" width="900" height="720"></canvas>
   </button>
   <div class="gd-caption ${t.name.length>24?'gd-long':t.name.length>19?'gd-medium':''}"><h2>${esc(t.name)}</h2><p>${esc(name)}</p></div></article>`;
}
const key=g=>g.id||[g.week,g.aId,g.bId].join(':');
  function drawGame(root,area,g,teams,start,tabs=[],games=[]){
    const weekNo=g.week;

    const a=teams.get(g.aOwner),b=teams.get(g.bOwner);
    const post=g.playoffs||weekNo>=start;
    const label=post?`<i>/</i> Playoffs <i>/</i> Round ${Math.max(1,weekNo-start+1)}${g.consolation?'<i>/</i> Consolation':''}`:'<i>/</i> Regular season';
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(games[i]===g)));
    const proj=Number.isFinite(g.aProjected)||Number.isFinite(g.bProjected);
    const score=g.complete||!proj||g.aScore!==0||g.bScore!==0;
    const heading=tabs.length?'h1':'h3';
    area.innerHTML=`<${heading} class="gd-label">Week ${weekNo} ${label}</${heading}>
     <div class="gd-field">
      ${panel(a,true,post)}
      <div class="gd-middle">${portraits(g)}</div>
      ${panel(b,false,post)}
     </div>
     <div class="gd-under">
       <div class="gd-scores"><b>${points(score?g.aScore:g.aProjected)}</b><span>${g.complete?'Final':score?'Score':'Projected'}</span><b>${points(score?g.bScore:g.bProjected)}</b></div>
       <button type="button" class="gd-open">View lineups</button>
     </div>`;
    area.querySelectorAll('.gd-team').forEach((el,i)=>{
      const team=i?b:a;
      dress(el,team,!!i);
      el.querySelector('button').onclick=()=>profile(team.owner);
    });
    wireStars(area);
    area.querySelector('.gd-open').onclick=()=>lineups(root,g);
  }

function portraits(game){
  return game.stars.map(({id,name,owner,total})=>{
    const label=esc(name+' · '+owner+' · '+points(total)+' season pts');
    return `<button type="button" class="gd-star" style="--ring:${paint[owner]||'#24539d'}" aria-label="${label}">
      <span class="gd-face"><span>${esc(name.split(' ').map(w=>w[0]).slice(0,2).join(''))}</span>
        <img src="https://sleepercdn.com/content/nfl/players/${encodeURIComponent(id)}.jpg" alt=""></span>
      <span class="gd-tip" aria-hidden="true"><strong>${esc(name)}</strong>${esc(owner)} · ${points(total)} season pts</span>
    </button>`;
  }).join('')||'<span class="gd-vs">VS</span>';
}
function wireStars(root){
  root.querySelectorAll('.gd-star').forEach(b=>{
    const img=b.querySelector('img');
    img.onerror=()=>{
      if(img.src.includes('/thumb/'))img.remove();
      else img.src=img.src.replace('/players/','/players/thumb/');
    };
    if(img.complete&&!img.naturalWidth)img.onerror();
    b.onclick=()=>b.focus({preventScroll:true});
    b.onkeydown=ev=>{if(ev.key==='Escape')b.blur()};
  });
}
async function profile(owner){
  const generation=routeGeneration;
  try{
    await Promise.all([ensureArchive({players:true,years:[2018,2019,2020,2021,2022,2023,2024,2025]}),SL.loadHistory()]);
    if(generation===routeGeneration)showManager(owner);
  }catch{if(generation===routeGeneration)go('teams')}
}
// Never use a later week's roster to assign a portrait or score. Include bench players
// in the season race and count points earned with earlier managers exactly once.
function makeWeek(week){
 const {league,weeks,stats,winnerBracket}=SL.data;
 const start=Number(league.settings.playoff_week_start||15);
 const complete=weekComplete(week);
 const through=Math.max(0,Math.min(start-1,complete?week:week-1));
 const teams=liveTeams().map(({manager,team,r})=>({
   owner:manager,name:team,id:r.roster_id,...recordAt(r.roster_id,through)
 })).sort((a,b)=>(b.w+b.t/2)-(a.w+a.t/2)||b.pf-a.pf);
 teams.forEach((t,i)=>t.rank=i+1);
 const byId=new Map(teams.map(t=>[t.id,t]));
 const totals=new Map();
 for(let n=1;n<=week;n++){
   const seen=new Set();
   for(const row of weeks[n]||[]){
    for(const [id,v] of Object.entries(row.players_points||{})){
      if(seen.has(id)||v==null)continue;
      seen.add(id);totals.set(id,(totals.get(id)||0)+Number(v));
    }
   }
 }
 function leaders(rows){
   const pool=new Map();
   for(const r of rows){
    const owner=byId.get(r.roster_id).owner;
    for(const id of new Set([...(r.players||[]),...(r.starters||[])].map(String))){
      if(!id||id==='0'||SL.player(id).position==='DEF')continue;
      const actual=week===SL.currentWeek()&&stats?.[id]?SL.statPoints(stats[id],id):null;
      const total=actual??totals.get(id);
      if(Number.isFinite(total))pool.set(id,{id,owner,total,name:SL.fullName(id)});
    }
   }
   return [...pool.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name)).slice(0,3);
 }
 const slots=league.roster_positions.filter(p=>!['BN','IR','TAXI'].includes(p));
 function lineup(row){
   const entries=starterEntries(row,week);
   return slots.map((_,i)=>{
     const p=entries.find(p=>p.id===String(row.starters?.[i]));
     return p?{name:p.name,points:p.points}:null;
   });
 }
 function projected(r){
   const values=(r.starters||[]).filter(id=>id&&id!=='0').map(id=>projectionFor(id,week));
   return values.length&&values.every(Number.isFinite)?values.reduce((a,b)=>a+b,0):null;
 }
 const games=matchupGroups(week).map(([a,b],index)=>{
   const left=byId.get(a.roster_id),right=byId.get(b.roster_id);
   const bracket=winnerBracket?.find(m=>m.r===week-start+1&&[m.t1,m.t2].includes(a.roster_id)&&[m.t1,m.t2].includes(b.roster_id));
   const consolation=week>=start&&(bracket?bracket.p>1:Math.max(left.rank,right.rank)>Number(league.settings.playoff_teams||6));
   return {week,index,complete,consolation,aOwner:left.owner,bOwner:right.owner,aId:left.id,bId:right.id,
     aScore:a.points,bScore:b.points,aProjected:projected(a),bProjected:projected(b),
     slots,lineups:[lineup(a),lineup(b)],stars:leaders([a,b])};
 }).sort((a,b)=>Number(a.consolation)-Number(b.consolation));
 return {games,teams,start,weekNo:week};
}
function recap(root,week){
 const data=makeWeek(week),teams=new Map(data.teams.map(t=>[t.owner,t]));
 root.replaceChildren();
 if(!data.games.length)root.textContent='Matchups have not been posted for this week.';
 for(const g of data.games){
   const card=document.createElement('section');
   card.className='game-day gd-mini';
   card.setAttribute('aria-label',g.aOwner+' vs '+g.bOwner);
   root.append(card);
   drawGame(card,card,g,teams,data.start);
   if(g.complete&&g.aScore!==g.bScore)card.querySelectorAll('.gd-scores b')[Number(g.bScore>g.aScore)].classList.add('gd-won');
 }
}
function mount(root,{games,teams:list,start,weekNo}){
 const teams=new Map(list.map(t=>[t.owner,t]));

  root.innerHTML=`<section class="game-day" aria-label="Featured matchups">
   <div class="gd-current" aria-live="polite"></div>
   <nav class="gd-tabs" aria-label="Week ${weekNo} matchups" style="--count:${games.length}">${games.map(g=>`<button type="button">${esc(g.aOwner)} <span>vs</span> ${esc(g.bOwner)}</button>`).join('')}</nav></section>`;
  const area=root.querySelector('.gd-current'),tabs=[...root.querySelectorAll('.gd-tabs button')];
  function draw(g){
    selected=key(g);
    drawGame(root,area,g,teams,start,tabs,games);
  }
  tabs.forEach((tab,i)=>tab.onclick=()=>{if(selected!==key(games[i]))draw(games[i])});
  draw(games.find(g=>key(g)===selected)||games[0]);
}
function destroy(){if(modal?.open)modal.close()}

// Initial paint from the Dec 16 Sleeper feed, replaced on sync.
const saved={"games":[{"week":15,"index":0,"complete":false,"consolation":false,"aOwner":"Nick","bOwner":"Ben","aId":3,"bId":8,"aScore":0,"bScore":0,"aProjected":127.41000000000001,"bProjected":135.12000000000003,"slots":["QB","RB","RB","WR","WR","TE","FLEX","SUPER_FLEX","K","DEF"],"lineups":[[{"name":"Patrick Mahomes","points":0},{"name":"Samaje Perine","points":0},{"name":"Saquon Barkley","points":0},{"name":"Luther Burden III","points":0},{"name":"Jaxon Smith-Njigba","points":0},{"name":"Harold Fannin Jr.","points":0},{"name":"Tee Higgins","points":0},{"name":"C.J. Stroud","points":0},{"name":"Ryan Fitzgerald","points":0},{"name":"Washington Commanders","points":0}],[{"name":"Jordan Love","points":0},{"name":"Kenneth Walker III","points":0},{"name":"Rhamondre Stevenson","points":0},{"name":"Drake London","points":0},{"name":"Chris Olave","points":0},{"name":"Sam LaPorta","points":0},{"name":"Zach Charbonnet","points":0},{"name":"Sam Darnold","points":0},{"name":"Jason Myers","points":0},{"name":"Seattle Seahawks","points":0}]],"stars":[{"id":"9488","owner":"Nick","total":289.76,"name":"Jaxon Smith-Njigba"},{"id":"6804","owner":"Ben","total":257.48,"name":"Jordan Love"},{"id":"9758","owner":"Nick","total":254.56,"name":"C.J. Stroud"}]},{"week":15,"index":1,"complete":false,"consolation":false,"aOwner":"Tyler","bOwner":"Dan","aId":4,"bId":6,"aScore":0,"bScore":0,"aProjected":131.57999999999998,"bProjected":147.67999999999998,"slots":["QB","RB","RB","WR","WR","TE","FLEX","SUPER_FLEX","K","DEF"],"lineups":[[{"name":"Dak Prescott","points":0},{"name":"D'Andre Swift","points":0},{"name":"Omarion Hampton","points":0},{"name":"Garrett Wilson","points":0},{"name":"Mike Evans","points":0},{"name":"George Kittle","points":0},{"name":"George Pickens","points":0},{"name":"Jayden Daniels","points":0},{"name":"Will Reichard","points":0},{"name":"Kansas City Chiefs","points":0}],[{"name":"Bryce Young","points":0},{"name":"Jonathan Taylor","points":0},{"name":"Christian McCaffrey","points":0},{"name":"Tetairoa McMillan","points":0},{"name":"Christian Watson","points":0},{"name":"Brock Bowers","points":0},{"name":"Zay Flowers","points":0},{"name":"Bo Nix","points":0},{"name":"Jason Sanders","points":0},{"name":"Minnesota Vikings","points":0}]],"stars":[{"id":"3294","owner":"Tyler","total":271.12,"name":"Dak Prescott"},{"id":"4034","owner":"Dan","total":257.2,"name":"Christian McCaffrey"},{"id":"9228","owner":"Dan","total":239.18,"name":"Bryce Young"}]},{"week":15,"index":2,"complete":false,"consolation":true,"aOwner":"Bobby","bOwner":"Jeff","aId":2,"bId":11,"aScore":0,"bScore":0,"aProjected":134.48000000000002,"bProjected":null,"slots":["QB","RB","RB","WR","WR","TE","FLEX","SUPER_FLEX","K","DEF"],"lineups":[[{"name":"Joe Burrow","points":0},{"name":"Tony Pollard","points":0},{"name":"Josh Jacobs","points":0},{"name":"DeVonta Smith","points":0},{"name":"Carnell Tate","points":0},{"name":"Isaiah Likely","points":0},{"name":"Nico Collins","points":0},{"name":"Geno Smith","points":0},{"name":"Jake Bates","points":0},{"name":"Jacksonville Jaguars","points":0}],[{"name":"Josh Allen","points":0},{"name":"Bhayshul Tuten","points":0},{"name":"Rachaad White","points":0},{"name":"Amon-Ra St. Brown","points":0},{"name":"Stefon Diggs","points":0},{"name":"T.J. Hockenson","points":0},{"name":"Jaylen Warren","points":0},{"name":"Daniel Jones","points":0},{"name":"Ka'imi Fairbairn","points":0},{"name":"Baltimore Ravens","points":0}]],"stars":[{"id":"6770","owner":"Bobby","total":296.26,"name":"Joe Burrow"},{"id":"4984","owner":"Jeff","total":295.04,"name":"Josh Allen"},{"id":"7547","owner":"Jeff","total":210.5,"name":"Amon-Ra St. Brown"}]},{"week":15,"index":3,"complete":false,"consolation":true,"aOwner":"Vinny","bOwner":"Jake","aId":1,"bId":10,"aScore":0,"bScore":0,"aProjected":112.92,"bProjected":111.27,"slots":["QB","RB","RB","WR","WR","TE","FLEX","SUPER_FLEX","K","DEF"],"lineups":[[{"name":"Caleb Williams","points":0},{"name":"Isiah Pacheco","points":0},{"name":"Blake Corum","points":0},{"name":"Ja'Marr Chase","points":0},{"name":"Jaylen Waddle","points":0},{"name":"Kyle Pitts Sr.","points":0},{"name":"KC Concepcion Jr.","points":0},{"name":"Fernando Mendoza","points":0},{"name":"Brandon McManus","points":0},{"name":"Denver Broncos","points":0}],[{"name":"Kirk Cousins","points":0},{"name":"Ashton Jeanty","points":0},{"name":"Jordan Mason","points":0},{"name":"Malik Nabers","points":0},{"name":"Rashee Rice","points":0},{"name":"Travis Kelce","points":0},{"name":"Rome Odunze","points":0},{"name":"Baker Mayfield","points":0},{"name":"Cam Little","points":0},{"name":"Philadelphia Eagles","points":0}]],"stars":[{"id":"9221","owner":"Vinny","total":325.4,"name":"Jahmyr Gibbs"},{"id":"1166","owner":"Jake","total":230.54,"name":"Kirk Cousins"},{"id":"7564","owner":"Vinny","total":204.1,"name":"Ja'Marr Chase"}]}],"teams":[{"owner":"Jack","name":"Annie’s Boobs","id":5,"w":10,"l":4,"t":0,"pf":1858.9599999999998,"pa":1662.3,"rank":1},{"owner":"James","name":"MrWick","id":9,"w":10,"l":4,"t":0,"pf":1845.3,"pa":1596.18,"rank":2},{"owner":"Dan","name":"Bear Goggles","id":6,"w":9,"l":5,"t":0,"pf":1799.88,"pa":1617.7800000000004,"rank":3},{"owner":"Ben","name":"Cheese Curds","id":8,"w":9,"l":5,"t":0,"pf":1678.02,"pa":1634.8,"rank":4},{"owner":"Nick","name":"Hammond Hammers","id":3,"w":8,"l":6,"t":0,"pf":1749.5800000000002,"pa":1597,"rank":5},{"owner":"Tyler","name":"Yinzer 4 Life","id":4,"w":8,"l":6,"t":0,"pf":1651.02,"pa":1571.3000000000002,"rank":6},{"owner":"Jake","name":"RockNFlow","id":10,"w":7,"l":7,"t":0,"pf":1566.54,"pa":1666.9399999999996,"rank":7},{"owner":"Bobby","name":"Slim Shiesty","id":2,"w":6,"l":8,"t":0,"pf":1689.42,"pa":1844.1000000000001,"rank":8},{"owner":"Jeff","name":"El Jefe","id":11,"w":6,"l":8,"t":0,"pf":1478.4999999999998,"pa":1716.74,"rank":9},{"owner":"Vinny","name":"LgbtQB1","id":1,"w":5,"l":9,"t":0,"pf":1812.8399999999997,"pa":1940.88,"rank":10},{"owner":"Brent","name":"LongSpurs","id":7,"w":5,"l":9,"t":0,"pf":1656.5200000000002,"pa":1698.8200000000002,"rank":11},{"owner":"Fritz","name":"iamfritz","id":12,"w":1,"l":13,"t":0,"pf":1498.8,"pa":1738.5400000000002,"rank":12}],"start":15,"weekNo":15};
let recent=saved,pending;
function show(){
 if(recent)mount(app,recent);
 refresh(false);
}
async function refresh(force=true){
 if(pending)return pending;
 pending=(async()=>{
  try{
   await (force?SL.refresh():SL.ready);
   await Promise.all([SL.loadHistory(),SL.loadStats(),SL.loadWinnerBracket()]);
   let week=SL.currentWeek();
   while(week>1&&!matchupGroups(week).length)week--;
   if(!matchupGroups(week).length||!SL.data.rosters.length||completedWeeks(Math.min(week-1,14)).length<Math.min(week-1,14))return;
   const next=makeWeek(week);
   if(recent&&recent.weekNo===week&&next.games.some(g=>g.stars.length<3))return;
   if(currentPage!=='home'||modal?.open||!backdrop.hidden)return;
   if(JSON.stringify(next)===JSON.stringify(recent))return;
   recent=next;
   const focus=app.contains(document.activeElement)?document.activeElement:null;
   const controls=[...app.querySelectorAll('button')];
   mount(app,recent);
   if(focus)app.querySelectorAll('button')[controls.indexOf(focus)]?.focus({preventScroll:true});
  }catch(err){
   if(!recent&&currentPage==='home')app.innerHTML=liveError(err);
  }finally{pending=null}
 })();
 return pending;
}
return {show,destroy,recap,refresh};
})();
function renderHome(){dirtyDay.show()}
function unmountHome(){dirtyDay.destroy()}
