const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),{WebSocket}=require('ws'),{attachAanganLiveRelay}=require('../src/aangan-live-relay');
const origin='https://aakash9972sn.github.io';
test('authenticated live relay validates consent, forwards PCM and closes upstream without persistence',async()=>{
 const server=http.createServer();let opens=0,closes=0,received=[],callbacks;
 const wss=attachAanganLiveRelay(server,new Set([origin]),{isEnabled:()=>true,verify:async r=>{if(r.get('Authorization')!=='Bearer fixture')throw Error('denied');return {uid:'learner',verified:true}},connect:async(config,cb)=>{opens++;callbacks=cb;assert.deepEqual(config.responseModalities,['AUDIO']);return {sendRealtimeInput:m=>received.push(m),close:()=>closes++}}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='ws://127.0.0.1:'+server.address().port+'/ws/aangan-live';
 const dial=async header=>{const w=new WebSocket(url,{origin:header});await new Promise((res,rej)=>{w.once('open',res);w.once('error',rej)});return w};
 const next=(w,type)=>new Promise((res,rej)=>{const timer=setTimeout(()=>{w.off('message',fn);rej(Error('message '+type+' missing'))},1000);const fn=data=>{const m=JSON.parse(data);if(m.type===type){clearTimeout(timer);w.off('message',fn);res(m)}};w.on('message',fn)});
 try{
  await assert.rejects(()=>dial('https://other.example'));assert.equal(opens,0);
  const bad=await dial(origin);const e=next(bad,'error');bad.send(JSON.stringify({type:'auth',token:'not valid',consent:true}));assert.match((await e).message,/Sign in/);assert.equal(opens,0);
  const w=await dial(origin),ready=next(w,'ready');w.send(JSON.stringify({type:'auth',token:'fixture',consent:true,goal:'College English'}));assert.equal((await ready).seconds,180);assert.equal(opens,1);
  const pcm=Buffer.alloc(1280).toString('base64');w.send(JSON.stringify({type:'audio',data:pcm}));await new Promise(r=>setTimeout(r,30));assert.ok(received.some(x=>x.audio?.data===pcm));
  const msg=next(w,'audio');callbacks.onmessage({serverContent:{modelTurn:{parts:[{inlineData:{data:pcm,mimeType:'audio/pcm;rate=24000'}}]}}});assert.equal((await msg).data,pcm);
  const interrupt=next(w,'interrupt');callbacks.onmessage({serverContent:{interrupted:true}});await interrupt;
  const closed=next(w,'closed');w.send(JSON.stringify({type:'end'}));await closed;await new Promise(r=>setTimeout(r,20));assert.equal(closes,1)
 }finally{for(const c of wss.clients)c.terminate();wss.close();await new Promise(r=>server.close(r))}
});
