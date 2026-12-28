// Shared layouts. Move the existing live nodes so roster refresh and image handlers stay attached.
window.LeagueView=(()=>{
 function switcher(parent,groups,selected,remember){
   const bar=document.createElement('div');bar.className='lv-choices';bar.setAttribute('role','group');
   bar.setAttribute('aria-label',remember?'Leaderboard category':'Profile section');
   const choices=groups.filter(([,items])=>items.some(Boolean));
   const select=label=>{
     if(remember)remember.dataset.category=label;
     choices.forEach(([name,items],i)=>{
       bar.children[i].setAttribute('aria-pressed',String(name===label));
       for(const node of items)if(node)node.hidden=name!==label;
     });
   };
   for(const [name] of choices){
     const btn=document.createElement('button');btn.type='button';btn.textContent=name;btn.onclick=()=>select(name);bar.append(btn);
   }
   parent.append(bar);
   for(const [,items] of choices)parent.append(...items.filter(Boolean));
   select(choices.some(([name])=>name===selected)?selected:choices[0][0]);
 }
 function boards(){
   const root=document.getElementById('historyDetails');
   const matches=root.querySelectorAll('.history-matchup-grid');
   const note=document.createElement('details');note.className='lv-notes';
   note.innerHTML='<summary>Scoring rules & data coverage</summary>';
   note.append(...root.querySelectorAll('.history-coverage,.history-method,.history-rule'));
   const groups=[['Performances',[root.querySelector('.history-player-grid')]],['Playoffs & awards',[root.querySelector('.history-postseason-grid')]],['Matchups',[matches[0]]],['Draft value',[matches[1]]]];
   for(const card of root.querySelectorAll('.history-stat-card')){
     const h=card.querySelector('h2');
     const titles={'Top 10 Starter Performances':'Best starts','Bottom 10 Starter Performances':'Lowest starts','Top 10 Bench Performances':'Left on the bench','Top 10 Players by Accolades':'Most decorated','Top-6 PF, Missed Playoffs':'Top six in PF · Missed out','Bottom-6 PF, Made Playoffs':'Bottom six in PF · Qualified','2nd-Highest Scorer Lost to the Highest':'No. 1 beat No. 2','2nd-Lowest Scorer Beat the Lowest':'Next to last beat last'};
     if(titles[h.textContent]){h.title=h.textContent;h.textContent=titles[h.textContent];}
     const rows=card.querySelectorAll('ol>li');
     if(rows.length&&!h.textContent.startsWith('Top 10')){
       const tag=document.createElement('span');tag.className='lv-count';tag.textContent='TOP '+rows.length;
       if(h.textContent==='Lowest starts')tag.textContent='LOW '+rows.length;
       h.append(tag);
     }
   }
   switcher(root,groups,root.dataset.category,root);root.append(note);
 }
 function profile(root,type){
   const body=root.querySelector('.modal-body'),stats=body.firstElementChild;
   root.parentElement.scrollTop=0;
   body.classList.add('lv-profile');stats.classList.add('lv-totals');
   root.querySelector('.modal-hero').classList.add('lv-hero');
   const shelf=root.querySelector('.trophy-shelf');if(shelf?.textContent.trim()==='empty')shelf.remove();
   let groups;
   const blocks=[...body.querySelectorAll('.dd-modal-block,.detail-card,.player-file-section,.za-allegiances,.scouting')];
   if(type==='player'){
     const [trophy,draft,roster,tx]=blocks;
     groups=[['Starts & rosters',[roster]],['Draft',[draft]],['Honors',[trophy]],['Moves',[tx]]];
   }else if(type==='dirty'){
     const [leaders,seasons,scout]=blocks;
     groups=[['Draft & lineup',[scout]],['Seasons',[seasons]],['Most started',[leaders]]];
   }else{
     const at=title=>blocks.find(x=>x.querySelector('h3')?.textContent===title);
     groups=[['Seasons',[at('Season Timeline')]],['Starters',[at('Most Started Players')]],['Draft',[at('Best Draft Contributors'),at('2026 Draft Class')]],['Moves',[at('2026 roster activity')]],['About',blocks.filter(x=>x.matches('.za-allegiances')||['Team Names Used','Official Rivalries'].includes(x.querySelector('h3')?.textContent))]];
   }
   if(type!=='player'){
     const roster=document.createElement('section');roster.className='at-section';roster.setAttribute('aria-label','All-time starting roster');
     groups.unshift(['All-Time Team',[roster]]);
   }
   const seen=groups.flatMap(g=>g[1]);groups.push(['More',blocks.filter(b=>!seen.includes(b))]);
   body.replaceChildren(stats);switcher(body,groups);
 }
 return {boards,profile};
})();
