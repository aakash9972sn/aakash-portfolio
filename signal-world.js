'use strict';
/* Original Signal Atlas. Orthographic-like perspective projection of a
   conceptual circuit board, with a real camera path and native scroll.
   The photo tour and 3D view share a single scroll position and controls. */
(() => {
  const root=document.querySelector('[data-world]');
  const stage=root?.querySelector('.world-stage');
  const canvas=root?.querySelector('[data-world-canvas]');
  if(!root||!stage||!canvas)return;
  const ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx)return;
  root.classList.add('world-ready');
  const chapters=[
    {k:'Electronics & Communication · DTU ’28',headline:'Aakash',em:'.',description:'I design analog circuits, write RTL and build embedded systems.',cta:'View projects',href:'#work',code:'01 · SYSTEM VIEW',name:'SIGNAL ATLAS',cam:[0,0,0,21,.91,.60],accent:'#78e1dc'},
    {k:'02 / ANALOG · CIRCUIT BEHAVIOUR',headline:'Make the',em:'signal clear.',description:'Explore biasing, gain and feedback through my analog workshop notes and circuit experiments.',cta:'Analog workshop',href:'analog-circuit-analysis-design.html',code:'02 · AMPLIFICATION',name:'BIAS / GAIN',cam:[-4.3,.35,-1.45,10.4,.78,-.36],accent:'#ffd096'},
    {k:'03 / DIGITAL · RTL & LOGIC',headline:'Make the',em:'bits work.',description:'Change two signed numbers and see how sign extension and overflow work in a 16-bit adder.',cta:'Signed Adder Lab',href:'rtl-lab/signed-adder-explorer.html',code:'03 · DIGITAL DATAPATH',name:'RTL / LOGIC',cam:[2.7,.35,-3.12,9.8,.88,.22],accent:'#9ec9ff'},
    {k:'04 / EMBEDDED · HARDWARE SYSTEMS',headline:'Connect the',em:'real world.',description:'Follow a card tap from the RFID antenna to the Arduino. Try a sample ID in the interactive lab.',cta:'RFID case study',href:'rfid-card-detection.html',code:'04 · RADIO / INTERFACE',name:'RFID / SPI',cam:[4.55,.32,1.8,9.7,.80,.42],accent:'#a1f1b7'},
    {k:'05 / WORKSPACE · LEARN BY BUILDING',headline:'Turn ideas',em:'into practice.',description:'Practise a GATE paper, rehearse an interview answer or sketch a circuit in Figure Studio.',cta:'All study tools',href:'#launchpad',code:'05 · THE WORKSPACE',name:'PLAN / BUILD / VERIFY',cam:[0,0,0,19.2,.96,-.28],accent:'#b7e3ff'}
  ];
  const els={
    title:root.querySelector('[data-world-title]'),kicker:root.querySelector('[data-world-kicker]'),description:root.querySelector('[data-world-description]'),
    link:root.querySelector('[data-world-link]'),code:root.querySelector('[data-world-scene-code]'),name:root.querySelector('[data-world-scene-title]'),
    progress:root.querySelector('[data-world-progress]'),fill:root.querySelector('[data-world-progress-fill]'),motion:root.querySelector('[data-world-motion]')
  };
  const buttons=[...root.querySelectorAll('[data-world-chapter]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const wide=matchMedia('(min-height:630px)');
  const fine=matchMedia('(hover:hover) and (pointer:fine)');
  let chapter=0, position=0, target=0, frame=0, tween=false, manualPause=false, visible=true, pointer=[0,0], width=0,height=0,dpr=1,last=0;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>t*t*(3-2*t);
  const motionOff=()=>manualPause||reduced.matches;
  const view=root.querySelector('[data-world-view]');
  const shots=[...root.querySelectorAll('.world-backdrop img')];
  // Keep the original gallery and direct links intact while the cinematic
  // enhancement loads. On an asset failure the gallery remains navigable.
  let film;
  const controls=document.createElement('div');
  controls.className='film-tools';
  controls.innerHTML=`
            <button type="button" class="film-play" aria-pressed="false" hidden>Play tour</button>
            <button type="button" class="film-sound" aria-pressed="true" hidden title="Mute tour sound" aria-label="Mute tour sound">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="sound-on" d="M16 8q4 4 0 8m3-11q7 7 0 14"/><path class="sound-off" d="m16 9 6 6m0-6-6 6"/>
              </svg>
            </button>`;
  const play=controls.querySelector('.film-play');
  root.querySelector('.world-navigation').setAttribute('aria-label','Explore engineering chapters');
  async function prepareFilm(){
    const frames=['lenses','valley','silicon','metro','desk'].map(name=>{
      const image=new Image();
      image.src='assets/film/'+name+'.webp';
      return image;
    });
    try{
      await Promise.all([import('./signal-film.js?v=1'),...frames.map(image=>image.decode())]);
      film=window.createSignalFilm(ctx,frames);
      root.querySelector('.world-brand').replaceWith(controls);
      syncMode();
    }catch(error){
      console.warn('Using static portfolio gallery',error);
    }
  }
  const copy=root.querySelector('.world-text');
  let model=false,playing=false,sceneTime=0,elapsed=0,idleTimer=0;
  const interval=4600;
  const hold=1250;
  const sound=controls.querySelector('.film-sound');
  let audio,track,source;
  function silence(){
    if(source){source.stop();source.disconnect();source=null;}
  }
  function playEffects(){
    if(!playing||sound.getAttribute('aria-pressed')!=='true'||!window.signalFoley)return;
    try{
      audio??=new AudioContext();
      audio.resume().catch(()=>{sound.hidden=true;});
      if(!track){
        const rate=24000,duration=4*interval/1000;
        track=audio.createBuffer(1,Math.round(rate*duration),rate);
        track.copyToChannel(window.signalFoley(rate,duration,interval/1000,hold/1000),0);
      }
      silence();
      source=audio.createBufferSource();
      source.buffer=track;
      source.connect(audio.destination);
      source.start(0,Math.min(track.duration,elapsed/1000));
    }catch{sound.hidden=true;}
  }
  sound.addEventListener('click',()=>{
    const on=sound.getAttribute('aria-pressed')!=='true';
    sound.setAttribute('aria-pressed',String(on));
    sound.setAttribute('aria-label',on?'Mute tour sound':'Enable tour sound');
    sound.title=on?'Mute tour sound':'Enable tour sound';
    if(on)playEffects();else silence();
  });

  function stopTour(){
    if(!playing)return;
    playing=false;silence();
    play.textContent='Play tour';
    play.setAttribute('aria-pressed','false');
  }
  function advance(dt){
    elapsed+=dt;
    const step=Math.floor(elapsed/interval);
    const travel=clamp((elapsed%interval-hold)/(interval-hold),0,1);
    target=position=Math.min(4,step+travel);
    tween=false;
    if(root.classList.contains('world-scroll-enabled')){
      const start=root.getBoundingClientRect().top+scrollY;
      window.scrollTo({top:start+(root.offsetHeight-stage.offsetHeight)*position/4,behavior:'instant'});
    }
    show(Math.round(position));
    if(position===4)stopTour();
  }
  play.addEventListener('click',()=>{
    if(playing){stopTour();choose(Math.round(position));return;}
    if(motionOff())return;
    if(model)view.click();
    if(position>3.94){choose(0);position=0;}
    elapsed=position<.03?0:Math.floor(position)*interval+hold+(position%1)*(interval-hold);
    playing=true;playEffects();play.textContent='Stop tour';play.setAttribute('aria-pressed','true');
    last=performance.now();schedule();
  });
  for(const name of ['wheel','touchstart','pointerdown','keydown']){
    window.addEventListener(name,e=>{
      if(play.contains(e.target)||sound.contains(e.target)||e.key==='Tab')return;
      stopTour();
    },{passive:true});
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stopTour();
    else schedule();
  });
  shots.forEach(img=>img.addEventListener('load',()=>schedule()));
  view.addEventListener('click',()=>{
    stopTour();
    model=!model;
    root.classList.toggle('model-view',model);
    view.setAttribute('aria-pressed',String(model));
    view.lastChild.textContent=model?' Film view':' 3D view';
    schedule();
  });
  function syncMode(){
    root.classList.toggle('world-scroll-enabled',wide.matches&&!reduced.matches);
    root.classList.toggle('world-paused',motionOff());
    els.motion.textContent=reduced.matches?'Reduced motion on':manualPause?'Resume motion':'Pause motion';
    els.motion.setAttribute('aria-pressed',String(motionOff()));
    els.motion.disabled=reduced.matches;
    play.hidden=motionOff()||!film;
    sound.hidden=play.hidden||!window.AudioContext;
    if(motionOff()){stopTour();position=target=Math.round(target);pointer=[0,0];}
    schedule();
  }
  function show(n){
    n=clamp(n,0,chapters.length-1);
    if(chapter===n&&root.dataset.worldActive===String(n))return;
    chapter=n;
    const s=chapters[n];root.dataset.worldActive=String(n);
    const quick=root.querySelector('.world-quick');
    quick.firstChild.textContent=n===4?'Test Centre ':'Study tools ';
    quick.href=n===4?'test-centre/':'#launchpad';
    quick.lastElementChild.textContent=n===4?'↗':'↓';
    els.kicker.textContent=s.k;
    const em=document.createElement('em');em.textContent=s.em;
    els.title.replaceChildren(document.createTextNode(s.headline+(n?' ':'')),em);
    els.description.textContent=s.description;
    const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.textContent=s.href.startsWith('#')?'↓':'↗';
    els.link.replaceChildren(document.createTextNode(s.cta+' '),arrow);els.link.href=s.href;
    els.code.textContent=s.code;els.name.textContent=s.name;els.progress.textContent=String(n+1).padStart(2,'0')+' / 05';
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
    root.style.setProperty('--world-accent',s.accent);
  }
  function scrollState(){
    if(playing||!root.classList.contains('world-scroll-enabled'))return;
    const r=root.getBoundingClientRect(), total=Math.max(1,root.offsetHeight-stage.offsetHeight);
    const sticky=parseFloat(getComputedStyle(stage).top)||0;
    // Camera progresses with native scrolling, not intercepted scroll events.
    const next=clamp((sticky-r.top)/total,0,1)*(chapters.length-1);
    if(target===next)return;
    target=next;
    if(motionOff())target=Math.round(target);
    if(motionOff())show(target);
    tween=!motionOff();schedule();
  }
  function choose(n){
    stopTour();
    n=clamp(n,0,chapters.length-1);
    if(root.classList.contains('world-scroll-enabled')){
      const start=root.getBoundingClientRect().top+scrollY-(parseFloat(getComputedStyle(stage).top)||0);
      const distance=Math.max(0,root.offsetHeight-stage.offsetHeight);
      window.scrollTo({top:start+(distance*n/(chapters.length-1)),behavior:'instant'});
    }
    target=n;
    if(motionOff()||Math.abs(position-target)>1.1){position=target;show(n);}
    tween=!motionOff();schedule();
  }
  buttons.forEach((b,i)=>{
    b.addEventListener('click',()=>choose(i));
    b.addEventListener('keydown',e=>{
      const n=e.key==='ArrowRight'?(i+1)%buttons.length:e.key==='ArrowLeft'?(i+buttons.length-1)%buttons.length:e.key==='Home'?0:e.key==='End'?buttons.length-1:-1;
      if(n<0)return;e.preventDefault();buttons[n].focus({preventScroll:true});choose(n);
    });
  });
  els.motion.addEventListener('click',()=>{manualPause=!manualPause;syncMode();});
  window.addEventListener('scroll',scrollState,{passive:true});
  window.addEventListener('resize',()=>{resize();scrollState();},{passive:true});
  for(const m of [wide,reduced])m.addEventListener?.('change',()=>{syncMode();resize();scrollState()});
  stage.addEventListener('pointermove',e=>{
    if(!fine.matches||motionOff())return;
    const r=stage.getBoundingClientRect();
    pointer=[clamp((e.clientX-r.left)/r.width-.5,-.5,.5),clamp((e.clientY-r.top)/r.height-.5,-.5,.5)];schedule();
  },{passive:true});
  stage.addEventListener('pointerleave',()=>{pointer=[0,0];schedule()});
  if('IntersectionObserver' in window)new IntersectionObserver(items=>{
    visible=items[0].isIntersecting;if(visible)schedule();
  },{threshold:0}).observe(stage);
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(stage);
  function resize(){
    const r=stage.getBoundingClientRect();width=Math.max(1,r.width);height=Math.max(1,r.height);
    dpr=Math.min(1.65,window.devicePixelRatio||1,1600/Math.max(width,height));canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    schedule();
  }

  // World coordinate system: x (left/right), y (height), z (front/back).
  // A compact scene graph of shaded solid shapes and circuit traces.
  const scene=[];
  const V=(x,y,z)=>[x,y,z];
  let solidLayer=2;
  const poly=(p,fill,stroke='',weight=.7,layer=solidLayer)=>scene.push({kind:'poly',p,fill,stroke,weight,layer});
  const line=(p,stroke,weight=1,glow=0)=>scene.push({kind:'line',p,stroke,weight,glow,layer:1});
  const label=(x,y,z,text,color='#9fbdca',size=10)=>scene.push({kind:'text',p:[V(x,y,z)],text,color,size,layer:4});
  const topPalette={top:'#244459',front:'#152937',right:'#101c2a',back:'#162e42',left:'#263849',edge:'#456779'};
  const brass={top:'#d6bc78',front:'#8f7747',right:'#635136',back:'#a58d51',left:'#b09b65',edge:'#d7c38e'};
  const chip={top:'#415566',front:'#182a39',right:'#12212c',back:'#223c4a',left:'#263c4b',edge:'#68869a'};
  const pale={top:'#88c5d5',front:'#3b8395',right:'#245665',back:'#3b7784',left:'#4d95a9',edge:'#b4e1ea'};
  const orange={top:'#ce9b68',front:'#795238',right:'#513e2e',back:'#956444',left:'#966f4e',edge:'#f6c293'};
  const ceramic={top:'#b9b5a7',front:'#6b6762',right:'#4e514f',back:'#85847d',left:'#93968e',edge:'#d3d0c2'};
  const green={top:'#4e8c7d',front:'#20524d',right:'#143a38',back:'#286a5d',left:'#367d6f',edge:'#80b5a1'};
  function box(x,y,z,w,h,d,m){
    const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,t=y+h;
    const A=V(a,y,c),B=V(b,y,c),C=V(b,y,e),D=V(a,y,e),E=V(a,t,c),F=V(b,t,c),G=V(b,t,e),H=V(a,t,e);
    poly([A,B,F,E],m.back,m.edge,.5);poly([B,C,G,F],m.right,m.edge,.52);
    poly([C,D,H,G],m.front,m.edge,.6);poly([D,A,E,H],m.left,m.edge,.5);poly([E,F,G,H],m.top,m.edge,.75);
  }
  function rect(x,z,w,d,y,fill,stroke='',weight=.5){poly([V(x-w/2,y,z-d/2),V(x+w/2,y,z-d/2),V(x+w/2,y,z+d/2),V(x-w/2,y,z+d/2)],fill,stroke,weight,y>.30?3:1)}
  function path(coords,y,color,weight=.8,glow=0){line(coords.map(([x,z])=>V(x,y,z)),color,weight,glow)}
  function pad(x,z,w=.12,d=.12){rect(x,z,w,d,.101,'#c6aa74','#f5d69c',.4)}
  function smallChip(x,z,w=1,d=.65,accent=pale){
    box(x,.11,z,w+.34,.06,d+.3,topPalette);box(x,.17,z,w,.30,d,chip);
    box(x,.48,z,w*.68,.035,d*.65,accent);
    for(let i=0;i<5;i++){const px=x-w/2+.12+i*(w-.24)/4;box(px,.12,z-d/2-.085,.075,.055,.17,brass);box(px,.12,z+d/2+.085,.075,.055,.17,brass);}
  }
  // Floating board layers and gold edge. Back plane is rendered before
  // components, so a large far board polygon can never obscure mounted ICs.
  solidLayer=0;
  box(0,-.57,0,14.6,.08,9.5,{top:'#1e4054',front:'#0d202d',right:'#122b3a',back:'#132c3b',left:'#1c3648',edge:'#457483'});
  box(0,-.40,0,14.3,.10,9.2,brass);
  box(0,-.26,0,14.15,.35,9.05,{top:'#1b3c47',front:'#18303c',right:'#112632',back:'#172e3b',left:'#23444f',edge:'#407483'});
  solidLayer=2;
  rect(0,0,13.8,8.7,.091,'#204a50','#638e88',.9);
  // Fine silk grid and vias, deterministic placement.
  for(let x=-6.6;x<=6.6;x+=.55){path([[x,-4.2],[x,4.2]],.094,'#365c5b',.30)}
  for(let z=-4.2;z<=4.2;z+=.55){path([[-6.6,z],[6.6,z]],.094,'#365c5b',.30)}
  for(let i=0;i<44;i++){
    const x=-6.5+(i%11)*1.3,z=-4+Math.floor(i/11)*2.53;pad(x,z,.07,.07);
  }
  // Copper trace routing, individual lanes and vias.
  for(let i=0;i<9;i++){
    const y=-.8+i*.24;
    path([[-6.65,y],[-5.45,y],[-4.95,y+.42],[-2.45,y+.42],[-1.86,y-.13],[-1.3,y-.13]],.11,'#98794b',1.1);
    path([[1.3,y-.13],[1.87,y-.13],[2.43,y-.66],[3.3,y-.66],[4.08,y+.13],[6.6,y+.13]],.11,'#8eac91',1);
  }
  for(let i=0;i<10;i++){
    let x=-1.21+i*.27;
    path([[x,-1.4],[x,-2.04],[x-.3,-2.5],[x-.3,-3.94]],.11,'#8fb3a7',.9);
    path([[x,1.38],[x,2.28],[x+.31,2.7],[x+.31,4.19]],.11,'#ae8b59',.9);
  }
  // Central silicon package: base, interposer, ceramic cap, die.
  box(0,.10,0,3.25,.18,2.9,topPalette);
  for(let i=0;i<13;i++){
    const t=-1.40+i*.23;box(t,.13,-1.51,.085,.07,.30,brass);box(t,.13,1.51,.085,.07,.30,brass);
    const z=-1.27+i*.21;box(-1.69,.13,z,.30,.07,.082,brass);box(1.69,.13,z,.30,.07,.082,brass);
  }
  box(0,.28,0,2.97,.40,2.62,chip);box(0,.68,0,2.63,.10,2.29,pale);
  box(0,.78,0,2.32,.14,1.98,{top:'#203b51',front:'#162738',right:'#142735',back:'#264257',left:'#2b4c5c',edge:'#9bc5d3'});
  for(let i=0;i<7;i++)for(let j=0;j<5;j++){
    const x=-.94+i*.31,z=-.71+j*.35;rect(x,z,.27,.31,.925,(i+j)%4===0?'#76bfc4':(i+j)%3===0?'#436e88':'#385c74','#8abcc4',.35);
  }
  rect(0,0,.96,.54,.932,'#152f45','#b5d3d8',.9);
  label(0,.951,0,'SIGNAL / DIE','#c5e7ed',9);
  // Analog zone — op-amp-inspired conceptual package and discrete components.
  smallChip(-4.4,-1.55,1.65,1.0,orange);
  for(let i=0;i<6;i++){const x=-5.7+i*.42;box(x,.11,.50,.22,.27,.44,i%2?ceramic:orange);pad(x,.82,.18,.14)}
  rect(-4.4,-2.95,2.4,.78,.12,'#102c37','#a48460',.5);
  const wave=[];for(let i=0;i<=40;i++){let t=i/40;wave.push(V(-5.5+2.2*t,.135,-2.95+Math.sin(t*4*Math.PI)*.23));}
  line(wave,'#ffcb91',2,4);
  path([[-5.6,-1.5],[-5.9,-1.5],[-5.9,-.6],[-3.1,-.6],[-3.1,-1.45],[-3.55,-1.45]],.13,'#efbb79',1.8,3);
  label(-4.25,.12,1.12,'ANALOG / BIAS','#d9be93',10);
  // Digital zone — register bank and conceptual routing mesh.
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const x=1.9+i*.55,z=-3.8+j*.56;box(x,.10,z,.42,.16,.42,(i+j)%3===0?pale:chip);
    if(i<3)path([[x+.23,z],[x+.32,z]],.13,'#ace0f0',1.1);
    if(j<2)path([[x,z+.24],[x,z+.30]],.13,'#ace0f0',1.1);
  }
  smallChip(4.75,-2.1,1.1,.8,pale);
  for(let i=0;i<7;i++){const x=1.1+i*.47;pad(x,-4.15,.18,.12)}
  label(2.85,.13,-4.08,'DIGITAL / RTL','#b6d5f5',10);
  // Radio zone — concentric coil turns with discrete IC and matching network.
  for(let i=0;i<6;i++){
    const w=2.6-i*.27,d=2.6-i*.27,cx=4.55,cz=1.88;
    path([[cx-w/2,cz-d/2],[cx+w/2,cz-d/2],[cx+w/2,cz+d/2],[cx-w/2,cz+d/2],[cx-w/2,cz-d/2]],.14+i*.001,i%2?'#baaa76':'#a6cc91',1.7);
  }
  smallChip(4.55,1.88,.82,.58,green);
  for(let i=0;i<4;i++){box(6.35,.12,.72+i*.54,.21,.11,.28,ceramic)}
  label(4.55,.12,3.54,'RFID / FIELD','#b5dfb3',10);
  // Input edges, mounting pads and surface mount.
  for(let i=0;i<15;i++)for(const z of [-4.32,4.32]){box(-6.05+i*.86,.10,z,.30,.07,.19,brass)}
  for(const x of [-6.63,6.63])for(const z of [-4.02,4.02]){rect(x,z,.32,.32,.13,'#c7be9c','#e4d7b3',1);rect(x,z,.17,.17,.14,'#122831','#998f76',.5)}
  for(const [x,z] of [[-5.9,2.0],[-4.7,2.4],[-3.25,2.2],[-3.05,-3.35],[5.7,-3.6],[2.1,3.62],[-1.8,3.4]]){
    box(x,.11,z,.45,.21,.30,ceramic);pad(x-.25,z,.12,.19);pad(x+.25,z,.12,.19);
  }
  label(-5.2,.13,3.7,'ECE / REFERENCE WORLD','#9bd0c9',11);

  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>{const d=Math.hypot(...a)||1;return a.map(x=>x/d)};
  function draw(p){
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    const mobile=width<=820;
    const a=Math.min(chapters.length-1,Math.floor(p)),b=Math.min(chapters.length-1,a+1),t=smooth(p-a);
    const c=chapters[a].cam.map((x,i)=>lerp(x,chapters[b].cam[i],t));
    const [tx,ty,tz,dist,pitch,yaw]=c;
    const angle=yaw+(motionOff()?0:pointer[0]*.22),elev=pitch+(motionOff()?0:-pointer[1]*.10);
    const target3=V(tx,ty,tz);
    const eye=V(tx+Math.sin(angle)*Math.cos(elev)*dist,ty+Math.sin(elev)*dist,tz+Math.cos(angle)*Math.cos(elev)*dist);
    const forward=norm(sub(target3,eye)),right=norm(cross(forward,V(0,1,0))),up=cross(right,forward);
    const cx=mobile?width*.50:width*.715,cy=mobile?height*.32:height*.49;
    const focal=mobile?Math.min(width*1.20,height*.78):Math.min(width*.78,height*1.04);
    const project=pt=>{
      const v=sub(pt,eye),d=dot(v,forward);
      if(d<.18)return null;
      return [cx+dot(v,right)*focal/d,cy-dot(v,up)*focal/d,d,focal/d];
    };
    // Atmospheric light cone + separate vignette in CSS to maintain text contrast.
    const grad=ctx.createRadialGradient(cx,cy,12,cx,cy,Math.max(width,height)*.65);
    grad.addColorStop(0,chapters[Math.round(p)].accent+'32');grad.addColorStop(.45,'rgba(38,100,139,.10)');grad.addColorStop(1,'rgba(4,16,24,0)');
    ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);
    // Geometric starfield is deliberately fixed, with tiny depth cues.
    for(let i=0;i<48;i++){
      const x=((i*137.3)%width),y=((i*79.8+13)%height);
      ctx.fillStyle=i%4?'rgba(156,211,220,.14)':'rgba(180,238,237,.28)';ctx.fillRect(x,y,i%5===0?2:1,i%5===0?2:1);
    }
    // Board contact shadow, soft by construction.
    const sh=ctx.createRadialGradient(cx,cy+height*.23,10,cx,cy+height*.23,Math.min(width,height)*.48);
    sh.addColorStop(0,'rgba(0,0,0,.48)');sh.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=sh;ctx.fillRect(0,0,width,height);
    const shapes=[];
    for(const s of scene){
      const pp=s.p.map(project);if(pp.some(v=>!v))continue;
      const depth=pp.reduce((n,v)=>n+v[2],0)/pp.length;
      shapes.push({...s,pp,depth});
    }
    // A luminous signal travels along a single route through the layers.
    const route=[[-6.55,0],[-5.25,0],[-4.7,-.5],[-2.3,-.5],[-1.5,0],[1.5,0],[2.25,-.55],[3.25,-.55],[4.0,.2],[6.4,.2]];
    const projected=route.map(v=>project(V(v[0],.22,v[1])));
    if(!projected.some(v=>!v))shapes.push({kind:'line',pp:projected,depth:projected.reduce((n,v)=>n+v[2],0)/projected.length,stroke:chapters[Math.round(p)].accent,weight:1.8,glow:8,layer:1});
    shapes.sort((a,b)=>a.layer-b.layer||b.depth-a.depth);
    for(const s of shapes){
      const pp=s.pp;
      if(s.kind==='text'){
        const [x,y,d,scale]=pp[0];if(scale<25)continue;
        ctx.font='600 '+clamp(s.size*scale/52,7,12)+'px "JetBrains Mono", monospace';ctx.textAlign='center';ctx.fillStyle=s.color;ctx.fillText(s.text,x,y);continue;
      }
      ctx.beginPath();ctx.moveTo(pp[0][0],pp[0][1]);for(let i=1;i<pp.length;i++)ctx.lineTo(pp[i][0],pp[i][1]);
      if(s.kind==='poly'){ctx.closePath();ctx.fillStyle=s.fill;ctx.fill();if(s.stroke){ctx.strokeStyle=s.stroke;ctx.lineWidth=s.weight;ctx.stroke()}}
      else {ctx.strokeStyle=s.stroke;ctx.lineWidth=s.weight;ctx.lineCap='round';ctx.lineJoin='round';if(s.glow){ctx.shadowBlur=s.glow;ctx.shadowColor=s.stroke}ctx.stroke();ctx.shadowBlur=0}
    }
    // Focus ring on the selected subsystem (a conceptual camera HUD, not test output).
    const focus=[V(0,.98,0),V(-4.4,.62,-1.55),V(2.9,.42,-3.3),V(4.55,.59,1.88),V(0,.98,0)];
    const i=Math.round(p),q=project(focus[i]);
    // One moving light pulse follows the native scroll position. No autoplay.
    if(!projected.some(v=>!v)){
      const travel=clamp(p/4,0,1)*(projected.length-1),k=Math.min(projected.length-2,Math.floor(travel)),frac=travel-k;
      const x=lerp(projected[k][0],projected[k+1][0],frac),y=lerp(projected[k][1],projected[k+1][1],frac);
      ctx.fillStyle='#e2fff5';ctx.shadowColor=chapters[i].accent;ctx.shadowBlur=12;ctx.beginPath();ctx.arc(x,y,3.3,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    }
    if(q&&!mobile){
      const size=clamp(q[3]*.42,18,45);
      ctx.strokeStyle=chapters[i].accent;ctx.globalAlpha=.72;
      ctx.lineWidth=1;ctx.beginPath();ctx.arc(q[0],q[1],size,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.moveTo(q[0]+size,q[1]);ctx.lineTo(q[0]+size+19,q[1]);ctx.lineTo(q[0]+size+34,q[1]-15);ctx.stroke();ctx.globalAlpha=1;
    }
  }
  function schedule(){
    if(!frame&&visible&&!document.hidden){
      clearTimeout(idleTimer);
      frame=requestAnimationFrame(render);
    }
  }
  function render(now){
    frame=0;
    const dt=clamp(now-last,1,playing?350:85);last=now;
    if(!motionOff())sceneTime+=dt/1000;
    if(playing)advance(dt);
    else if(motionOff())position=target;
    else if(tween)position=lerp(position,target,1-Math.exp(-dt/90));
    if(Math.abs(position-target)<.001){position=target;tween=false;}
    if(!playing&&tween&&Math.round(target)!==chapter)show(Math.round(position));
    if(!playing&&!tween&&chapter!==Math.round(position))show(Math.round(position));
    els.fill.style.width=(20+position*20)+'%';
    const drawn=Boolean(film);
    const distance=Math.abs(position-Math.round(position));
    const fade=model||motionOff()||!drawn?0:smooth(clamp((distance-.11)/.20,0,1));
    root.style.setProperty('--travel',fade);
    copy.style.opacity=1-fade;
    copy.style.transform='translateY('+(-24*fade)+'px)';
    copy.inert=fade>.93;
    canvas.style.visibility=model||drawn?'visible':'hidden';
    if(model)draw(position);
    else if(drawn)film(position,width,height,dpr,sceneTime,pointer);
    else shots.forEach((img,i)=>{img.style.opacity=i===chapter?1:0;});
    if(playing||tween)schedule();
    else if(!model&&!motionOff()&&visible&&!document.hidden&&drawn)
      idleTimer=setTimeout(schedule,42);
  }
  show(0);syncMode();resize();scrollState();
  prepareFilm();
})();
