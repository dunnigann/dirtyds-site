// One route directory supplies the page finder, sibling links and footer.
(() => {
  const body=document.body, z=body.dataset.league==='zynfl', key=body.dataset.league+'-appearance';
  const routes=[
    ['Season',[
      ['season2026',z?'Weekly recap':'Weekly review'],
      ['matchups','Matchups'],[z?'standings':'seasons?year=2026','Standings'],
      [z?'powerRankings':'power','Power rankings'],[z?'playoffPredictor':'playoffs','Playoff predictor'],
      ['transactions','Transactions']
    ]],
    ['League',[['teams','Teams & managers'],['players','Players'],['draft','Draft Central'],...(z?[['rivalry','Rivalries'],['gallery','Gallery']]:[])]],
    ['History',[['history','Hall of Fame'],['superlatives','Superlatives'],[z?'detailedStatistics':'history-stats','Detailed statistics'],[z?'seasons':'seasons?year=2025','All seasons']]]
  ];
  const link=([hash,name])=>`<a href="#${hash}">${name}</a>`;
  const header=document.querySelector('.site-header'),footer=document.querySelector('.site-footer');
  const icon=path=>`<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const search=icon('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6');
  const sun=icon('M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5');
  const moon=icon('M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z');
  const menu=header.querySelector('#mobileMenu');
  menu.innerHTML=icon('M3 6h18M3 12h18M3 18h18');
  menu.insertAdjacentHTML('beforebegin',`<div class="pb-tools"><button id="pb-find" aria-label="Find a page" title="Find a page (/)" aria-haspopup="dialog">${search}</button><button id="pb-theme"></button></div>`);
  const theme=header.querySelector('#pb-theme'),system=window.matchMedia?.('(prefers-color-scheme: light)');
  let preference;
  try{preference=localStorage.getItem(key)}catch{}
  function paint(){
    const light=preference?preference==='light':!!system?.matches;
    document.documentElement.dataset.view=light?'light':'dark';
    theme.innerHTML=light?moon:sun;
    theme.title='Switch to '+(light?'dark':'light')+' mode';
    theme.setAttribute('aria-label',theme.title);
    document.querySelector('meta[name=theme-color]').content=light?'#f7f8fa':'#10151f';
    window.dispatchEvent(new Event('appearancechange'));
  }
  paint();
  system?.addEventListener?.('change',paint);
  theme.onclick=()=>{
    preference=document.documentElement.dataset.view==='dark'?'light':'dark';
    try{localStorage.setItem(key,preference)}catch{}
    paint();
  };
  const brand=z?'ZYNFL':'Dirty D';
  const groups=routes.map(([group,items])=>`<div><strong>${group}</strong>${items.map(link).join('')}</div>`).join('');
  const meta=footer.querySelector('#footerMeta');
  footer.innerHTML=`<div class="pb-end"><div><a class="pb-word" href="#home">${brand}</a><a href="#home">Home ↗</a><button type="button">Back to top ↑</button></div>${groups}</div><div class="pb-field" aria-hidden="true">${[10,20,30,40,50,40,30,20,10].map(n=>'<span>'+n+'</span>').join('')}</div>`;
  footer.querySelector('.pb-end>div').append(meta);
  footer.querySelector('button').onclick=()=>{window.scrollTo({top:0,behavior:'instant'});header.querySelector('a').focus({preventScroll:true})};
  const dialog=document.createElement('dialog');
  dialog.className='pb-search';
  dialog.setAttribute('aria-label','Find a page');
  dialog.innerHTML=`<div class="pb-bar">${search}<input autofocus type="search" placeholder="Find a page" aria-label="Find a page"><button aria-label="Close page finder">×</button></div><nav aria-label="Page results" class="pb-end"><div><strong>${brand}</strong><a href="#home">Home</a></div>${groups}</nav><p hidden role="status">No matching pages</p>`;
  body.append(dialog);
  const input=dialog.querySelector('input');
  function filter(){
    const term=input.value.trim().toLowerCase();
    for(const group of dialog.querySelectorAll('nav>div')){
      const title=group.querySelector('strong').textContent.toLowerCase();
      for(const a of group.querySelectorAll('a'))a.hidden=!(title+' '+a.textContent.toLowerCase()+' '+a.hash.toLowerCase()).includes(term);
      group.hidden=!group.querySelector('a:not([hidden])');
    }
    dialog.querySelector('p').hidden=!!dialog.querySelector('a:not([hidden])');
  }
  input.oninput=filter;
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();dialog.querySelector('a:not([hidden])')?.click()}};
  function find(){
    if(menu.getAttribute('aria-expanded')==='true')menu.click();
    input.value='';filter();dialog.showModal();input.focus();
  }
  header.querySelector('#pb-find').onclick=find;
  dialog.onclick=e=>{if(e.target===dialog||e.target.closest('button,a'))dialog.close()};
  document.addEventListener('keydown',e=>{
    if(e.key==='/'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!dialog.open&&document.getElementById('modalBackdrop').hidden&&!e.target.closest('input,select,textarea,[contenteditable]')){
      e.preventDefault();find();
    }
  });
  const row=document.createElement('nav');
  row.className='pb-siblings';
  row.setAttribute('aria-label','Related pages');
  header.after(row);
  function highlight(){
    const route=location.hash.slice(1)||'home',page=route.split('?')[0];
    const active=([hash])=>hash===route||(hash===page)||(page==='seasons'&&hash.startsWith('seasons?year=2025')&&!route.includes('year=2026'));
    const siblings=routes.find(([,items])=>items.some(active));
    const items=siblings?.[1]||[];
    row.hidden=!siblings;
    row.innerHTML=items.map(item=>active(item)?`<a href="#${item[0]}" aria-current="page">${item[1]}</a>`:link(item)).join('');
    const name=items.find(active)?.[1];
    document.title=name?name+' · '+brand:brand;
  }
  highlight();
  window.addEventListener('hashchange',highlight);
  new MutationObserver(highlight).observe(document.getElementById('app'),{childList:true});
})();
