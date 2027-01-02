/* Decoration only. Tag all current and future controls by their purpose; never perform app work. */
(()=>{'use strict';const root=document.documentElement;
 const selector='button,input[type=button],input[type=submit],input[type=reset],[role=button],[role=tab],a[href]';
 const cta='.btn,.btn-primary,.btn-secondary,.btn-gold,.world-cta,.world-quick,.spotlight-go,.card-cta,.eng-primary-launch,.subnav-cta,.back-btn,.ribbon-btn,.poster-action-btn,.download-btn,.report-download,.lab-link,.button,.button-dark,.button-lime,.btn-secondary-dark,.btn-ghost,.exam-real-link,.footer-return-link,.map-external-link,.back-chip,.contact-link,.quiet-link,.back-link,.primary,.quiet,.hero-tutor-link,.hero-call,.hero-cta,.quick-action,.action-link,.pill-link,[class*="-cta"],[class*="-btn"],[class*="-button"]';
 function kind(t){if(t.dataset.uiKind&&!t.dataset.uiAuto)return t.dataset.uiKind;const id=(t.id+' '+t.className+' '+t.getAttribute('aria-label')+' '+t.textContent.trim().slice(0,100)).toLowerCase();if(t.matches('.pcell,.opt,[role=tab],.ws-tab,.ws-pill,[data-filter],[data-track],[data-branch],[data-view],[data-world-chapter],[aria-pressed],[aria-selected]'))return 'selection';
  if(/delete|discard|reset|clear|remove|logout|sign out|submit test|end session/.test(id))return 'danger';if(/cancel|close|previous|back|skip|mute|pause|theme|mode|menu|stop|exit/.test(id))return 'utility';
  if(/download|export|save|copy|sync|share/.test(id)||t.hasAttribute('download'))return 'output';if(/listen|speak|voice|record|conversation|pronunciation|play reply/.test(id))return 'voice';
  if(t.matches('.btn-primary,.btn-gold,.world-cta,.eng-primary-launch,.spotlight-go,.button-lime,.card-cta,.primary,.hero-call,[type=submit]')||/start|open |launch|generate|build|browse|check answer|check guess|compare|add |next|connect|sign in|play tour/.test(id))return 'primary';
  return 'secondary';
 }
 function style(t){if(t.matches('a[href]')){if(!t.matches(cta)||t.matches('.studio-tool,.work-card,.project-card,.bento-card'))return;t.dataset.uiButton=''}
 const k=kind(t);if(t.dataset.uiKind!==k){t.dataset.uiKind=k;t.dataset.uiAuto='true'}
 if(!t.textContent.trim()||t.textContent.trim().length<3||t.matches('.theme-toggle,.icon-btn,.menu-toggle,.account-close,.pcell'))t.dataset.uiIcon='';
 if(t.querySelector('img')||t.matches('.hero-metric-btn,.product-card button,.category-card button'))t.dataset.uiCard='';
 }
 function scan(n){if(n.nodeType===1&&n.matches(selector))style(n);n.querySelectorAll?.(selector).forEach(style)}
 function init(){scan(document);new MutationObserver(rows=>{for(const r of rows){if(r.type==='childList'){for(const n of r.addedNodes)if(n.nodeType===1)scan(n);if(r.target.matches?.(selector))style(r.target)}}}).observe(document.body,{subtree:true,childList:true})}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

/* Decorative, page-specific optics. No exam data, app state or input handlers. */
(()=>{
 const root=document.documentElement, kind=root.dataset.portfolioUi;
 if(kind==='home'||document.body?.classList.contains('tc-exam-runner'))return;
 const optics='<circle class="cine-lens" cx="294" cy="138" r="128"/><circle class="cine-lens" cx="294" cy="138" r="106" stroke-dasharray="2 8"/><circle class="cine-lens" cx="294" cy="138" r="83"/><path class="cine-lens" d="M294 0v34m0 208v35M156 138h25m226 0h25M204 48l16 16m146 146 16 16M384 48l-16 16M220 212l-16 16"/>';
 const shapes={
 test:'<g transform="translate(208 37) rotate(-13 92 95)"><rect class="cine-outline" x="8" y="9" width="150" height="199" rx="8"/><rect class="cine-outline" x="22" y="0" width="150" height="199" rx="8"/><rect class="cine-outline" x="39" y="9" width="150" height="199" rx="8"/><path class="cine-trace" d="M63 37h100M63 52h66M63 78h100M63 104h100M63 130h100M63 156h100"/><path class="cine-dash" d="M49 68h133v116H49z"/><circle class="cine-dot" cx="64" cy="176" r="3"/><circle class="cine-dot" cx="78" cy="176" r="3"/></g>',
 aangan:'<path class="cine-outline" d="M160 79h207a21 21 0 0 1 21 21v70a21 21 0 0 1-21 21h-89l-40 31 7-31h-85a21 21 0 0 1-21-21v-70a21 21 0 0 1 21-21z"/><path class="cine-trace" d="M163 138h24l13-30 18 64 18-112 18 125 18-85 18 56 18-34 18 16h34"/><path class="cine-dash" d="M159 138h212"/>',
 figure:'<g transform="translate(152 55)"><rect class="cine-outline" width="248" height="174" rx="12"/><rect class="cine-outline" x="15" y="66" width="57" height="41" rx="4"/><rect class="cine-outline" x="96" y="47" width="57" height="78" rx="4"/><rect class="cine-outline" x="177" y="66" width="57" height="41" rx="4"/><path class="cine-trace" d="M72 87h24m57 0h24M124 47V18h109M124 125v27H15"/><path class="cine-dash" d="M15 136h218"/></g>',
 guess:'<g transform="translate(294 138)"><circle class="cine-outline" r="79"/><circle class="cine-trace" r="54"/><circle class="cine-trace" r="29"/><circle class="cine-dot" r="6"/><path class="cine-dash" d="M-105 0h210M0-105v210M-74-74 74 74"/></g>',
 store:'<g transform="translate(190 38)"><path class="cine-outline" d="m17 65 96-44 100 44-100 48zM17 65v104l96 48V113m100-48v104l-100 48"/><path class="cine-trace" d="m71 40 98 46v38l-28-15V72L43 26"/><path class="cine-dash" d="M17 169 113 217 213 169"/></g>',
 analog:'<path class="cine-outline" d="M245 60v153l125-76z"/><path class="cine-trace" d="M153 102h92m-92 71h92m125-36h59m-39 0v82H191v-46"/><path class="cine-trace" d="M128 70q15-26 30 0t30 0t30 0M360 42q20-34 40 0t40 0"/><path class="cine-dash" d="M150 102h95l125 35h58"/>',
 rtl:'<g transform="translate(208 62)"><rect class="cine-outline" width="168" height="158" rx="11"/><rect class="cine-outline" x="34" y="32" width="100" height="94" rx="7"/><path class="cine-trace" d="M28 0v-28M56 0v-28M84 0v-28M112 0v-28M140 0v-28M28 158v28M56 158v28M84 158v28M112 158v28M140 158v28M0 26h-44M0 79h-44M0 132h-44M168 26h44M168 79h44M168 132h44M57 55h54l-54 47h54"/></g><path class="cine-dash" d="M166 141h253"/>',
 pcb:'<g transform="translate(161 51)"><rect class="cine-outline" width="268" height="181" rx="10"/><rect class="cine-outline" x="101" y="55" width="72" height="73" rx="5"/><path class="cine-trace" d="M101 67H56L32 38H12M101 85H14M101 104H55l-28 41H12m161-78h48l28-30h12m-88 48h87m-87 19h48l28 41h12M132 55V13m0 115v39"/><path class="cine-dash" d="M12 85h89m72 0h87"/></g>',
 rfid:'<g transform="translate(203 55)"><rect class="cine-outline" width="110" height="166" rx="15"/><rect class="cine-trace" x="12" y="13" width="86" height="140" rx="9"/><rect class="cine-trace" x="24" y="26" width="62" height="114" rx="8"/><path class="cine-trace" d="M124 68q45 15 0 41m12-59q70 33 0 79m14-96q98 50 0 111"/><path class="cine-dash" d="M12 13h86v140H12z"/></g>',
 attendance:'<g transform="translate(160 49)"><rect class="cine-outline" width="266" height="178" rx="10"/><path class="cine-lens" d="M15 139h236M15 103h236M15 67h236"/><path class="cine-trace" d="M20 135l38-24 42 13 43-58 41 18 61-48"/><path class="cine-dash" d="M20 135l38-24 42 13 43-58 41 18 61-48"/><circle class="cine-dot" cx="143" cy="66" r="4"/><circle class="cine-dot" cx="245" cy="36" r="4"/></g>'
 };
 const path=location.pathname.toLowerCase(), key=kind==='lab'?(path.includes('analog')?'analog':path.includes('pcb')?'pcb':path.includes('signed-adder')?'rtl':path.includes('attendance')?'attendance':'rfid'):kind;
 const selectors={test:'.workspace-heading',aangan:'#main .hero,#main .tutor-intro,.aangan-hero,.aangan-toolbar .toolbar-head',figure:'.studio-heading',guess:'.console-head',store:'.hero',lab:'.report-hero,.hero-section,.shell .hero'};
 const selector=selectors[kind];if(!selector||!shapes[key])return;
 function decorate(){document.querySelectorAll(selector).forEach(el=>{
   if(el.hasAttribute('data-cine-world'))return;el.dataset.cineWorld=key;
   const art=document.createElement('div');art.className='cine-illustration';art.setAttribute('aria-hidden','true');
   art.innerHTML='<svg viewBox="0 0 460 276" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">'+optics+shapes[key]+'</svg>';
   el.append(art);
 })}
 function start(){decorate();if(kind==='aangan'){const main=document.querySelector('#main');if(main)new MutationObserver(()=>decorate()).observe(main,{childList:true,subtree:true})}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start()
})();
