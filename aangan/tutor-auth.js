/* Sign-in uses the portfolio's existing public Firebase project. No learner data
 * is written to Firestore, no API secret is exposed and no account is deleted. */
(() => {
'use strict';
if(window.AanganTutorAuth)return; // browser test may provide an isolated adapter; backend verifies token independently
let initPromise,auth,api;
async function init(){
 if(initPromise)return initPromise;
 initPromise=(async()=>{
  const configResponse=await fetch('../firebase-applet-config.json',{cache:'no-store'});
  if(!configResponse.ok)throw Error('Account configuration unavailable');
  const c=await configResponse.json(),config={apiKey:c.apiKey,authDomain:c.authDomain,projectId:c.projectId,appId:c.appId};
  if(!config.apiKey||!config.projectId||!config.authDomain)throw Error('Missing Firebase configuration');
  const prefix='https://www.gstatic.com/firebasejs/11.10.0/';
  const [a,f]=await Promise.all([import(prefix+'firebase-app.js'),import(prefix+'firebase-auth.js')]);
  api=f;const app=a.getApps().find(x=>x.name==='[DEFAULT]')||a.initializeApp(config);auth=f.getAuth(app);
  await auth.authStateReady();return auth;
 })().catch(e=>{initPromise=null;throw e});
 return initPromise;
}
window.AanganTutorAuth=Object.freeze({
 async current(){const a=await init();return a.currentUser?.emailVerified?{displayName:a.currentUser.displayName||'Learner'}:null},
 async connect(){const a=await init();let user=a.currentUser;if(!user){const provider=new api.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});user=(await api.signInWithPopup(a,provider)).user}if(!user?.emailVerified)throw Error('Verified Google account required');return {displayName:user.displayName||'Learner'};},
 async token(){const a=await init();if(!a.currentUser?.emailVerified)throw Error('Sign in required');return a.currentUser.getIdToken()}
});
})();
