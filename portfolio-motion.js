'use strict';
/* Progressive motion: no content starts hidden, and reduced motion is respected. */
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 1081px)');
  const pointer = matchMedia('(hover: hover) and (pointer: fine)');
  const nav = document.querySelector('#main-navigation');
  const links = [...(nav?.querySelectorAll('a') || [])];
  const rail = document.createElement('span');
  rail.className = 'nav-rail';
  rail.setAttribute('aria-hidden', 'true');
  if (nav) nav.prepend(rail);
  const sectionMap = [
    ['#home', '#home'], ['#work', '#work'], ['#workshops','#workshops'],
    ['#about','#dossier'], ['#contact','#contact']
  ];
  const progress = document.querySelector('.reading-rail');
  let ticking = false;
  function setNav(href) {
    const target = links.find(link => link.getAttribute('href') === href);
    if (!target) return;
    links.forEach(link => link === target ? link.setAttribute('aria-current','location') : link.removeAttribute('aria-current'));
    if (nav && desktop.matches) {
      nav.style.setProperty('--rail-x', target.offsetLeft + 'px');
      nav.style.setProperty('--rail-w', target.offsetWidth + 'px');
      nav.classList.add('has-rail');
    } else nav?.classList.remove('has-rail');
  }
  function updateScroll() {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    progress?.style.setProperty('--reading', String(max > 0 ? Math.max(0, Math.min(1, scrollY / max)) : 0));
    let current = '#home';
    for (const [href, selector] of sectionMap) {
      const section = document.querySelector(selector);
      if (section && section.getClientRects().length && section.getBoundingClientRect().top <= Math.min(220, innerHeight*.36)) current = href;
    }
    if (current === '#about' && document.querySelector('[data-dossier-panel="education"]')?.getAttribute('aria-selected') === 'true') current = '#education';
    if (max > 0 && scrollY >= max - 15) current = '#contact';
    setNav(current);
  }
  const scheduleScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(updateScroll); } };
  window.addEventListener('scroll', scheduleScroll, { passive:true });
  window.addEventListener('resize', scheduleScroll, { passive:true });
  document.addEventListener('portfolio:rendered', scheduleScroll);
  document.querySelectorAll('[data-dossier-panel]').forEach(btn => btn.addEventListener('click', scheduleScroll));
  updateScroll();
  document.fonts?.ready.then(scheduleScroll);

  const animate = (element, delay=0, distance=15) => {
    if (!element || motion.matches || !element.animate) return;
    element.animate([{opacity:.25,transform:'translateY('+distance+'px)'},{opacity:1,transform:'translateY(0)'}],
      {duration:560,delay,easing:'cubic-bezier(.18,.75,.25,1)',fill:'backwards'});
  };
  document.querySelectorAll('.hero-editorial .hero-kicker,.hero-editorial h1,.hero-editorial .hero-description,.hero-cta-row,.hero-metrics,.silicon-spotlight').forEach((el,index) => animate(el,index*65,14));
  const revealed = new WeakSet();
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach((entry,index) => {
      observer.unobserve(entry.target);
      if (revealed.has(entry.target)) return;
      revealed.add(entry.target);
      animate(entry.target, Math.min(index,4)*45,16);
    });
  },{threshold:.12}) : null;
  function observeContent() {
    document.querySelectorAll('.studio-header-row, .collection-card, .dossier-section, .contact-strip').forEach(element => {
      if (!revealed.has(element)) observer?.observe(element);
    });
  }
  observeContent();
  document.addEventListener('portfolio:rendered', observeContent);
  const board = document.querySelector('.lab-board');
  if (board) {
    board.addEventListener('pointermove', event => {
      if (motion.matches || !pointer.matches) return;
      const rect=board.getBoundingClientRect();
      board.style.setProperty('--board-ry', ((event.clientX-rect.left)/rect.width-.5)*10+'deg');
      board.style.setProperty('--board-rx', -((event.clientY-rect.top)/rect.height-.5)*10+'deg');
    });
    board.addEventListener('pointerleave', () => {
      board.style.removeProperty('--board-rx'); board.style.removeProperty('--board-ry');
    });
  }
  const tabs = [...document.querySelectorAll('.spot-btn')];
  function syncTabFocus() {
    tabs.forEach((tab,index) => {
      if (!tab.id) tab.id = 'lab-tab-'+index;
      tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1;
    });
    const active = tabs.find(tab => tab.getAttribute('aria-selected')==='true');
    if(active) document.querySelector('#spotlight-display')?.setAttribute('aria-labelledby',active.id);
  }
  tabs.forEach((tab,index) => {
    tab.addEventListener('click', () => { syncTabFocus(); animate(document.querySelector('#spotlight-display'),0,5); });
    tab.addEventListener('keydown', event => {
      let next;
      if(event.key==='ArrowRight') next=(index+1)%tabs.length;
      else if(event.key==='ArrowLeft') next=(index+tabs.length-1)%tabs.length;
      else if(event.key==='Home') next=0;
      else if(event.key==='End') next=tabs.length-1;
      else return;
      event.preventDefault(); tabs[next].click(); tabs[next].focus();
    });
  });
  syncTabFocus();
  document.querySelector('.work-studio')?.addEventListener('pointermove',event=>{
    if (motion.matches || !pointer.matches) return;
    const card = event.target.closest('.collection-card');
    if(!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--glow-x', Math.round(event.clientX-rect.left)+'px');
    card.style.setProperty('--glow-y', Math.round(event.clientY-rect.top)+'px');
  }, {passive:true});
})();
