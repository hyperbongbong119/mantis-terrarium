// v3.3 소리 검증: 첫 제스처 전 무음 / 받은 OGG 적용 / 중복 루프 없음 / 음소거·음악·효과 따로 / 탭 숨김 / 낮↔밤 전환 음량 / 사냥 소리 순서 / 에셋 실패 시 합성
// 사용: (cd game && python3 -m http.server 8765 &) ; node tools/tests/snd.js
const {chromium}=require('playwright');
const URL=process.env.URL||'http://localhost:8765/index.html';
const R=[];const ok=(n,c,i='')=>{R.push(c);console.log(c?'PASS':'FAIL',n,i);};
(async()=>{const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:860}});const errs=[];p.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.stack||e.message)});
await p.goto(URL);await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(1200);
ok('no audio before first gesture',await p.evaluate(()=>__dbg.AU.ctx===null));
await p.click('#startBtn');await p.click('[data-pickid=wang]');await p.click('#goBtn');await p.waitForTimeout(400);
await p.evaluate(()=>{__dbg.setNight(false);__dbg.S.dayMode='day';});
// 계측: master 뒤에 분석기, AU.sfx 호출 기록
await p.evaluate(()=>{const A=__dbg.AU;const an=A.ctx.createAnalyser();an.fftSize=2048;A.master.connect(an);window.__an=an;window.__sfx=[];const o=A.sfx.bind(A);A.sfx=n=>{__sfx.push([n,+A.ctx.currentTime.toFixed(3)]);return o(n);};
  window.__meter=(ms)=>new Promise(res=>{const d=new Float32Array(an.fftSize);let pk=0,sum=0,n=0;const t0=performance.now();const iv=setInterval(()=>{an.getFloatTimeDomainData(d);let rms=0;for(const v of d){pk=Math.max(pk,Math.abs(v));rms+=v*v;}sum+=Math.sqrt(rms/d.length);n++;if(performance.now()-t0>ms){clearInterval(iv);res({peak:+pk.toFixed(4),rms:+(sum/n).toFixed(4)});}},40);});});
await p.waitForTimeout(4500); // 음악 페이드인(약 2초) 끝날 때까지
let st=await p.evaluate(()=>({ctx:__dbg.AU.ctx.state,timer:!!__dbg.MUS.timer,mode:__dbg.MUS.mode,src:__dbg.AU.src,notes:__dbg.MUS.notes}));
console.log('state',JSON.stringify(st));
ok('audio starts after gesture, one scheduler, day mode',st.ctx==='running'&&st.timer&&st.mode==='day');
ok('received OGG decoded (strike/munch/miss)',st.src.strike==='ogg'&&st.src.munch==='ogg'&&st.src.miss==='ogg',JSON.stringify(st.src));
// 기준 음량 (낮 음악만)
const base=await p.evaluate(()=>__meter(3000));console.log('day music level',JSON.stringify(base));
ok('day music audible and not clipping',base.rms>0.002&&base.peak<0.6,JSON.stringify(base));
// 중복 루프: init/start/toggle 연타 후 3초 동안 예약된 음 수가 기준과 비슷해야
const rate=async()=>{const n0=await p.evaluate(()=>__dbg.MUS.notes);await p.waitForTimeout(3000);return (await p.evaluate(()=>__dbg.MUS.notes))-n0;};
const r0=await rate();
await p.evaluate(()=>{for(let i=0;i<10;i++){__dbg.AU.init();__dbg.MUS.start();}});
for(let i=0;i<5;i++){await p.evaluate(()=>{__dbg.S.music=false;__dbg.AU.apply();});await p.waitForTimeout(60);await p.evaluate(()=>{__dbg.S.music=true;__dbg.AU.apply();});await p.waitForTimeout(60);}
const r1=await rate();const live=await p.evaluate(()=>__dbg.MUS.live);
ok('no duplicate loop after init×10/start×5/toggle×5',r1<=r0*1.35+2,`notes/3s before ${r0} after ${r1}, live voices ${live}`);
ok('live voices bounded',live<40,`${live}`);
// 낮→밤 크로스페이드: 전환 중 최고 음량이 평소의 1.6배를 넘지 않음
await p.evaluate(()=>{__dbg.S.dayMode='night';__dbg.setNight(true);__dbg.MUS.tick();});
const xf=await p.evaluate(()=>__meter(3000));await p.waitForTimeout(1500);const nightLvl=await p.evaluate(()=>__meter(4000));
console.log('crossfade',JSON.stringify(xf),'night',JSON.stringify(nightLvl),'mode',await p.evaluate(()=>__dbg.MUS.mode));
ok('day→night crossfade without jump',xf.peak<=Math.max(base.peak,nightLvl.peak)*1.6+0.01,JSON.stringify({base,xf,nightLvl}));
ok('night loop audible',nightLvl.rms>0.0005,JSON.stringify(nightLvl));
// 오프라인 렌더로 루프 전체 비교 + 이음새(64스텝→0) 튐 검사
const an=await p.evaluate(async()=>{const M=__dbg.MUS,out={};for(const m of ['day','night']){const d=await M.render(m,9),sr=22050,w=Math.round(sr*0.05),rms=[];let pk=0;
  for(let i=0;i+w<=d.length;i+=w){let s=0;for(let j=i;j<i+w;j++){s+=d[j]*d[j];pk=Math.max(pk,Math.abs(d[j]));}rms.push(Math.sqrt(s/w));}
  const seam=Math.round((0.05+64*M.STEP[m])/0.05),near=Math.max(...rms.slice(seam-4,seam+6)),body=Math.max(...rms.slice(4,seam-6));
  const notes=M.MEL.filter(x=>x!==null).length;out[m]={peak:+pk.toFixed(3),rms:+(rms.slice(0,seam).reduce((a,b)=>a+b,0)/seam).toFixed(4),seamMax:+near.toFixed(4),bodyMax:+body.toFixed(4),loopSec:64*M.STEP[m],onsetsPerSec:+((m==='day'?notes+24+16:notes*0.6+8)/(64*M.STEP[m])).toFixed(2)};}return out;});
console.log('offline loops',JSON.stringify(an));
ok('loops never clip (offline peak < 0.5)',an.day.peak<0.5&&an.night.peak<0.5);
ok('loop seam has no level spike',an.day.seamMax<=an.day.bodyMax*1.25&&an.night.seamMax<=an.night.bodyMax*1.25,JSON.stringify({d:[an.day.seamMax,an.day.bodyMax],n:[an.night.seamMax,an.night.bodyMax]}));
ok('night slower and sparser than day',an.night.loopSec>an.day.loopSec&&an.night.onsetsPerSec<an.day.onsetsPerSec*0.5&&an.night.peak<=an.day.peak*1.1,JSON.stringify(an));
// 음소거
await p.click('#soundBtn');await p.waitForTimeout(400);const mute=await p.evaluate(()=>__meter(800));
ok('mute: silence',mute.peak<0.002,JSON.stringify(mute));
await p.evaluate(()=>__dbg.AU.sfx('strike'));await p.waitForTimeout(150);const mute2=await p.evaluate(()=>__meter(300));
ok('mute: sfx silent too',mute2.peak<0.002,JSON.stringify(mute2));
await p.click('#soundBtn');await p.waitForTimeout(1200);const un=await p.evaluate(()=>__meter(1200));
ok('unmute: music back',un.rms>0.0005,JSON.stringify(un));
// 음악만 끄기 → 효과는 들림
await p.evaluate(()=>{__dbg.S.music=false;__dbg.AU.apply();});await p.waitForTimeout(900);
const mOff=await p.evaluate(()=>__meter(500));
await p.evaluate(()=>__dbg.AU.sfx('ready'));const fxOnly=await p.evaluate(()=>__meter(300));
ok('music off: quiet; sfx still plays',mOff.peak<0.003&&fxOnly.peak>0.01,JSON.stringify({mOff,fxOnly}));
await p.evaluate(()=>{__dbg.S.music=true;__dbg.AU.apply();});
// 슬라이더 (도움말 → 소리 듣기)
await p.click('#helpBtn');await p.waitForTimeout(200);
const hasHelp=await p.locator('#volMusic').count();
if(!hasHelp){await p.evaluate(()=>{document.querySelector('#helpBtn')&&document.querySelector('#helpBtn').click();});await p.waitForTimeout(200);}
ok('listening menu present',await p.locator('#volMusic').count()===1&&await p.locator('[data-hear=munch]').count()===1);
await p.locator('#volMusic').fill('0');await p.waitForTimeout(2600); // 부드러운 페이드(τ≈0.6초)가 끝날 때까지
const v0=await p.evaluate(()=>({g:__dbg.AU.musBus.gain.value,s:__dbg.S.volMusic}));
ok('music slider 0 → music bus ~0, saved',v0.g<0.02&&v0.s===0,JSON.stringify(v0));
await p.locator('#volMusic').fill('60');await p.locator('#volSfx').fill('40');await p.click('[data-hear=ready]');await p.waitForTimeout(500); // 소리가 지나가야 Chrome이 자동화 값을 갱신
const sv=await p.evaluate(()=>({st:__dbg.AU.ctx.state,t:+__dbg.AU.ctx.currentTime.toFixed(2),g:+__dbg.AU.sfxBus.gain.value.toFixed(3),S:__dbg.S.volSfx,saved:(JSON.parse(localStorage.getItem('mantis-terrarium-v1')||'{}')).volSfx}));
ok('sfx slider applies + saved',Math.abs(sv.g-0.4)<0.05&&sv.S===0.4&&sv.saved===0.4,JSON.stringify(sv));
await p.click('[data-hear=munch]');await p.waitForTimeout(100);
await p.click('[data-mus=day]');await p.waitForTimeout(300);ok('preview day music while night scene',await p.evaluate(()=>__dbg.MUS.mode==='day'));
await p.keyboard.press('Escape');await p.waitForTimeout(200);ok('closing menu returns to scene music',await p.evaluate(()=>__dbg.MUS.forced===null&&__dbg.MUS.mode==='night'));
// 탭 숨김
await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
await p.waitForTimeout(800);const hid=await p.evaluate(()=>({st:__dbg.AU.ctx.state,n:__dbg.MUS.notes}));await p.waitForTimeout(600);
const hid2=await p.evaluate(()=>__dbg.MUS.notes);
ok('hidden tab: audio suspended, no scheduling',hid.st==='suspended'&&hid2===hid.n,JSON.stringify({hid,hid2}));
await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'});document.dispatchEvent(new Event('visibilitychange'));});
await p.waitForTimeout(800);const back=await p.evaluate(()=>({st:__dbg.AU.ctx.state,n:__dbg.MUS.notes}));
ok('visible again: resumes without burst',back.st==='running'&&back.n-hid2<25,JSON.stringify(back));
// 사냥 소리 순서 (간편 먹이: 낚아채기 → 퍽 → 냠냠 0.9초 간격)
await p.evaluate(()=>{const d=__dbg;d.S.dayMode='day';d.setNight(false);d.S.owned.wang.full=30;d.M.restT=0;window.__sfx.length=0;});
// 결정적으로: 핀셋에서 놓은 먹이(반드시 잡음)를 사마귀 앞에 두고 낚아채기 시작
await p.evaluate(()=>{const d=__dbg;const q={type:'fruitfly',x:d.M.claw.x,y:d.M.claw.y,vx:0,vy:0,move:'held',heldT:0,t:0,age:0,flip:1,onFloor:false,jumpT:2,lure:1,wx:0,wy:0,tw:true};d.G.prey.push(q);d.M.prey=q;d.M.state='strike';d.M.st=0;d.AU.sfx('strike');});
await p.waitForTimeout(9000);
const seq=await p.evaluate(()=>__sfx.filter(s=>['ready','strike','thud','munch','miss'].includes(s[0])));
console.log('sfx seq',JSON.stringify(seq.slice(0,12)),'all',JSON.stringify((await p.evaluate(()=>__sfx)).slice(0,15)),'state',await p.evaluate(()=>[__dbg.M.state,__dbg.G.prey.length,__dbg.S.owned.wang.full,__dbg.AU.ctx.state,__dbg.G.mode]));
const iS=seq.findIndex(s=>s[0]==='strike'),iT=seq.findIndex(s=>s[0]==='thud');let iN=seq.findIndex((s,i)=>i>iT&&s[0]==='strike');if(iN<0)iN=seq.length;const mun=seq.slice(iT,iN).filter(s=>s[0]==='munch'); // 첫 먹이 한 번의 냠냠만
const gaps=mun.slice(1).map((m,i)=>+(m[1]-mun[i][1]).toFixed(2));
ok('hunt rhythm: strike → thud → munch every ~0.9s',iS>=0&&iT>iS&&mun.length>=2&&gaps.every(g=>g>0.8&&g<1.0),`gaps ${gaps}`);
ok('no page errors',errs.length===0,errs.join(';'));
await p.close();
// 에셋 실패 → 합성 대체
const c2=await b.newContext();await c2.route(/assets\/(sfx|prey)\//,r=>r.abort());const q=await c2.newPage();const e2=[];q.on('pageerror',e=>e2.push(e.message));
await q.goto(URL);await q.evaluate(()=>localStorage.clear());await q.reload();await q.waitForTimeout(800);
await q.click('#startBtn');await q.click('[data-pickid=wang]');await q.click('#goBtn');await q.waitForTimeout(1200);
const fb=await q.evaluate(()=>{__dbg.AU.sfx('strike');__dbg.AU.sfx('munch');__dbg.AU.sfx('miss');return {src:__dbg.AU.src,fly:__dbg.FLY.move};});
await q.click('[data-tool=food]');await q.mouse.click(300,300);await q.waitForTimeout(800);
ok('blocked assets → synth sounds + code fruitfly, no errors',fb.src.strike==='synth'&&fb.src.munch==='synth'&&fb.fly===null&&e2.length===0,JSON.stringify(fb)+e2.join(';'));
console.log('SUMMARY',R.filter(x=>x).length,'/',R.length);
await b.close();})();
