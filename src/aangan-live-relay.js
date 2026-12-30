'use strict';
const {WebSocketServer,WebSocket}=require('ws');
const {GoogleGenAI}=require('@google/genai');
const {verifyFirebaseIdToken}=require('./security/firebase-token');
const SESSION_MS=180000,DAY_PER_USER=3,DAY_GLOBAL=12,MAX_ACTIVE=2;
function enabled(){return process.env.ENABLE_AANGAN_LIVE_AUDIO==='true'&&!!process.env.GEMINI_API_KEY}
function attachAanganLiveRelay(server,origins,{isEnabled=enabled,verify=verifyFirebaseIdToken,connect,now=Date.now,sessionMs=SESSION_MS}={}){
 const wss=new WebSocketServer({noServer:true,maxPayload:16000,perMessageDeflate:false});
 const ips=new Map(),users=new Set(),counts=new Map();let date='',globalCount=0;
 const createSession=connect||((config,callbacks)=>new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY}).live.connect({model:process.env.AANGAN_LIVE_MODEL||'gemini-live-1',config,callbacks}));
 server.on('upgrade',(req,socket,head)=>{
  let p;try{p=new URL(req.url,'http://localhost').pathname}catch{return}
  if(p!=='/ws/aangan-live')return;
  const ip=req.socket.remoteAddress||'unknown',origin=String(req.headers.origin||'').replace(/\/+$/,'');
  if(!isEnabled()||!origins.has(origin)||wss.clients.size>=8||(ips.get(ip)||0)>=2){socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');socket.destroy();return}
  wss.handleUpgrade(req,socket,head,ws=>{ips.set(ip,(ips.get(ip)||0)+1);wss.emit('connection',ws,ip)});
 });
 wss.on('connection',(ws,ip)=>{
  let session=null,uid=null,closed=false,authStarted=false,ready=false,bytes=0,frameWindow=now(),windowBytes=0,expiry=null,outputBytes=0;
  const authTimer=setTimeout(()=>fail('Sign-in timed out.'),11000);
  const send=m=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(m))};
  function stop(){if(closed)return;closed=true;clearTimeout(authTimer);clearTimeout(expiry);ips.set(ip,Math.max(0,(ips.get(ip)||1)-1));if(uid)users.delete(uid);try{session?.close()}catch{}}
  function fail(message){send({type:'error',message});stop();try{ws.close(1008,'Aangan voice session ended')}catch{}}
  ws.on('close',stop);ws.on('error',stop);
  ws.on('message',async raw=>{
   if(closed)return;let m;try{m=JSON.parse(String(raw))}catch{return fail('Invalid message.')}
   if(!authStarted){
    authStarted=true;if(m.type!=='auth'||m.consent!==true||typeof m.token!=='string'||m.token.length>6000)return fail('Verified sign-in and audio consent required.');
    let user;try{user=await verify({get:n=>n.toLowerCase()==='authorization'?'Bearer '+m.token:''})}catch{return fail('Sign in again to use voice chat.')}
    if(closed)return;if(!user?.uid||!user.verified)return fail('Verified Google account required.');
    const d=new Date(now()).toISOString().slice(0,10);if(d!==date){counts.clear();globalCount=0;date=d}
    if(users.has(user.uid)||users.size>=MAX_ACTIVE||(counts.get(user.uid)||0)>=DAY_PER_USER||globalCount>=DAY_GLOBAL)return fail('Voice session limit reached. Try automatic browser voice chat.');
    uid=user.uid;users.add(uid);counts.set(uid,(counts.get(uid)||0)+1);globalCount++;clearTimeout(authTimer);expiry=setTimeout(()=>fail('3-minute voice session limit reached.'),sessionMs);
    const lang=['English','Hindi','Hinglish'].includes(m.language)?m.language:'Hinglish';
    const goal=['Everyday conversation','College English','Placement interview','Technical explanation','Public speaking','Hindi to English'].includes(m.goal)?m.goal:'Everyday conversation';
    const level=['A1','A2','B1','B2','C1','C2'].includes(m.level)?m.level:'B1';
    try{
     const s=await createSession({responseModalities:['AUDIO'],inputAudioTranscription:{},outputAudioTranscription:{},realtimeInputConfig:{automaticActivityDetection:{disabled:false,silenceDurationMs:850,prefixPaddingMs:240}},systemInstruction:'You are Aangan, a kind spoken English tutor. Declared goal: '+goal+'. Learner band: '+level+'. Explanation language: '+lang+'. Begin with a short greeting and one relevant question. Let slow learners finish, then respond naturally. Give one short useful correction and invite a retry only when justified; respect Indian accents. Do not claim certified scores. Never request sensitive information. Keep answers brief and encourage conversation.'},{
      onmessage:x=>{if(closed)return;const c=x.serverContent||{};if(c.interrupted)send({type:'interrupt'});for(const p of c.modelTurn?.parts||[]){const a=p.inlineData;if(a?.data&&a.mimeType?.startsWith('audio/pcm')&&a.data.length<200000){outputBytes+=Math.ceil(a.data.length*3/4);if(outputBytes>24000*2*195){fail('Voice output limit reached.');return}send({type:'audio',data:a.data,mimeType:a.mimeType})}}if(c.inputTranscription?.text)send({type:'input-transcript',text:String(c.inputTranscription.text).slice(0,1000)});if(c.outputTranscription?.text)send({type:'output-transcript',text:String(c.outputTranscription.text).slice(0,1000)});if(c.turnComplete)send({type:'turn-complete'})},
      onerror:()=>fail('Live voice provider unavailable. Use automatic browser voice chat.'),
      onclose:()=>{send({type:'closed'});stop();ws.close()}
     });
     if(closed){try{s.close()}catch{}return}session=s;ready=true;send({type:'ready',seconds:Math.round(sessionMs/1000)});
     session.sendRealtimeInput({text:'Start this practice session with a friendly short spoken greeting and one question.'});
    }catch{fail('Live audio is unavailable for the configured model or quota. Use automatic browser voice chat.')}
    return;
   }
   if(!ready||!session)return;
   if(m.type==='end'){send({type:'closed'});stop();ws.close(1000);return}
   if(m.type==='mute'){try{session.sendRealtimeInput({audioStreamEnd:true})}catch{}return}
   if(m.type!=='audio'||typeof m.data!=='string'||m.data.length<4||m.data.length>12000||!/^[A-Za-z0-9+/]+={0,2}$/.test(m.data))return;
   const b=Buffer.from(m.data,'base64');if(!b.length||b.length%2||b.length>6400)return;
   const t=now();
   if(t-frameWindow>=1000){frameWindow=t;windowBytes=0}windowBytes+=b.length;bytes+=b.length;
   if(windowBytes>96000||bytes>32000*(sessionMs/1000+3))return fail('Audio rate limit reached.');
   try{session.sendRealtimeInput({audio:{data:b.toString('base64'),mimeType:'audio/pcm;rate=16000'}})}catch{fail('Live audio interrupted.')}
  });
 });
 return wss;
}
module.exports={attachAanganLiveRelay,enabled};
