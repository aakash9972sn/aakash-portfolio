/* Continuous camera for the portfolio. The screen, card and glasses are local
   coordinate systems. Their windows constrain the next scene as we travel.
   Every layer is a function of shot time, so scrubbing backwards retraces it. */
(() => {
  'use strict';
  const mix=(a,b,t)=>a+(b-a)*t;
  const limit=x=>Math.max(0,Math.min(1,x));
  const ease=(a,b,p)=>{
    const u=limit((p-a)/(b-a));
    return u*u*(3-2*u);
  };
  const tau=Math.PI*2;
  const random=i=>{const n=Math.sin(41.42*i+27.15)*21345;return n-Math.floor(n)};
  const aspect=16/9;
  const box=(x,y,w,h)=>({x,y,w,h});
  const sub=(b,x,y,w,h)=>box(b.x+x*b.w,b.y+y*b.h,b.w*w,b.h*h);
  // Place an image so its optical centre maps to the same world-space mark.
  function frame(w,h,u,v,cx,cy,zoom=1) {
    const bw=Math.max(cx/u,(w-cx)/(1-u),aspect*cy/v,aspect*(h-cy)/(1-v))*zoom;
    return box(cx-bw*u,cy-bw*v/aspect,bw,bw/aspect);
  }
  function blend(a,b,f){
    return box(mix(a.x,b.x,f),mix(a.y,b.y,f),mix(a.w,b.w,f),mix(a.h,b.h,f));
  }
  // Procedural foley: wind through the lens, rain and railway wheel impacts.
  // Generate a mono track on first use only. There is no remote audio or music.
  window.signalFoley=(rate,seconds,interval,hold)=>{
    const out=new Float32Array(Math.floor(rate*seconds));
    let seed=215708,body=0,low=0,air=0,sub=0,drop=0;
    const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1};
    for(let i=0;i<out.length;i++){
      const t=i/rate, u=t/interval;
      const cam=limit((t%interval-hold)/(interval-hold));
      const pressure=Math.pow(Math.sin(cam*Math.PI),4);
      const station=ease(2.28,2.87,u)*(1-ease(3.36,3.99,u));
      const wet=1-ease(.22,.85,u)+station;
      const n=noise();
      body+=.021*(n-body);
      low+=.008*(body-low);
      sub+=.004*(low-sub);
      air+=(.026+pressure*.122)*(n-air);
      drop=noise()>.9986?noise():drop*.964;
      const track=(t*1.93)%1;
      const impact=Math.exp(-track*28)+Math.exp(-Math.abs(track-.235)*45);
      const distant=(low-sub)*(.87+pressure*4.5+station*1.2);
      const rails=station*impact*(body*1.2+n*.015);
      const rain=(n*.017+air*.051+drop*noise()*.12)*wet;
      const rush=pressure*((air-body)*.31+body*.79);
      const envelope=ease(0,.48,t)*(1-ease(seconds-1,seconds,t));
      out[i]=Math.tanh((distant+rain+rails+rush)*1.48)*envelope;
    }
    return out;
  };

  window.createSignalFilm=(ctx,images)=>{
    let w,h,small,clock,px,py;
    const sparks=Array.from({length:190},(_,i)=>[random(i),random(i+900),random(i+1600)]);
    function picture(n,b) {
      const img=images[n];
      if(img.naturalWidth)ctx.drawImage(img,b.x,b.y,b.w,b.h);
    }
    function glow(x,y,r,color,alpha=1,stretch=1){
      if(alpha<.002||r<=0)return;
      ctx.save();
      ctx.globalAlpha*=alpha;
      ctx.globalCompositeOperation='lighter';
      ctx.translate(x,y);
      ctx.scale(1,stretch);
      const g=ctx.createRadialGradient(0,0,0,0,0,r);
      g.addColorStop(0,color);g.addColorStop(.16,color+'83');g.addColorStop(1,color+'00');
      ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);
      ctx.restore();
    }
    function rain(b,speed,amount){
      ctx.save();
      ctx.globalAlpha*=amount;
      for(let layer=0;layer<3;layer++){
        ctx.beginPath();
        for(let i=layer;i<sparks.length;i+=3){
          const [a,d,c]=sparks[i];
          const v=(d+clock*(.17+c*.19)*speed)%1;
          const x=b.x+((a-v*.026+1)%1)*b.w,y=b.y+v*b.h;
          const len=b.h*(.006+layer*.006);
          ctx.moveTo(x,y);ctx.lineTo(x-len*.09,y+len);
        }
        ctx.lineWidth=.45+layer*.29;
        ctx.strokeStyle='rgba(203,236,255,.25)';
        ctx.stroke();
      }
      ctx.restore();
    }
    // The waveform and its reflection share one phase. Slightly offset
    // filaments model propagation in depth instead of a static graph.
    function valley(b,t){
      picture(1,b);
      const sunX=b.x+b.w*.512,sunY=b.y+b.h*.617;
      const amp=b.h*(.094+.01*Math.sin(clock*1.25));
      ctx.save();
      ctx.translate(sunX,sunY);
      ctx.globalCompositeOperation='lighter';
      const cycles=small?2.5:3.2;
      const phase=clock*.92+t*3.2;
      function sample(u,z){
        return (Math.sin(u*tau*cycles-phase+z)*(.77+.21*Math.cos(8*u+z))-.32+z*.29)*amp;
      }
      for(let j=-10;j<=11;j++){
        const z=j*.085;
        ctx.beginPath();
        const width=b.w*(small?.52:1);
        for(let i=0;i<=172;i++){
          const u=i/172-.5;
          const x=u*width*(1+.16*z),y=sample(u,z);
          ctx.lineTo(x,y);
        }
        ctx.lineWidth=j===0?1.8:.72;
        ctx.strokeStyle=j===0?'#ffdb92':j<0?'#ffb75955':'#67efff4d';
        ctx.stroke();
      }
      for(let i=0;i<43;i++){
        const u=((i/43+clock*.085)%1)-.5;
        const x=u*b.w*(small?.52:1),y=sample(u,0);
        if(i%7===0)glow(x,y,amp*.12,'#ffaf42',.7);
        ctx.fillStyle='#ffeaba';ctx.fillRect(x,y,1.8,1.8);
        ctx.fillStyle='#ffca5e77';ctx.fillRect(x*1.01,amp*1.6-y+Math.sin(clock*4+i)*4,4,1);
      }
      ctx.restore();
      glow(sunX,sunY,b.w*.18,'#f58c32',.52,.055);
      glow(sunX,sunY,b.h*.073,'#ffb45a',.7);
    }
    function portrait(p){
      const f=ease(.025,.94,p);
      const startH=small?Math.max(w/aspect,h*.57):Math.max(w/aspect,h*.98);
      const startW=aspect*startH;
      const x0=w*.5-startW*.495+px*9;
      const y0=(small?h*.292:h*.367)-startH*.371+py*5;
      const endZoom=Math.max(w/(.126*startW),h/(.135*startH))*1.12;
      // Travel logarithmically to keep the last metres of the push readable.
      const zoom=Math.pow(endZoom,f);
      const aimX=mix(x0+.395*startW,w*.5,ease(0,.55,p));
      const aimY=mix(y0+.414*startH,h*.48,ease(0,.58,p));
      const b=box(aimX-.395*startW*zoom,aimY-.414*startH*zoom,startW*zoom,startH*zoom);
      if(p<.94)picture(0,b);
      const lens=sub(b,.322,.318,.151,.196);
      const {x,y,w:lw,h:lh}=lens;
      ctx.save();
      if(p<.94){
        ctx.translate(x,y);ctx.scale(lw,lh);
        ctx.beginPath();
        ctx.moveTo(.14,.046);
        ctx.bezierCurveTo(.31,-.015,.83,-.006,.944,.146);
        ctx.bezierCurveTo(1.052,.27,.908,.826,.77,.94);
        ctx.bezierCurveTo(.68,1.02,.198,1.032,.112,.885);
        ctx.bezierCurveTo(.031,.77,-.07,.114,.14,.046);
        ctx.clip();ctx.scale(1/lw,1/lh);ctx.translate(-x,-y);
      }
      const glass=box(aimX-lh*aspect*.52,aimY-lh*.51,lh*aspect*1.03,lh*1.03);
      const lake=frame(w,small?h*.69:h,.512,.617,w*.512+px*7,h*(small?.4:.54)+py*6,1.02);
      ctx.globalAlpha=.03+.97*ease(.04,.51,p);
      if(images[1].naturalWidth)valley(blend(glass,lake,ease(.36,.92,p)),p);
      ctx.restore();
      glow(aimX,aimY,lw*.66,'#ffae5b',.44*Math.sin(f*Math.PI),.045);
      if(p<.43)rain(box(0,0,w,h),.82,1-ease(.1,.43,p));
    }

    // Perspective projection along a twisting stream of optical fibres.
    // A sample advances towards the camera in Z, passing the near plane.
    function tunnel(t,x,y){
      const amount=ease(.06,.43,t)*(1-ease(.59,.97,t));
      if(amount<.001)return;
      const focal=Math.max(w,h)*.53;
      ctx.save();
      ctx.translate(x,y);
      ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=amount;
      for(let i=0;i<120;i++){
        const [a,d,c]=sparks[i];
        const angle=a*tau+t*.62;
        const radius=.12+d*.56;
        const z=.11+((c*3.6+8.4-t*8.4)%3.6);
        const cyan=i%3===0;
        ctx.strokeStyle=cyan?'#5bddff':'#ffb15b';
        ctx.globalAlpha=amount*(.36+.64*d)*limit((3.7-z)*1.8);
        ctx.lineWidth=Math.max(.58,1.14/z);
        ctx.beginPath();
        for(let k=0;k<9;k++){
          const depth=z+k*(.027+d*.042);
          const r=radius*focal/depth;
          const theta=angle+.31*depth;
          ctx.lineTo(Math.cos(theta)*r,Math.sin(theta)*r);
        }
        ctx.stroke();
      }
      ctx.restore();
      glow(x,y,focal*.41,'#ffc679',amount);
      glow(x,y,focal*1.28,'#ffbe76',amount*.7,.04);
    }
    // A runway with real depth. Only the horizon is painted. Nearer traces
    // and banks of lights have independent positions in the moving frustum.
    function avenue(b,travel){
      picture(2,b);
      const vx=b.x+b.w*.5,vy=b.y+b.h*.558;
      const focal=b.h*.74;
      const speed=travel*17+clock*.52;
      ctx.save();ctx.translate(vx,vy);
      for(let sign of [-1,1]){
        ctx.save();ctx.scale(sign,1);
        for(let i=23;i>=0;i--){
          const z=.4+((i+240-speed%24)%24)*.72;
          const s=focal/z;
          const x=1.24*s,y=.59*s;
          const size=s*.046;
          ctx.fillStyle='#ed9847';
          ctx.fillRect(x,y,size*1.5,size*.43);
          ctx.fillStyle='#fff9c5';
          ctx.fillRect(x,y,size,size*.23);
          if(z<5)glow(x,y,size*3,'#f79633',.74,.42);
          const tx=(.36+.145*Math.floor(i%3))*s,ty=.59*s;
          const f=z/(z+.55);
          ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(tx*f,ty*f);
          ctx.lineWidth=Math.min(4,.008*s);
          ctx.strokeStyle=i%3===0?'#ffe2a7':'#ff9c3eaa';ctx.stroke();
          if(i%3===0){
            const dy=.2*s;
            const side=1.64*s;
            ctx.fillStyle='#091e20';ctx.fillRect(side,-dy,.072*s,y+dy);
            ctx.fillStyle='#89f4f5';ctx.fillRect(side,-dy,.016*s,.48*s);
            glow(side,-dy,size*2,'#43dcff',.77);
          }
        }
        ctx.restore();
      }
      ctx.restore();
      glow(vx,vy,b.w*.16,'#ff9a30',.56,.063);
    }
    function crossing(t){
      const f=ease(.05,.98,t);
      const ex=w*.5+px*7,ey=h*mix(small?.4:.54,small?.394:.5,f)+py*6;
      const valleyBox=frame(w,small?h*.69:h,.512,.617,ex,ey,1.02+f*f*3.9);
      if(t<.62)valley(valleyBox,t+1);
      const city=frame(w,small?h*.69:h,.5,.558,ex,ey,1.02+.28*(1-f));
      if(t>.23){
        ctx.save();
        if(t<.62){
          ctx.beginPath();
          ctx.arc(ex,ey,Math.hypot(w,h)*ease(.23,.62,t),0,tau);ctx.clip();
        }
        avenue(city,f);
        ctx.restore();
      }
      tunnel(t,ex,ey);
    }
    function station(b){
      picture(3,b);
      rain(b,1.32,.88);
      for(let x of [.79,.9]){
        glow(b.x+b.w*x,b.y+b.h*.608,b.w*.102,'#ff9a40',.74,.058);
        glow(b.x+b.w*x,b.y+b.h*.608,b.w*.047,'#ffbe55',.5+.1*Math.sin(clock*1.7));
      }
    }
    // Pull back from silicon to a gold antenna winding. The card is drawn
    // in millimetre-like local units, with the die as a nested view.
    function pass(b,t){
      ctx.save();
      ctx.translate(b.x+b.w*.5,b.y+b.h*.5);
      ctx.rotate(-.136*t);
      ctx.transform(1-.085*t,.022*t,.085*t,1,0,0);
      ctx.scale(b.w/860,b.w/860);
      ctx.translate(-430,-270);
      const base=ctx.createLinearGradient(0,0,750,550);
      base.addColorStop(0,'#46888a');base.addColorStop(.2,'#173f46');
      base.addColorStop(.69,'#061f29');base.addColorStop(1,'#07232b');
      ctx.beginPath();ctx.roundRect(0,0,860,540,32);ctx.fillStyle=base;ctx.fill();
      ctx.strokeStyle='#e5c78c';ctx.lineWidth=3;ctx.stroke();
      for(let i=0;i<8;i++){
        const d=22+i*7;
        ctx.beginPath();ctx.roundRect(d,d,860-2*d,540-2*d,25);
        ctx.strokeStyle=i===3?'#ffefbe':'#dc9b50';ctx.lineWidth=i===3?3:2;ctx.stroke();
      }
      ctx.fillStyle='#fee3b8';ctx.font='600 26px monospace';ctx.fillText('NEW DELHI     /     RFID',102,130);
      ctx.font='18px monospace';ctx.fillText('13.56 MHz',104,426);
      ctx.fillText('AAKASH    •    ECE',545,426);
      for(let i=0;i<4;i++){
        ctx.beginPath();ctx.arc(651,265,26+i*19,-.79,.79);
        ctx.strokeStyle='#ffc982';ctx.lineWidth=7;ctx.stroke();
      }
      ctx.strokeStyle='#f6bc6e';ctx.lineWidth=8;
      ctx.strokeRect(276,183,308,174);
      ctx.save();ctx.beginPath();ctx.rect(278,185,304,170);ctx.clip();
      avenue(box(278,185,304,170),1);
      ctx.restore();
      glow(430,270,180,'#ffaf4e',.31,.58);
      ctx.restore();
    }
    function boarding(t){
      const f=ease(.02,.94,t);
      const street=frame(w,small?h*.69:h,.5,.558,w*.5+px*7,h*(small?.394:.5)+py*6,1.02);
      const base=frame(w,small?h*.69:h,.77,.58,w*(small?.68:.76),h*(small?.36:.47),1.03);
      station(base);
      const cw=mix(street.w*860/304,Math.min(w*(small?.67:.305),h*.68),1-Math.pow(1-f,2.9));
      const cx=mix(street.x+street.w*.5,w*(small?.395:.644)+px*15,f);
      const cy=mix(street.y+street.h*.5,h*(small?.379:.473)+py*12+Math.sin(clock*1.52)*4,f);
      pass(box(cx-cw/2,cy-cw*270/860,cw,cw*540/860),f);
    }
    function returnHome(t){
      const f=ease(.08,.93,t);
      const by=h*(small?.34:.435)+py*6;
      const deskW=Math.max(w*1.54,Math.min(h*.98,w*2.03));
      const dest=small?box(w*.5-deskW*.502,h*.334-deskW/aspect*.442,deskW,deskW/aspect)
        :frame(w,h,.502,.442,w*.595+px*6,by,1.015);
      const screen=sub(dest,.334,.268,.335,.346);
      const full=frame(w,small?h*.69:h,.77,.58,w*(small?.68:.76),h*(small?.36:.47),1.03);
      const z=Math.pow(full.w/screen.w,1-f);
      const a=blend(full,screen,f);
      const width=screen.w*z;
      const windowBox=box(a.x+a.w/2-width/2,a.y+a.h/2-width*.291,width,width*.582);
      const world=box(windowBox.x-.334*width/.335,windowBox.y-.268*width/.335/aspect,width/.335,width/.335/aspect);
      if(small&&world.y>0){
        const shadow=ctx.createLinearGradient(0,0,0,world.y);
        shadow.addColorStop(0,'#060b0d');shadow.addColorStop(1,'#0a2027');
        ctx.fillStyle=shadow;ctx.fillRect(0,0,w,world.y+1);
      }
      picture(4,world);
      if(t<.08){
        boarding(1);
      }else{
        ctx.save();
        ctx.beginPath();ctx.rect(windowBox.x,windowBox.y,windowBox.w,windowBox.h);ctx.clip();
        ctx.translate(windowBox.x,windowBox.y);
        ctx.scale(windowBox.w/full.w,windowBox.h/full.h);
        ctx.translate(-full.x,-full.y);
        boarding(1);
        ctx.restore();
      }
    }
    return (p,width,height,dpr,time,pointer)=>{
      w=width;h=height;small=w<=820;clock=time;[px,py]=pointer;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.fillStyle='#060b0d';ctx.fillRect(0,0,w,h);
      if(p<=1)portrait(p);
      else if(p<=2)crossing(p-1);
      else if(p<=3)boarding(p-2);
      else returnHome(p-3);
    };
  };
})();
