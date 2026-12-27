(() => {
  'use strict';
  const canvas=document.getElementById('world'), ctx=canvas.getContext('2d'), map=document.getElementById('minimap'), mx=map.getContext('2d');
  const $=id=>document.getElementById(id), W=3600, CELL=450, ROAD=104;
  let vw=innerWidth,vh=innerHeight,dpr=1,last=0,elapsed=0,active=false,dead=false,soundOn=true,audio=null;
  let player={x:1800,y:1800,hp:3,stamina:100,dir:0,speed:0}, stalker={x:500,y:450,stun:0,attack:0};
  let xp=0,level=1,keys={},cars=[],buildings=[],lamps=[],scavenge=0,nearCar=null,toastTimer=0,pulseTimer=0,daytime=137,regen=0;
  let sirenHealth=100, sirenAwakened=false, bossDefeated=false, screenShake=0;
  const rand=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function resize(){dpr=Math.min(devicePixelRatio||1,2);vw=innerWidth;vh=innerHeight;canvas.width=Math.round(vw*dpr);canvas.height=Math.round(vh*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
  addEventListener('resize',resize);resize();
  function seeded(x,y){let n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)}
  // Buildings occupy irregular city blocks separated by driveable streets.
  for(let gx=0;gx<8;gx++)for(let gy=0;gy<8;gy++){
    const x=gx*CELL,y=gy*CELL;
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const r=seeded(gx*5+i,gy*5+j);if(r<.19)continue;
      const bx=x+ROAD+18+i*104+seeded(gx+i,gy+j)*18,by=y+ROAD+18+j*104+seeded(gx+j,gy+i)*18;
      const bw=72+seeded(i+gx*7,j+gy)*30,bh=68+seeded(j+gy*7,i+gx)*34;
      buildings.push({x:bx,y:by,w:bw,h:bh,tone:Math.floor(seeded(gx+i*3,gy+j*4)*4),seed:r});
    }
    if(gx%2===0)lamps.push({x:x+ROAD/2,y:y+rand(120,370)});
    if(gy%2===1)lamps.push({x:x+rand(120,370),y:y+ROAD/2});
  }
  for(let i=0;i<84;i++){
    const horizontal=Math.random()<.5, lane=Math.floor(rand(0,8))*CELL+ROAD/2+(Math.random()<.5?-22:22),along=rand(45,W-45);
    cars.push({x:horizontal?along:lane,y:horizontal?lane:along,angle:horizontal?0:Math.PI/2,color:['#7b3831','#3b5558','#777267','#31424a','#6b624d','#273338'][i%6],loot:100,active:true,timer:0,seed:Math.random()});
  }
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function unlockName(l){return l>=45?'SIREN HEAD':l>=30?'LIGHT HEAD':l>=10?'PIPE HEAD':'THE RUNNER'}
  function notify(text){const el=$('event-toast');el.textContent=text;el.classList.add('show');toastTimer=2.5}
  function setXp(amount){xp+=amount;const newLevel=Math.floor(xp/100)+1;if(newLevel>level){level=newLevel;const name=unlockName(level);notify(level===10?'TRANSFORMATION UNLOCKED — PIPE HEAD':level===30?'TRANSFORMATION UNLOCKED — LIGHT HEAD':level===45?'YOU ARE THE SIREN HEAD':`LEVEL ${String(level).padStart(2,'0')} — ${name}`);playTone(220+level*10,.23,'triangle');if(level===10||level===30||level===45){player.hp=3;player.stamina=100}}updateHud()}
  function updateHud(){const into=xp%100;$('level').textContent=String(level).padStart(2,'0');$('xp-label').textContent=`${into} / 100 XP`;$('xp-fill').style.width=`${into}%`;$('form-name').textContent=unlockName(level);$('avatar-icon').textContent=level>=45?'♆':level>=30?'☼':level>=10?'♜':'♟';$('objective-text').textContent=level>=45?'Awaken Siren Head · destroy the city':`Scavenge abandoned cars · ${Math.max(0,45-level)} levels to Siren Head`;
    for(const l of [10,30,45]){$(`unlock-${l}`).textContent=level>=l?'UNLOCKED':'LOCKED';$(`unlock-${l}`).style.color=level>=l?'#d9bf79':'';$(`unlock-${l}`).style.borderColor=level>=l?'#b49b60':''}
    const ability=level>=45?'SIREN SCREAM':level>=30?'FLASH BURST':'SONIC PULSE';$('ability-name').textContent=ability;$('mobile-ability').textContent=level>=45?'SCREAM':'PULSE';}
  function playTone(freq,duration,type='sine'){if(!soundOn)return;try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.045,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration)}catch(_){}}
  $('sound-toggle').onclick=()=>{soundOn=!soundOn;$('sound-toggle').innerHTML=soundOn?'♫ <span>SOUND ON</span>':'♫ <span>SOUND OFF</span>';if(soundOn)playTone(350,.08)};
  $('start-button').onclick=()=>{active=true;$('title-screen').classList.add('hidden');$('hud').hidden=false;playTone(110,.35,'sawtooth');last=performance.now()};
  $('restart-button').onclick=()=>{player={x:1800,y:1800,hp:3,stamina:100,dir:0,speed:0};stalker={x:500,y:450,stun:0,attack:0};xp=0;level=1;sirenHealth=100;sirenAwakened=false;bossDefeated=false;screenShake=0;buildings.forEach(b=>{b.destroyed=false;b.hp=100});cars.forEach(c=>{c.active=true;c.timer=0});dead=false;active=true;$('game-over').hidden=true;$('hud').hidden=false;updateHud();last=performance.now()};
  function setKey(key,on){keys[key.toLowerCase()]=on}
  addEventListener('keydown',e=>{if([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();setKey(e.key,true);if(e.key.toLowerCase()==='f')pulse()});addEventListener('keyup',e=>setKey(e.key,false));
  const dirButtons={up:'w',down:'s',left:'a',right:'d'};
  document.querySelectorAll('.dpad button').forEach(b=>{const key=dirButtons[b.dataset.dir];b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);setKey(key,true)});['pointerup','pointercancel','lostpointercapture'].forEach(ev=>b.addEventListener(ev,()=>setKey(key,false)))});
  let mobileRun=false;const runBtn=$('mobile-run');runBtn.onpointerdown=e=>{e.preventDefault();mobileRun=true};['pointerup','pointercancel','pointerleave'].forEach(ev=>runBtn.addEventListener(ev,()=>mobileRun=false));
  $('mobile-use').onpointerdown=e=>{e.preventDefault();keys.e=true};['pointerup','pointercancel','pointerleave'].forEach(ev=>$('mobile-use').addEventListener(ev,()=>keys.e=false));$('mobile-ability').onclick=pulse;
  function pulse(){if(!active||dead||pulseTimer>0)return;pulseTimer=level>=45?3.1:level>=30?4.2:5;const range=level>=45?650:level>=30?430:270;if(dist(player,stalker)<range){stalker.stun=level>=45?7:level>=30?5.3:3.6;notify(level>=45?'THE CITY ANSWERS YOUR CALL':'SONIC PULSE — THREAT DISRUPTED')}else notify('A SCREAM ECHOES INTO THE FOG');
    if(level>=45){
      sirenAwakened=true;sirenHealth=Math.min(100,sirenHealth+18);screenShake=.9;
      let hits=0;
      for(const b of buildings){if(dist(player,b)<220&&(!b.destroyed)){b.hp=(b.hp||100)-18;if(b.hp<=0){b.destroyed=true;hits++;}}}
      if(hits)notify(`SIREN SCREAM — ${hits} BUILDING${hits===1?'':'S'} DESTROYED`);
      playTone(58,1.4,'sawtooth');
    }else playTone(level>=30?140:82,.7,'sawtooth');
    const cx=vw/2+(stalker.x-player.x),cy=vh/2+(stalker.y-player.y);const ring=document.createElement('i');ring.className='pulse-ring';ring.style.cssText=`left:${cx}px;top:${cy}px;width:42px;height:42px`;document.getElementById('game-shell').appendChild(ring);setTimeout(()=>ring.remove(),850)
  }
  let touchInteract=false;function update(dt){if(!active||dead)return;elapsed+=dt;daytime=(daytime+dt*1.7)%1440;
    let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0),mag=Math.hypot(dx,dy);if(mag){dx/=mag;dy/=mag;player.dir=Math.atan2(dy,dx)}
    const running=(keys.shift||keys[' ' ]||mobileRun)&&player.stamina>2&&mag>0;const base=level>=45?205:level>=30?185:level>=10?170:155;const speed=base*(running?1.65:1);if(running)player.stamina=Math.max(0,player.stamina-dt*27);else player.stamina=Math.min(100,player.stamina+dt*18);player.speed=mag?speed:0;
    // Soft building collision: walls feel solid without trapping the player on corners.
    const nx=player.x+dx*speed*dt,ny=player.y+dy*speed*dt;let blocked=false;for(const b of buildings){if(!b.destroyed&&nx>b.x-13&&nx<b.x+b.w+13&&player.y>b.y-12&&player.y<b.y+b.h+12){blocked=true;break}}if(!blocked)player.x=clamp(nx,12,W-12);blocked=false;for(const b of buildings){if(!b.destroyed&&player.x>b.x-12&&player.x<b.x+b.w+12&&ny>b.y-13&&ny<b.y+b.h+13){blocked=true;break}}if(!blocked)player.y=clamp(ny,12,W-12);
    nearCar=null;let closest=76;for(const c of cars)if(c.active){const d=dist(player,c);if(d<closest){closest=d;nearCar=c}}
    $('interaction').hidden=!(nearCar&&keys.e);if(nearCar&&keys.e){scavenge+=dt;if(scavenge>=1.15){nearCar.active=false;nearCar.timer=22;setXp(nearCar.loot);scavenge=0;notify('+100 XP — CAR SCAVENGED');playTone(390,.14,'triangle')}}else scavenge=0;$('interact-fill').style.width=`${Math.min(100,scavenge/1.15*100)}%`;
    for(const c of cars)if(!c.active){c.timer-=dt;if(c.timer<=0){c.active=true;const spot=rand(40,W-40);if(Math.random()<.5)c.x=spot;else c.y=spot}}
    if(stalker.stun>0)stalker.stun-=dt;else{const d=dist(player,stalker);if(d>22){const speedH=level>=45?45:level>=30?58:level>=10?70:83;stalker.x+=(player.x-stalker.x)/d*speedH*dt;stalker.y+=(player.y-stalker.y)/d*speedH*dt}if(d<34&&stalker.attack<=0){stalker.attack=1.8;player.hp--; $('damage-flash').classList.remove('hit');void $('damage-flash').offsetWidth;$('damage-flash').classList.add('hit');playTone(55,.4,'sawtooth');notify(player.hp>0?'IT FOUND YOU — KEEP MOVING':'THE HOLLOW CAUGHT YOU');if(player.hp<=0){dead=true;setTimeout(()=>{$('hud').hidden=true;$('game-over').hidden=false},800)}}}if(stalker.attack>0)stalker.attack-=dt;
    if(level>=45&&!sirenAwakened&&dist(player,stalker)<420){sirenAwakened=true;notify('SIREN HEAD AWAKENED — BUILDINGS ARE YOUR WEAPON');playTone(64,1.1,'sawtooth')}
    if(level>=45&&dist(player,stalker)<190&&stalker.attack<=0){stalker.attack=2.4;sirenHealth=Math.max(0,sirenHealth-12);screenShake=.55;if(sirenHealth<=0&&!bossDefeated){bossDefeated=true;notify('BOSS DEFEATED — THE SIREN FALLS SILENT');stalker.stun=99;player.hp=3}}
    if(sirenAwakened&&sirenHealth>0)sirenHealth=Math.max(0,sirenHealth-dt*.55);
    screenShake=Math.max(0,screenShake-dt);
    pulseTimer=Math.max(0,pulseTimer-dt);$('ability-status').textContent=pulseTimer>0?`${pulseTimer.toFixed(1)}s`:'READY';$('clock').textContent=`${String(Math.floor(daytime/60)%12||12).padStart(2,'0')}:${String(Math.floor(daytime%60)).padStart(2,'0')} AM`;$('threat-state').textContent=stalker.stun>0?'DISRUPTED':dist(player,stalker)<280?'CLOSE — RUN':'SOMEWHERE NEARBY';
    if(level>=45&&$('boss-health')){$('boss-health').hidden=false;$('boss-fill').style.width=`${sirenHealth}%`}
    if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('event-toast').classList.remove('show')}
  }
  function drawBuilding(b,cx,cy){const x=b.x-cx,y=b.y-cy;if(x+b.w<-40||x>vw+40||y+b.h<-40||y>vh+40)return;if(b.destroyed){ctx.fillStyle='rgba(20,22,21,.9)';ctx.fillRect(x,y+b.h*.58,b.w,b.h*.42);ctx.fillStyle='#323431';for(let i=0;i<5;i++){ctx.save();ctx.translate(x+10+i*(b.w/5),y+b.h*.58);ctx.rotate((i%2?-.45:.45));ctx.fillRect(-4,-12,b.w*.08,16);ctx.restore()}return}const colors=['#202729','#24292a','#292a27','#1c2528'];ctx.fillStyle='#111719';ctx.fillRect(x+5,y+8,b.w,b.h);ctx.fillStyle=colors[b.tone];ctx.fillRect(x,y,b.w,b.h);ctx.fillStyle='rgba(124,137,133,.13)';ctx.fillRect(x+3,y+3,b.w-6,3);ctx.fillStyle='rgba(3,6,7,.32)';ctx.fillRect(x+5,y+b.h-10,b.w-10,5);
    // dim, uneven windows
    for(let wx=x+12;wx<x+b.w-8;wx+=19)for(let wy=y+13;wy<y+b.h-12;wy+=20){const lit=seeded(Math.floor(wx+b.x),Math.floor(wy+b.y))>.83;ctx.fillStyle=lit?'rgba(205,159,88,.48)':'rgba(100,144,144,.13)';ctx.fillRect(wx,wy,5,7)}
    if(b.seed>.77){ctx.fillStyle='#535a54';ctx.fillRect(x+b.w*.47,y+b.h*.4,12,8);ctx.fillStyle='#353d3c';ctx.fillRect(x+b.w*.47+2,y+b.h*.4+2,8,4)}
  }
  function drawLamp(l,cx,cy){const x=l.x-cx,y=l.y-cy;if(x<-50||x>vw+50||y<-50||y>vh+50)return;const glow=ctx.createRadialGradient(x,y,2,x,y,74);glow.addColorStop(0,'rgba(199,173,110,.15)');glow.addColorStop(1,'rgba(199,173,110,0)');ctx.fillStyle=glow;ctx.fillRect(x-74,y-74,148,148);ctx.fillStyle='#4a514d';ctx.fillRect(x-1,y-10,2,20);ctx.fillStyle='#aa9462';ctx.fillRect(x-3,y-12,6,3)}
  function drawCar(c,cx,cy){const x=c.x-cx,y=c.y-cy;if(x<-50||x>vw+50||y<-50||y>vh+50)return;ctx.save();ctx.translate(x,y);ctx.rotate(c.angle);ctx.fillStyle='#070909';ctx.fillRect(-17,-8,36,19);ctx.fillStyle=c.color;ctx.fillRect(-16,-9,32,17);ctx.fillStyle='#141b1c';ctx.fillRect(-6,-7,12,13);ctx.fillStyle='rgba(144,175,172,.36)';ctx.fillRect(-4,-6,8,11);ctx.fillStyle='#a03931';ctx.fillRect(12,-7,3,3);ctx.fillStyle='#d9c484';ctx.fillRect(12,4,3,3);if(c.active){ctx.fillStyle='rgba(203,176,105,.48)';ctx.fillRect(17,-5,19,3);ctx.fillRect(17,3,19,3);ctx.strokeStyle='rgba(224,197,120,.75)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,24+Math.sin(elapsed*3+c.seed*8)*2,0,Math.PI*2);ctx.stroke()}ctx.restore()}
  function drawPerson(x,y,angle,color='#c2c3b5',scale=1){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);ctx.fillStyle='#050708';ctx.beginPath();ctx.ellipse(0,4,8,10,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(0,0,5,8,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e2c582';ctx.beginPath();ctx.arc(2,-5,2,0,Math.PI*2);ctx.fill();ctx.restore()}
  function drawStalker(cx,cy){const x=stalker.x-cx,y=stalker.y-cy;if(x<-180||x>vw+180||y<-180||y>vh+180)return;const scale=level>=45?1.95:level>=30?1.48:level>=10?1.22:1+(Math.sin(elapsed*4)*.04);ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    const halo=ctx.createRadialGradient(0,-18,5,0,-18,level>=45?78:52);halo.addColorStop(0,level>=45?'rgba(190,221,212,.24)':level>=30?'rgba(220,190,116,.16)':'rgba(116,15,20,.23)');halo.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=halo;ctx.beginPath();ctx.arc(0,-18,level>=45?78:52,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=stalker.stun>0?'#88aaa1':'#171c1b';ctx.fillStyle=level>=45?'#8a9d91':level>=30?'#b6bf95':level>=10?'#727f7d':'#111515';ctx.lineWidth=level>=45?7:4;
    ctx.beginPath();ctx.moveTo(-7,-8);ctx.lineTo(-10,35);ctx.lineTo(-20,48);ctx.moveTo(7,-8);ctx.lineTo(10,35);ctx.lineTo(20,48);ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,-18,11,25,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#1a201f';ctx.beginPath();ctx.moveTo(-8,-28);ctx.lineTo(-20,-48);ctx.moveTo(8,-28);ctx.lineTo(20,-48);ctx.stroke();
    if(level>=10){ctx.strokeStyle='#252d2c';ctx.lineWidth=level>=45?8:6;ctx.beginPath();ctx.moveTo(0,-38);ctx.lineTo(0,-72);ctx.stroke();ctx.fillStyle='#1d2423';ctx.beginPath();ctx.ellipse(0,-78,14,10,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#747f79';ctx.lineWidth=2;ctx.stroke()}
    if(level>=45){ctx.fillStyle='#aebcb5';ctx.beginPath();ctx.ellipse(-18,-78,13,20,0,0,Math.PI*2);ctx.ellipse(18,-78,13,20,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#dce8df';ctx.lineWidth=2;ctx.beginPath();ctx.arc(-18,-78,8,0,Math.PI*2);ctx.arc(18,-78,8,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#2a3431';ctx.beginPath();ctx.arc(-18,-78,3,0,Math.PI*2);ctx.arc(18,-78,3,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#b6c0b9';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-18,-58);ctx.lineTo(-18,-42);ctx.moveTo(18,-58);ctx.lineTo(18,-42);ctx.stroke()}
    else if(level>=30){ctx.strokeStyle='#e0d79e';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-11,-78);ctx.lineTo(-2,-91);ctx.lineTo(7,-78);ctx.moveTo(-1,-91);ctx.lineTo(2,-105);ctx.stroke();ctx.fillStyle='#c7b978';ctx.beginPath();ctx.arc(2,-105,5,0,Math.PI*2);ctx.fill()}
    else if(level>=10){ctx.fillStyle='#555f5c';ctx.beginPath();ctx.ellipse(0,-84,16,7,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#7d8883';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-84,11,Math.PI*.1,Math.PI*.9);ctx.stroke()}
    ctx.restore()
  }
  function drawMap(){const w=map.width,h=map.height;mx.clearRect(0,0,w,h);mx.fillStyle='#101516';mx.fillRect(0,0,w,h);const s=w/W;mx.fillStyle='#343a38';for(let i=0;i<8;i++){mx.fillRect(0,(i*CELL+ROAD/2)*s,w,ROAD*s);mx.fillRect((i*CELL+ROAD/2)*s,0,ROAD*s,h)}mx.fillStyle='#555b52';for(const b of buildings)mx.fillRect(b.x*s,b.y*s,b.w*s,b.h*s);mx.fillStyle='#d2b66f';for(const c of cars)if(c.active)mx.fillRect(c.x*s-1,c.y*s-1,2,2);mx.fillStyle='#e55145';mx.beginPath();mx.arc(player.x*s,player.y*s,3,0,Math.PI*2);mx.fill();mx.fillStyle='#941d24';mx.beginPath();mx.arc(stalker.x*s,stalker.y*s,2,0,Math.PI*2);mx.fill()}
  function render(){const cx=clamp(player.x-vw/2,0,W-vw),cy=clamp(player.y-vh/2,0,W-vh);ctx.clearRect(0,0,vw,vh);ctx.fillStyle='#131919';ctx.fillRect(0,0,vw,vh);
    // asphalt grid and cross-streets
    ctx.fillStyle='#242a29';for(let i=Math.floor(cx/CELL)-1;i<Math.ceil((cx+vw)/CELL)+1;i++){let x=i*CELL+ROAD/2-cx;ctx.fillRect(x-ROAD/2,0,ROAD,vh)}for(let i=Math.floor(cy/CELL)-1;i<Math.ceil((cy+vh)/CELL)+1;i++){let y=i*CELL+ROAD/2-cy;ctx.fillRect(0,y-ROAD/2,vw,ROAD)}
    ctx.strokeStyle='rgba(177,169,128,.17)';ctx.lineWidth=1;ctx.setLineDash([12,15]);for(let i=Math.floor(cx/CELL)-1;i<Math.ceil((cx+vw)/CELL)+1;i++){const x=i*CELL+ROAD/2-cx;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,vh);ctx.stroke()}for(let i=Math.floor(cy/CELL)-1;i<Math.ceil((cy+vh)/CELL)+1;i++){const y=i*CELL+ROAD/2-cy;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(vw,y);ctx.stroke()}ctx.setLineDash([]);
    ctx.fillStyle='rgba(92,100,93,.18)';for(let i=0;i<28;i++){let wx=(i*437+Math.floor(cx/170)*83)%W,wy=(i*283+Math.floor(cy/170)*71)%W;let x=wx-cx,y=wy-cy;if(x>0&&x<vw&&y>0&&y<vh){ctx.fillRect(x,y,2,2);ctx.fillRect(x+5,y-3,1,1)}}
    for(const b of buildings)drawBuilding(b,cx,cy);for(const l of lamps)drawLamp(l,cx,cy);for(const c of cars)if(c.active)drawCar(c,cx,cy);
    drawStalker(cx,cy);drawPerson(vw/2,vh/2,player.dir,level>=45?'#8a9d91':level>=30?'#b6bf95':level>=10?'#8a9c9b':'#b9b8a8',level>=10?1.16:1);
    // fog pools drift across blocks; darkness keeps the edge of the city unreadable
    const fog=ctx.createRadialGradient(vw*.55,vh*.48,45,vw*.55,vh*.48,Math.max(vw,vh)*.72);fog.addColorStop(0,'rgba(13,21,22,.03)');fog.addColorStop(.55,'rgba(12,19,21,.18)');fog.addColorStop(1,'rgba(4,7,9,.57)');ctx.fillStyle=fog;ctx.fillRect(0,0,vw,vh);
    const veil=ctx.createLinearGradient(0,0,0,vh);veil.addColorStop(0,'rgba(5,8,10,.13)');veil.addColorStop(.22,'transparent');veil.addColorStop(.8,'transparent');veil.addColorStop(1,'rgba(5,8,10,.28)');ctx.fillStyle=veil;ctx.fillRect(0,0,vw,vh);
    if(active){drawMap();}
  }
  function frame(now){const dt=Math.min(.04,(now-last)/1000||0);last=now;update(dt);render();requestAnimationFrame(frame)}
  updateHud();requestAnimationFrame(frame);
})();
