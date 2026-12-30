/* Visual enhancements only. Existing routes, filters and app state stay in their owners. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const base = new URL('.', document.currentScript.src);
  const asset = name => new URL('assets/film/'+name+'.webp',base).href;
  const tour = document.querySelector('.world-stage');
  if (tour) {
    const header = document.querySelector('.studio-topbar');
    function sync() {
      header.classList.toggle('at-opening',scrollY < 35);
      document.body.classList.toggle('in-tour',tour.getBoundingClientRect().bottom > innerHeight-116);
    }
    sync();
    addEventListener('scroll',sync,{passive:true});
    addEventListener('resize',sync);
    if (mouse.matches && !reduced.matches) setupPreview();
  }

  const scenes = [
    ['.studio-test .workspace-heading',null],
    ['.report-page .report-hero','take-2'],
    ['.case-study-page .hero-section',location.pathname.includes('pcb-designing')?'take-1':'take-0'],
    ['.aangan-hero','tool-0'],['.figure-studio .studio-heading','tool-1'],
    ['.pg-body .console-head','tool-2'],['.blunder-pro .hero',null],['.shell .hero','take-1']
  ];
  for (const [selector,src] of scenes) {
    const panel = document.querySelector(selector);
    if (!panel) continue;
    if (src) panel.style.setProperty('--shot','url("'+asset(src)+'")');
    panel.classList.add('film-heading');
    panel.addEventListener('pointermove',event=>{
      if (!mouse.matches || reduced.matches) return;
      const box = panel.getBoundingClientRect();
      panel.style.setProperty('--lift',(48 - (event.clientY-box.top)/box.height*10)+'%');
    });
    panel.addEventListener('pointerleave',()=>panel.style.removeProperty('--lift'));
  }
  if ('IntersectionObserver' in window && !reduced.matches) {
    const observer = new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries) if(isIntersecting) {
        target.classList.add('film-enter');
        target.addEventListener('animationend',()=>target.classList.remove('film-enter'),{once:true});
        observer.unobserve(target);
      }
    });
    document.querySelectorAll('.studio-tool,.film-heading,.work-studio,.dossier-section,.contact-strip,.report-section,.study-feature,.quick-panel,.activity-panel,.studio-panel,.eng-lab,.pg-console + aside,.product-grid').forEach(el=>observer.observe(el));
  }

  // A single rolling preview remains outside the link hit area. All links
  // and their original artwork still work with a keyboard or touch screen.
  function setupPreview() {
    const projects = document.querySelector('#work');
    const sources = {
      'signed-adder-explorer':asset('take-1'),'rfid-card-detection':asset('take-2'),
      'smart-id-attendance':asset('tool-3'),'perfect-guess':asset('tool-2'),
      'biology-test':asset('take-3'),'blunder-pro-max':new URL('blunder/assets/fruit-mix.png',base).href,
      'analog-workshop':asset('take-0'),'pcb-bootcamp':asset('take-1')
    };
    const frame = document.createElement('div');
    frame.className='film-peek';
    frame.setAttribute('aria-hidden','true');
    const reel = document.createElement('div');
    reel.className='film-reel';
    frame.append(reel);
    document.body.append(frame);
    let current = -1;
    function close() {
      current = -1;
      frame.classList.remove('active');
    }
    projects.addEventListener('pointermove',event=>{
      const link=event.target.closest('.entry-link');
      const i=Object.keys(sources).indexOf(link?.closest('.collection-card')?.id);
      if(i<0 || reduced.matches || event.pointerType!=='mouse')return close();
      if(!reel.children.length) for(const src of Object.values(sources)){
        const img=new Image();
        img.src=src;
        img.alt='';
        reel.append(img);
      }
      const rect = link.getBoundingClientRect();
      const right = rect.left+rect.width/2 < innerWidth/2;
      const x=right ? Math.min(innerWidth-frame.offsetWidth-12,rect.right+12) : Math.max(12,rect.left-frame.offsetWidth-12);
      const y=Math.min(innerHeight-frame.offsetHeight-14,Math.max(80,event.clientY-frame.offsetHeight/2));
      frame.style.transform='translate3d('+x+'px,'+y+'px,0) rotate('+(right?3:-3)+'deg)';
      if (i===current) return;
      current=i;
      reel.style.transform='translateY('+(-i*100)+'%)';
      frame.classList.add('active');
    });
    projects.addEventListener('pointerleave',close);
    projects.addEventListener('click',close);
    addEventListener('scroll',close,{passive:true});
    addEventListener('keydown',close);
  }
})();
