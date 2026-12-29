/* All-time manager roster: points are integer hundredths, awarded only in recorded starts. */
globalThis.ManagerAllTime=(()=>{
 const names={ari:'Cardinals',atl:'Falcons',bal:'Ravens',buf:'Bills',car:'Panthers',chi:'Bears',cin:'Bengals',cle:'Browns',dal:'Cowboys',den:'Broncos',det:'Lions',gb:'Packers',hou:'Texans',ind:'Colts',jax:'Jaguars',kc:'Chiefs',lv:'Raiders',lac:'Chargers',lar:'Rams',mia:'Dolphins',min:'Vikings',ne:'Patriots',no:'Saints',nyg:'Giants',nyj:'Jets',phi:'Eagles',pit:'Steelers',sea:'Seahawks',sf:'49ers',tb:'Buccaneers',ten:'Titans',wsh:'Commanders'};
 const aliases={oak:'lv',sd:'lac',stl:'lar',la:'lar',was:'wsh',jac:'jax',jck:'jax',redskins:'wsh',footballteam:'wsh'};
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.’']/g,'').replace(/\b(jr|sr|ii|iii|iv|v)\b/g,'').replace(/[^a-z0-9]/g,'');
 function defense(name,id){for(const value of [name,id]){const k=norm(value).replace(/dst$/,'').replace(/defense$/,'');if(names[k])return k;if(aliases[k])return aliases[k];const hit=Object.entries(names).find(([,v])=>k.endsWith(norm(v)));if(hit)return hit[0];}return '';}
 function playerKey(p){return p.position==='DEF'?'def:'+ (defense(p.name,p.id)||norm(p.name)):norm(p.name)+':'+(norm(p.name)==='taysomhill'?'QB-TE':p.position);}
 function pool(seasons,owner,year='all'){
  const players=new Map();
  for(const s of seasons){if(year!=='all'&&s.year!==Number(year))continue;
   for(const row of s.rows){if(row.owner!==owner)continue;
    for(const p of row.st){const id=playerKey(p),club=p.position==='DEF'?defense(p.name,p.id):'';
     if(!players.has(id))players.set(id,{id,name:club?names[club]+' D/ST':p.name,position:p.position,positions:[],points:0,starts:0,seasons:[],providerIds:[],club,lastYear:0});
     const x=players.get(id);x.points+=p.points;x.starts++;x.positions=[...new Set([...x.positions,...LeagueEngine.eligible(p)])];if(!x.seasons.includes(s.year))x.seasons.push(s.year);if(!x.providerIds.includes(p.id))x.providerIds.push(p.id);
     if(!club&&s.year>=x.lastYear){x.name=p.name;x.lastYear=s.year;}
    }
   }
  }
  return [...players.values()].sort((a,b)=>b.points-a.points||b.starts-a.starts||a.name.localeCompare(b.name));
 }
 function lineup(seasons,owner,year='all'){const slots=['QB','RB','RB','WR','WR','TE','FLEX',...(LeagueRules.slug==='dirtyd'?['SUPER_FLEX']:[]),'K','DEF'];return LeagueEngine.assignLegalLineup(slots,pool(seasons,owner,year)).lineup;}
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const display=s=>s==='SUPER_FLEX'?'SUPERFLEX':s, format=n=>(n/100).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:2});
 const logo=club=>{club=String(club||'').toLowerCase();club=aliases[club]||club;return names[club]?'https://a.espncdn.com/i/teamlogos/nfl/500/'+club+'.png':'';};
 function sources(p,adapter){const manifest=globalThis.ManagerAllTimeMedia||{},m=manifest[p.id]||{}, dynamic=adapter?.(p)||{};return [...new Set(p.position==='DEF'?[m.logo,logo(p.club)]:[m.action,m.portrait,dynamic.portrait,dynamic.backup,m.logo,logo(dynamic.club||m.club)].filter(Boolean))].filter(Boolean);}
 function renderImage(p,adapter){const urls=sources(p,adapter),media=globalThis.ManagerAllTimeMedia?.[p.id],frame=media?.bounds,framed=frame&&urls[0]===media.action;const style=framed?' style="'+['iw','ih','x','y','bw','bh'].map((k,i)=>'--at-'+k+':'+Number(frame[i])).join(';')+'"':'';return '<span class="at-photo'+(framed?' at-framed':'')+'" data-kind="'+(p.position==='DEF'?'def':'player')+'"'+style+'>'+(urls.length?'<img alt="" src="'+esc(urls[0])+'" data-at-images="'+esc(JSON.stringify(urls.slice(1)))+'">':'')+'<span class="at-initials" '+(urls.length?'hidden':'')+'>'+esc(p.name?.split(/\s+/).slice(0,2).map(x=>x[0]).join('')||display(p.slot))+'</span></span>';}

 function wire(root){for(const img of root.querySelectorAll('img[data-at-images]')){const fail=()=>{img.parentElement.classList.remove('at-framed');const urls=JSON.parse(img.dataset.atImages);if(urls.length){img.dataset.atImages=JSON.stringify(urls.slice(1));img.src=urls[0];}else{img.hidden=true;img.nextElementSibling.hidden=false;}};img.addEventListener('error',fail);if(img.complete&&!img.naturalWidth)fail();}}
 function draw(root,hero,owner,seasons,year,adapter,onPlayer){if(!root.isConnected)return;
  const all=lineup(seasons,owner,year),used=all.filter(p=>p.id),total=used.reduce((n,p)=>n+p.points,0);
  const years=seasons.filter(s=>s.rows.some(r=>r.owner===owner)).map(s=>s.year).sort((a,b)=>b-a);const latest=seasons.find(s=>s.year===years[0]);const coverage=latest?' · Through '+latest.year+' W'+Math.max(...latest.rows.filter(r=>r.owner===owner).map(r=>r.week)):'';
  root.innerHTML='<div class="at-heading"><div><h3>Best Starting Lineup</h3><p>Starter points for '+esc(owner)+esc(year==='all'?coverage:'')+'.</p></div><label><span>Season</span><select aria-label="All-time roster season"><option value="all">All time</option>'+years.map(y=>'<option value="'+y+'" '+(String(y)===String(year)?'selected':'')+'>'+y+'</option>').join('')+'</select></label></div><div class="at-field"><div class="at-total"><span>Combined starter points</span><strong>'+format(total)+'</strong></div><div class="at-grid">'+all.map((p,i)=>p.id?'<button type="button" class="at-player" data-at-player="'+i+'" aria-label="'+esc(display(p.slot)+' '+p.name+', '+format(p.points)+' starter points, '+p.starts+' starts')+'"><span class="at-slot">'+display(p.slot)+'</span>'+renderImage(p,adapter)+'<span class="at-name">'+esc(p.name)+'</span><strong>'+format(p.points)+'</strong><small>'+p.starts+' starts · '+format(p.points/p.starts)+' PPG</small></button>':'<div class="at-player at-empty"><span class="at-slot">'+display(p.slot)+'</span><span>No eligible starter</span></div>').join('')+'</div></div><details class="at-note"><summary>How this roster is calculated</summary>Maximizes combined career starter points across legal lineup slots, including playoffs. Players can only appear once; bench and bye weeks do not count. FLEX and SUPERFLEX can use eligible players from any allowed position. Unfilled slots indicate no eligible recorded starter.</details>';
  root.querySelector('select').onchange=e=>draw(root,hero,owner,seasons,e.target.value,adapter,onPlayer);
  root.querySelectorAll('[data-at-player]').forEach(b=>b.onclick=()=>onPlayer?.(all[+b.dataset.atPlayer]));
  if(hero&&year==='all'){const leaders=used.filter(p=>p.position!=='DEF'&&p.position!=='K').sort((a,b)=>Number(!!globalThis.ManagerAllTimeMedia?.[b.id]?.action)-Number(!!globalThis.ManagerAllTimeMedia?.[a.id]?.action)||b.points-a.points).slice(0,3);hero.innerHTML=leaders.map(p=>'<div class="at-hero-player">'+renderImage(p,adapter)+'</div>').join('');wire(hero);}
  wire(root);
 }
 let archivePromise;
 async function mount(root,owner,adapter,onPlayer){const body=root.querySelector('.modal-body'),hero=root.querySelector('.modal-hero');if(!body||!hero)return;
  const strip=document.createElement('div');strip.className='at-hero-art';strip.setAttribute('aria-hidden','true');hero.classList.add('at-decorated');hero.append(strip);
  const section=body.querySelector('.at-section')||document.createElement('section');section.className='at-section';section.setAttribute('aria-label','All-time starting roster');section.innerHTML='<p class="at-loading">Loading all-time team…</p>';if(!section.isConnected)body.firstElementChild.after(section);
  let displayed=false;
  const archived=archivePromise||(archivePromise=Promise.all(LeagueBridge.years.map(async y=>{const r=await fetch('data/league/'+y+'.json?v=261223');if(!r.ok)throw Error('Archive unavailable');return LeagueEngine.season(await r.json());})).catch(err=>{archivePromise=null;throw err;}));
  const live=LeagueBridge.get('all');live.catch(()=>{});
  function show(s){if(!section.isConnected)return;const selected=section.querySelector('select')?.value||'all';displayed=true;draw(section,strip,owner,s,selected,adapter,onPlayer);}
  try{show(await archived);}catch{}
  try{show(await live);}catch{if(!displayed&&section.isConnected){section.innerHTML='<p class="at-loading">All-time roster unavailable. <button type="button">Retry</button></p>';section.querySelector('button').onclick=()=>{strip.remove();mount(root,owner,adapter,onPlayer);};}}
 }
 return {mount,lineup,pool,playerKey,defense,norm,sources};
})();
