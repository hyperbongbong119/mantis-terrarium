// v3.3 화면 검증: 낮/밤 캡처, 밤에도 말풍선·하트가 어두워지지 않음, 초파리 프레임, 움직임 줄이기, 핀셋 첫 안내, 그리기 시간
const {chromium}=require('playwright');
const OUT=(process.env.OUT||require('os').tmpdir())+'/';const URL=process.env.URL||'http://localhost:8765/index.html';
const R=[];const ok=(n,c,i='')=>{R.push(c);console.log(c?'PASS':'FAIL',n,i);};
const start=async(p)=>{await p.goto(URL);await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(800);
  await p.click('#startBtn');await p.click('[data-pickid=wang]');await p.click('#goBtn');await p.waitForTimeout(600);await p.evaluate(()=>{document.querySelector('#toast').innerHTML='';});};
(async()=>{const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:860}});const errs=[];p.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.stack||e.message)});
await start(p);
const fly=await p.evaluate(()=>({m:__dbg.FLY.move&&__dbg.FLY.move.n,e:__dbg.FLY.eaten&&__dbg.FLY.eaten.n}));
ok('fruitfly frames loaded (move 2, eaten 3)',fly.m===2&&fly.e===3,JSON.stringify(fly));
// 핀셋 첫 진입 안내
await p.click('[data-tool=food]');await p.click('[data-feedmode=tweez]');await p.waitForTimeout(100);
const t=await p.locator('#toast').innerText();ok('first tweezers toggle shows one-line hint',t.includes('핀셋으로')&&t.split('\n').filter(x=>x.includes('핀셋')).length===1,t);
await p.click('[data-feedmode=drop]');await p.click('[data-back-tray]');
for(const n of [false,true]){
  await p.evaluate(v=>{__dbg.S.dayMode=v?'night':'day';__dbg.setNight(v);__dbg.M.say=null;},n);await p.waitForTimeout(1200);
  await p.evaluate(()=>{document.querySelector('#toast').innerHTML='';});
  await p.locator('#scene').screenshot({path:OUT+'v33-'+(n?'night':'day')+'.png'});
  // 말풍선·하트를 띄우고 캔버스 픽셀 확인 (밤 처리 뒤에 그려졌으면 원래 색 그대로)
  const px=await p.evaluate(()=>new Promise(res=>{const d=__dbg;d.M.say={text:'냠냠 맛있다',t:5};d.G.hearts.length=0;d.G.hearts.push({x:60,y:100,vx:0,vy:0,v:1,age:0.5,sway:0}); // 게임의 spawnHearts와 같은 모양
    setTimeout(()=>{try{const cv=document.querySelector('#scene'),c=cv.getContext('2d');
      const img=c.getImageData(0,0,cv.width,cv.height).data;let bub=0;for(let i=0;i<img.length;i+=4)if(img[i]===255&&img[i+1]===250&&img[i+2]===240)bub++;
      const h=d.G.hearts[0];let best=[0,0,0];if(h&&isFinite(h.x)&&isFinite(h.y)){const a=c.getImageData(Math.round(h.x)-6,Math.round(h.y)-7,13,13).data;for(let i=0;i<a.length;i+=4)if(a[i]-a[i+2]>best[0]-best[2])best=[a[i],a[i+1],a[i+2]];}
      res({bub,heart:best});}catch(e){res({bub:-1,heart:[0,0,0],err:String(e)});}},250);})); // 예외가 나도 멈추지 않고 실패로 보고
  console.log(n?'night':'day','bubble px',px.bub,'heart px',px.heart);
  ok((n?'night':'day')+': speech bubble keeps its paper colour (not dimmed)',px.bub>150,`${px.bub} px`);
  ok((n?'night':'day')+': heart stays bright red',px.heart[0]>200&&px.heart[0]-px.heart[2]>80,JSON.stringify(px.heart));
  await p.evaluate(()=>{__dbg.M.say=null;__dbg.G.hearts.length=0;});
}
// 밤 대비: 사마귀 몸 주변이 배경보다 밝은지 (예전엔 전체를 한 번에 어둡게 해서 묻혔음)
await p.evaluate(()=>{__dbg.M.say=null;});await p.waitForTimeout(150);
const con=await p.evaluate(()=>{const d=__dbg,cv=document.querySelector('#scene'),c=cv.getContext('2d');const lum=(x,y)=>{const a=c.getImageData(Math.round(x),Math.round(y),1,1).data;return 0.3*a[0]+0.59*a[1]+0.11*a[2];};
  const bx=d.M.body.x,by=d.M.body.y;let body=0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)body=Math.max(body,lum(bx+i,by+j));
  const bg=[];for(const dx of [-60,-45,-35,35,45,60])bg.push(lum(bx+dx,by-12));bg.sort((a,b)=>a-b);return {body:+body.toFixed(1),bgMedian:+((bg[2]+bg[3])/2).toFixed(1)};});
ok('night: mantis body brighter than background behind it',con.body>con.bgMedian*1.3,JSON.stringify(con));
// 그리기 시간
const ms=await p.evaluate(()=>new Promise(res=>{let n=0,t0=performance.now();const f=()=>{n++;if(n<120)requestAnimationFrame(f);else res((performance.now()-t0)/n);};requestAnimationFrame(f);}));
ok('frame time fine at night (<25ms avg in headless)',ms<25,ms.toFixed(1)+'ms');
ok('no page errors',errs.length===0,errs.join(';'));
await p.close();
// 움직임 줄이기: 속도선·부스러기 없음, 담쟁이 정지
const c2=await b.newContext({viewport:{width:1280,height:860},reducedMotion:'reduce'});const q=await c2.newPage();const e2=[];q.on('pageerror',e=>e2.push(e.message));
await start(q);
const still=await q.evaluate(()=>new Promise(res=>{const d=__dbg;d.S.dayMode='night';d.setNight(true);d.G.hearts.length=0;d.G.fx.length=0;if(d.G.amb){d.G.amb.leaves=[];d.G.amb.leafT=99;}const cv=document.querySelector('#scene'),c=cv.getContext('2d');
  setTimeout(()=>{const a=c.getImageData(6,12,372,20).data.join();setTimeout(()=>{d.G.hearts.length=0;res(a===c.getImageData(6,12,372,20).data.join());},1500);},400);})); // 하트가 위로 떠오르지 않을 때 담쟁이 띠만 비교
const rm=await q.evaluate(()=>new Promise(res=>{const d=__dbg;d.S.dayMode='night';d.setNight(true);if(d.G.amb){d.G.amb.leaves=[];d.G.amb.leafT=99;} // 밤: 빛줄기 없음, 떨어지는 잎 잠시 멈춤 → 위쪽 띠엔 담쟁이만d.S.owned.wang.full=30;d.M.restT=0;
  const p={type:'fruitfly',x:d.M.claw.x,y:d.M.claw.y,vx:0,vy:0,move:'held',heldT:0,t:0,age:0,flip:1,onFloor:false,jumpT:2,lure:1,wx:0,wy:0,tw:true};d.G.prey.push(p);d.M.prey=p;d.M.state='strike';d.M.st=0;
  let kinds=new Set();const iv=setInterval(()=>{for(const f of d.G.fx)kinds.add(f.k);},30);
  const cv=document.querySelector('#scene'),c=cv.getContext('2d');const top1=c.getImageData(6,12,372,20).data.join();
  setTimeout(()=>{clearInterval(iv);const top2=c.getImageData(6,12,372,20).data.join();res({kinds:[...kinds],state:d.M.state,canopyStatic:top1===top2});},3000);}));
rm.canopyStatic=still;
console.log('reduced motion fx kinds',JSON.stringify(rm));
ok('reduced motion: no snap lines / crumbs / shake',!rm.kinds.includes('snap')&&!rm.kinds.includes('crumb'),JSON.stringify(rm.kinds));
ok('reduced motion: canopy does not sway',rm.canopyStatic);
ok('no page errors (reduced motion)',e2.length===0,e2.join(';'));
console.log('SUMMARY',R.filter(x=>x).length,'/',R.length);await b.close();})();
