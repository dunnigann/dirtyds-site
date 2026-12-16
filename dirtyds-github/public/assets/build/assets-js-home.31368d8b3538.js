const homeLinks=[
  ['standings','Standings','#seasons?year=2026','M3 20h18M5 16V9h3v7m3 0V4h3v12m3 0v-5h3v5'],
  ['power','Power rankings','#power?author=jack','M4 17 11 10l4 4 6-8m-6 0h6v6'],
  ['playoffs','Playoff predictor','#playoffs','M3 4h5v6H3m5-3h5v10H8m-5-3h5v6H3m10-8h8'],
  ['transactions','Transactions','#transactions','M3 7h18l-4-4M21 17H3l4 4'],
  ['managers','Managers','#teams','M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 21a8 7 0 0 1 16 0M18 5q6 3 0 7m1 3q3 1 3 5'],
  ['players','Players','#players','M3 20Q1 2 21 3 23 22 3 20ZM8 15l8-8m-4 0 4 4m-7-1 4 4m-7-1 4 4']
];
let releaseHome=()=>{};
function unmountHome(){releaseHome();releaseHome=()=>{};}

function renderHome(){
  const honors=window.DIRTY_DS_HONORS||[],champ=honors[0];
  const icon=(path)=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const cup=icon('M6 3h12v5a6 7 0 0 1-12 0ZM6 5H2q0 7 5 7M18 5h4q0 7-5 7m-5 3v5m-4 1h8');
  const arrow=icon('M4 12h16m-7-7 7 7-7 7');
  app.innerHTML=`<section class="home-hub" aria-labelledby="home-title">
    <div class="dd-cover">
      <div class="home-hub__backdrop" aria-hidden="true">
        <svg class="dd-grass" viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid slice">
         <pattern id="yard" width="150" height="640" patternUnits="userSpaceOnUse">
          <path d="M1 0v640M0 225h150M0 415h150" stroke="#fff" stroke-width="2" fill="none"/>
          <path d="M0 216h150M0 424h150" stroke="#fff" stroke-width="18" stroke-dasharray="2 28"/>
         </pattern>
         <rect width="1500" height="900" transform="translate(-120 -120) skewX(-18)" fill="url(#yard)"/>
        </svg>
      </div>
      <div class="dd-poster">
        <div class="dd-est"><i></i> Est. 2018</div>
        <h1 id="home-title">Dirty D</h1>
        ${champ?`<a class="dd-reigning" href="#history">${cup}<span><small>${champ.year} champion</small><strong>${e(champ.owner)} <b> / </b> ${e(champ.team)}</strong></span></a>`:''}
        <nav aria-label="Featured pages" class="dd-ctas">
          <a href="#matchups">Matchups ${arrow}</a><a href="#season2026">Weekly review ${arrow}</a>
        </nav>
      </div>
      <nav class="dd-vault" aria-label="Season archive">
        <a class="home-hub__link--archive" href="#seasons?year=2025">Season archive ${arrow}</a>
        <div class="dd-years">${honors.map(({year,team,owner})=>`<a href="#seasons?year=${year}" aria-label="${year} season, champion ${e(owner)}, ${e(team)}">
          <time>${year}</time><span>${e(owner)}<small>${e(team)}</small></span>${arrow}
        </a>`).join('')}</div>
      </nav>
    </div>
    <nav class="dd-dock" aria-label="League shortcuts">${homeLinks.map(([id,label,href,path])=>`<a class="home-hub__link--${id}" href="${href}">${icon(path)}<span>${label}</span></a>`).join('')}</nav>
  </section>`;
  const controller=new AbortController();
  releaseHome=()=>controller.abort();
  attachHomeHighlights(app.querySelector('.home-hub__backdrop'),controller.signal);
}

let homeHlsLoad;

function loadHomeHls(){
  if(window.Hls)return Promise.resolve(window.Hls);
  if(!homeHlsLoad){
    homeHlsLoad=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='assets/vendor/hls-1.7.4.light.min.js';
      script.onload=()=>{
        if(window.Hls)resolve(window.Hls);
        else reject(new Error('Highlight player did not load'));
      };
      script.onerror=()=>{
        script.remove();
        reject(new Error('Highlight player did not load'));
      };
      document.head.append(script);
    }).catch(error=>{
      homeHlsLoad=null;
      throw error;
    });
  }
  return homeHlsLoad;
}

async function attachHomeHighlights(backdrop,signal,backup=false){
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  if(motion?.matches||navigator.connection?.saveData)return;
  let removeVideo=()=>{};
  try{
    const response=await fetch('data/home-highlights.json',{signal,cache:'no-store'});
    if(!response.ok)return;
    const config=await response.json();
    const src=backup?config.fallback:config.src;
    if(typeof src!=='string'||!src.trim()||signal.aborted||motion?.matches)return;
    const url=new URL(src,document.baseURI);
    if(url.protocol!=='https:'&&url.origin!==location.origin)return;
    const video=document.createElement('video');
    video.className='home-hub__highlights';
    video.autoplay=true;video.loop=true;video.muted=true;video.defaultMuted=true;
    video.playsInline=true;video.disablePictureInPicture=true;video.disableRemotePlayback=true;
    let player,disposed=false;
    removeVideo=()=>{
      if(disposed)return;
      disposed=true;
      player?.destroy();
      if(!video.isConnected)return;
      video.pause();video.removeAttribute('src');video.load();video.remove();
    };
    signal.addEventListener('abort',removeVideo,{once:true});
    motion?.addEventListener?.('change',event=>{if(event.matches)removeVideo();},{signal});
    function retry(){
      if(disposed)return;
      removeVideo();
      if(!backup&&config.fallback&&!signal.aborted)attachHomeHighlights(backdrop,signal,true);
    }
    video.addEventListener('error',retry,{once:true});
    video.addEventListener('playing',()=>video.classList.add('is-playing'),{once:true});
    const isHls=/\.m3u8$/i.test(url.pathname);
    if(!isHls||video.canPlayType('application/vnd.apple.mpegurl')){
      video.src=url.href;
      backdrop.append(video);
      return;
    }
    // Stream only the current portion of the reel on browsers without native HLS.
    const Hls=await loadHomeHls();
    if(disposed||signal.aborted||motion?.matches||!Hls.isSupported())return removeVideo();
    player=new Hls({maxBufferLength:50,maxMaxBufferLength:65,maxBufferSize:8*1024*1024,backBufferLength:35});
    player.on(Hls.Events.ERROR,(_event,error)=>{if(error.fatal)retry();});
    backdrop.append(video);
    player.loadSource(url.href);
    player.attachMedia(video);
  }catch{
    removeVideo();
    // The field backdrop also works when the browser or connection can't play the reel.
  }
}
