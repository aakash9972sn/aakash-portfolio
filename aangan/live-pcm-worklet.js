/* Resample live microphone samples to 16 kHz signed PCM. No recording buffer is kept. */
class AanganPCMWorklet extends AudioWorkletProcessor {
 constructor(){super();this.ratio=sampleRate/16000;this.phase=0;this.sum=0;this.n=0;this.buffer=new Int16Array(640);this.pos=0;this.enabled=true;this.port.onmessage=e=>{this.enabled=e.data==='on';if(!this.enabled){this.pos=0;this.phase=0;this.sum=0;this.n=0}}}
 process(inputs){const x=inputs[0]?.[0];if(!this.enabled||!x)return true;for(let i=0;i<x.length;i++){this.sum+=x[i];this.n++;this.phase++;if(this.phase>=this.ratio){this.phase-=this.ratio;const v=Math.max(-1,Math.min(1,this.sum/this.n));this.buffer[this.pos++]=v<0?Math.round(v*32768):Math.round(v*32767);this.sum=0;this.n=0;if(this.pos===this.buffer.length){const b=this.buffer.buffer;this.port.postMessage(b,[b]);this.buffer=new Int16Array(640);this.pos=0}}}return true}
}
registerProcessor('aangan-pcm',AanganPCMWorklet);
