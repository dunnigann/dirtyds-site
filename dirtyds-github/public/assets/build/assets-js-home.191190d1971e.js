const homeLinks=[
  ['players','Players','#players'],
  ['history','League History','#history'],
  ['standings','Standings','#seasons?year=2026'],
  ['transactions','Transactions','#transactions'],
  ['managers','Managers','#teams'],
  ['archive','Season Archive','#seasons?year=2025']
];
const footballOutline='M2 37C51 -8 141 -8 190 37C141 82 51 82 2 37Z';
let releaseHome=()=>{};

function unmountHome(){
  releaseHome();
  releaseHome=()=>{};
}

function renderHome(){
  app.innerHTML=`<section class="home-hub" aria-labelledby="home-title">
    <div class="home-hub__backdrop" aria-hidden="true">
      <svg class="home-hub__field" viewBox="0 0 1200 680" preserveAspectRatio="xMidYMid slice" fill="none">
        <rect x="42" y="80" width="1116" height="520" rx="2"/>
        <path d="M135 80v520m93-520v520m93-520v520m93-520v520m93-520v520m93-520v520m93-520v520m93-520v520m93-520v520m93-520v520m93-520v520"/>
        <path class="home-hub__hashmarks" d="M135 291h930m-930 98h930"/>
      </svg>
    </div>
    <div class="home-hub__stage">
      <svg class="home-hub__spokes" aria-hidden="true">${homeLinks.map(()=>'<line/>').join('')}</svg>
      <h1 id="home-title">Dirty D</h1>
      <nav class="home-hub__links" aria-label="League shortcuts">
        ${homeLinks.map(([id,label,href])=>`<a class="home-hub__link home-hub__link--${id}" href="${href}">
          <svg viewBox="0 0 192 74" preserveAspectRatio="none" aria-hidden="true">
            <path class="home-hub__ball" d="${footballOutline}"/>
            <path class="home-hub__laces" d="M84 17h24m-20-3v6m8-6v6m8-6v6"/>
          </svg>
          <span>${label}</span>
        </a>`).join('')}
      </nav>
    </div>
  </section>`;
  const stage=app.querySelector('.home-hub__stage');
  const heading=stage.querySelector('h1');
  const svg=stage.querySelector('.home-hub__spokes');
  const links=[...stage.querySelectorAll('a')];
  const lines=[...svg.children];
  function drawSpokes(){
    const scene=svg.getBoundingClientRect();
    if(!scene.width||!scene.height)return;
    const title=heading.getBoundingClientRect();
    const x=title.left+title.width/2-scene.left,y=title.top+title.height/2-scene.top;
    links.forEach((link,i)=>{
      const ball=link.getBoundingClientRect();
      const dx=ball.left+ball.width/2-scene.left-x,dy=ball.top+ball.height/2-scene.top-y;
      const start=Math.min((title.width/2+13)/Math.abs(dx),(title.height/2+12)/Math.abs(dy));
      const end=1-1/Math.hypot(dx/(ball.width/2+8),dy/(ball.height/2+6));
      const line=lines[i];
      if(start>=end){line.style.visibility='hidden';return;}
      line.style.visibility='';
      line.setAttribute('x1',x+dx*start);line.setAttribute('y1',y+dy*start);
      line.setAttribute('x2',x+dx*end);line.setAttribute('y2',y+dy*end);
    });
  }
  drawSpokes();
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(drawSpokes):null;
  resize?.observe(stage);resize?.observe(heading);
  const controller=new AbortController();
  window.addEventListener('resize',drawSpokes,{signal:controller.signal});
  releaseHome=()=>{resize?.disconnect();controller.abort();};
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

async function attachHomeHighlights(backdrop,signal){
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  if(motion?.matches||navigator.connection?.saveData)return;
  let removeVideo=()=>{};
  try{
    const response=await fetch('data/home-highlights.json',{signal,cache:'no-store'});
    if(!response.ok)return;
    const {src}=await response.json();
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
    video.addEventListener('error',removeVideo,{once:true});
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
    player.on(Hls.Events.ERROR,(_event,error)=>{if(error.fatal)removeVideo();});
    backdrop.append(video);
    player.loadSource(url.href);
    player.attachMedia(video);
  }catch{
    removeVideo();
    // The field backdrop also works when the browser or connection can't play the reel.
  }
}
