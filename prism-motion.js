/* Prism: a short, original glass fracture projected through a virtual camera.
   Decorative only: no click cancellation, network, navigation delay or exam hooks. */
(() => {
  'use strict';
  const DURATION = 560;
  const ACTION_SELECTOR = 'button,a[href],summary,input[type=button],input[type=submit],input[type=reset],input[type=image],input[type=radio],input[type=checkbox],[role=button],[role=tab],[role=link],[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio],[role=radio],[role=checkbox]';
  const PROFILES = Object.freeze({standard:{duration:560,count:26,mobileCount:17,range:1,opacity:1},gentle:{duration:300,count:9,mobileCount:7,range:.44,opacity:.62}});
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function randomSeed(seed) {
    let state = seed >>> 0 || 1;
    return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  function makeShards(width, height, seed = 17, count = 24, range = 1) {
    const rnd = randomSeed(seed);
    const radius = clamp(Math.max(width, height) * .45, 30, 110) * range;
    return Array.from({ length: count }, (_, i) => {
      const a = i / count * Math.PI * 2 + rnd() * .25;
      const s = radius * (.13 + rnd() * .45);
      const px = Math.cos(a) * radius * (.1 + rnd() * .55);
      const py = Math.sin(a) * radius * (.1 + rnd() * .45);
      return {
        points: [[-s*.65,-s*.5],[s*.65,-s*.35],[s*.12,s*.92]].map(([x,y]) => [x,y,0]),
        x:px,y:py, vx:Math.cos(a)*(36+rnd()*150)*range, vy:Math.sin(a)*(28+rnd()*125)*range,
        depth: (.24 + rnd()*.6) * (range===1?1:.75), rx:(rnd()-.5)*5, ry:(rnd()-.5)*7, rz:(rnd()-.5)*4,
        hue:i%3===0?188:i%3===1?208:225, light:.48+rnd()*.45
      };
    });
  }
  function project(shard, t, ox, oy) {
    t = clamp(t,0,1);
    const flight = 1-Math.pow(1-t,2.6);
    const z = shard.depth * flight * .97;
    const zoom = 1 / Math.max(.18,1-z);
    const cx = ox + (shard.x + shard.vx*flight) * zoom;
    const cy = oy + (shard.y + shard.vy*flight + 46*t*t) * zoom;
    const ax=shard.rx*flight, ay=shard.ry*flight, az=shard.rz*flight;
    return {
      zoom, alpha: Math.min(1,t*16) * Math.pow(1-t,.75),
      points:shard.points.map(([x,y]) => {
        const xx=x*Math.cos(ay), zz=-x*Math.sin(ay);
        const yy=y*Math.cos(ax)-zz*Math.sin(ax);
        return [cx+(xx*Math.cos(az)-yy*Math.sin(az))*zoom,
                cy+(xx*Math.sin(az)+yy*Math.cos(az))*zoom];
      })
    };
  }
  function profileFor(mode, timed=false) {
    if(mode==='off') return null;
    return mode==='gentle'||timed ? PROFILES.gentle : PROFILES.standard;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports={makeShards,project,DURATION,profileFor}; return;
  }
  // The legacy workshop, report, RTL and speaking pages share this entry
  // point. Resolve assets relative to the script, including on nested routes.
  if (document.currentScript && !document.querySelector('script[src*="cinema.js"]') &&
      document.querySelector('.case-study-page, .report-page, .aangan-studio, .shell .hero')) {
    const base = document.currentScript.src;
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = new URL('cinema.css?v=1', base).href;
    const scenes = document.createElement('script');
    scenes.src = new URL('cinema.js?v=1', base).href;
    document.head.append(style, scenes);
  }
  const root=document.body;
  if(!root)return;
  const enabled=root.hasAttribute('data-prism') ||
    root.matches('.site-home,.studio-test,.studio-detail,.tc-exam-runner,.blunder-pro,.pg-body');
  if(!enabled)return;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let canvas, frame=0;
  function stop() {
    if(frame) cancelAnimationFrame(frame);
    frame=0; canvas?.remove(); canvas=null;
  }
  preference.addEventListener?.('change',e=>{if(e.matches)stop()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',stop);
  window.addEventListener('resize',stop);
  function shatter(event){
    if(preference.matches || event.button!==0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    // Use the composed path: dynamic controls, native keyboard activation and open
    // shadow-root buttons use exactly the same event as ordinary pointer clicks.
    const path=event.composedPath().filter(node=>node instanceof Element);
    const target=path.find(node=>node.matches(ACTION_SELECTOR));
    if(!target || path.some(node=>node.matches('[hidden],[inert],[aria-disabled="true"]')) || target.matches(':disabled'))return;
    const mode=path.find(node=>node.hasAttribute('data-prism'))?.getAttribute('data-prism');
    const timed=root.matches('.tc-exam-runner') ||
      !!document.querySelector('#screen-test:not([hidden])');
    const profile=profileFor(mode,timed);
    if(!profile)return;
    const box=target.getBoundingClientRect();
    if(!box.width || !box.height)return;
    // Each activation restarts the one decorative animation; no throttle skips
    // clicked controls, and rapid presses cannot accumulate canvases.
    stop();
    canvas=document.createElement('canvas');
    canvas.className='prism-burst'; canvas.setAttribute('aria-hidden','true');
    canvas.dataset.prismProfile=profile===PROFILES.gentle?'gentle':'standard';
    // Inline critical geometry also works in an open shadow-root/top-layer dialog.
    canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483646;display:block;margin:0;padding:0;border:0;max-width:none;max-height:none';
    const dpr=Math.min(devicePixelRatio||1,1.6);
    const w=innerWidth,h=innerHeight;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const ctx=canvas.getContext('2d',{alpha:true});
    if(!ctx){stop();return}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const dialog=path.find(node=>node.matches('dialog[open]'));
    (dialog || document.body).append(canvas);
    const x=event.detail===0?box.left+box.width/2:clamp(event.clientX,box.left,box.right);
    const y=event.detail===0?box.top+box.height/2:clamp(event.clientY,box.top,box.bottom);
    const pieces=makeShards(box.width,box.height,Math.round(x*31+y*17),w<600?profile.mobileCount:profile.count,profile.range);
    const start=performance.now();
    function draw(now){
      if(!canvas || !canvas.isConnected || (dialog && !dialog.open)){stop();return}
      const t=clamp((now-start)/profile.duration,0,1);
      if(t>=1 || preference.matches){stop();return}
      ctx.clearRect(0,0,w,h);
      // One fast pressure ring; no white screen, no repeated flashes.
      ctx.strokeStyle='rgba(105,181,232,'+(.45*(1-t)*profile.opacity) + ')';
      ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(x,y,10+170*t*profile.range,5+100*t*profile.range,0,0,Math.PI*2);ctx.stroke();
      pieces.map(s=>{const p=project(s,t,x,y);p.alpha*=profile.opacity;return {s,...p}}).sort((a,b)=>a.zoom-b.zoom).forEach(({s,points,alpha})=>{
        const [a,b,c]=points;
        if(!points.every(q=>q.every(Number.isFinite)))return;
        const grad=ctx.createLinearGradient(a[0],a[1],c[0],c[1]);
        grad.addColorStop(0,'hsla('+s.hue+',90%,85%,'+alpha*.65+')');
        grad.addColorStop(.44,'hsla('+s.hue+',65%,47%,'+alpha*.30+')');
        grad.addColorStop(1,'hsla('+s.hue+',90%,96%,'+alpha*.72+')');
        ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...c);ctx.closePath();
        ctx.fillStyle=grad;ctx.fill();
        ctx.strokeStyle='hsla('+s.hue+',85%,61%,'+alpha*.9+')';ctx.lineWidth=1.25;ctx.stroke();
        // Offset silver edge and a subtle internal reflection create glass thickness.
        ctx.beginPath();ctx.moveTo(a[0]+1.5,a[1]+1.5);ctx.lineTo(b[0]+1.5,b[1]+1.5);
        ctx.lineTo(c[0]+1.5,c[1]+1.5);ctx.strokeStyle='rgba(238,250,255,'+alpha*.82+')';ctx.lineWidth=.95;ctx.stroke();
        ctx.beginPath();ctx.moveTo(...a);ctx.lineTo((b[0]+c[0])/2,(b[1]+c[1])/2);
        ctx.strokeStyle='rgba(225,247,255,'+alpha*.48+')';ctx.lineWidth=.8;ctx.stroke();
      });
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
  }
  document.addEventListener('click',shatter,{capture:true,passive:true});
})();
