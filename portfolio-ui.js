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
