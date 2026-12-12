// v3.2 핀셋: 모바일 터치 에뮬레이션 (iPhone 13, hasTouch). 탭 시작 → 탭 유도 → 끝 탭 놓기 / 실제 터치 드래그 → 손 떼기
const {chromium,devices}=require('playwright');
const out=(process.env.OUT||require('os').tmpdir())+'/';
const results=[];const ok=(n,c,i='')=>{results.push(c);console.log(c?'PASS':'FAIL',n,i);};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({...devices['iPhone 13']});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>{errs.push(e.stack||e.message);console.log('ERR',e.stack||e.message)});
await p.goto('http://localhost:8765/index.html');await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(800);
await p.tap('#startBtn');await p.tap('[data-pickid=wang]');await p.tap('#goBtn');await p.waitForTimeout(500);
const box=await p.locator('#scene').boundingBox();
const sc=(x,y)=>[box.x+x/384*box.width,box.y+y/216*box.height];
const tap=(x,y)=>p.touchscreen.tap(...sc(x,y));
const cdp=await ctx.newCDPSession(p);
const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:sc(x,y)[0],y:sc(x,y)[1]}]});
const S=()=>p.evaluate(()=>{const d=__dbg,r=d.S.owned[d.S.active];return {st:d.M.state,coins:d.S.coins,tw:d.G.tw?{x:d.G.tw.x,y:d.G.tw.y,ready:d.G.tw.ready}:null,head:[d.M.head.x,d.M.head.y],flip:d.M.flip,hearts:d.G.hearts.length,prey:d.G.prey.length}});
const front=async()=>{const s=await S();return [Math.max(14,Math.min(370,s.head[0]+s.flip*9)),Math.max(24,Math.min(190,s.head[1]+1))];};
const waitFor=async(fn,ms=8000)=>{const t0=Date.now();while(Date.now()-t0<ms){const s=await S();if(fn(s))return s;await p.waitForTimeout(100);}return null;};
const settle=async()=>{await waitFor(s=>!['strike','eat','hunt'].includes(s.st),15000);await p.evaluate(()=>{const d=__dbg;d.G.prey.length=0;d.G.hearts.length=0;d.S.owned[d.S.active].full=30;d.M.restT=0;});};
console.log('viewport',JSON.stringify(p.viewportSize()),'canvas',JSON.stringify(box));
await p.evaluate(()=>{const d=__dbg;d.S.owned[d.S.active].full=30;d.S.coins=50;d.G.prey.length=0;});
await p.tap('[data-tool=food]');await p.waitForTimeout(150);
const fmBox=await p.locator('[data-feedmode=tweez]').boundingBox();
ok('tweezers toggle >=44px tall',fmBox&&fmBox.height>=44,JSON.stringify(fmBox));
await p.locator('[data-feedmode=tweez]').scrollIntoViewIfNeeded();await p.tap('[data-feedmode=tweez]');
// A) 탭 시작 → 엉뚱한 곳 탭(유도만, 과금X) → 앞까지 탭 유도 → 핀셋 끝 탭 = 놓기
let c0=(await S()).coins;
await tap(50,50);await p.waitForTimeout(100);let s=await S();ok('touch tap starts',!!s.tw);
await tap(330,50);await p.waitForTimeout(300);s=await S();ok('tap elsewhere guides, no charge',!!s.tw&&s.coins===c0);
let ready=null;for(let i=0;i<60;i++){const f=await front();s=await S();if(!s.tw)break;if(s.tw.ready){ready=s;break;}if(Math.hypot(f[0]-s.tw.x,f[1]-s.tw.y)>16)await tap(...f);await p.waitForTimeout(250);}
ok('touch guide reaches ready',!!ready);
await p.screenshot({path:out+'twm1.png'});
s=await S();if(s.tw){await tap(s.tw.x,s.tw.y);}await p.waitForTimeout(60);s=await S();
ok('tap on tip releases: one charge',!s.tw&&s.coins===c0-1,`${c0}->${s.coins} st ${s.st}`);
ok('eat follows',!!(await waitFor(s=>s.st==='eat',3000)));
await settle();
// B) 실제 터치 드래그 (touchStart → touchMove... → touchEnd)
c0=(await S()).coins;
await touch('touchStart',60,60);
ready=null;for(let i=0;i<60;i++){const f=await front();await touch('touchMove',...f);await p.waitForTimeout(120);s=await S();if(s.tw&&s.tw.ready){ready=s;break;}}
ok('touch drag reaches ready',!!ready);
await touch('touchEnd',0,0);await p.waitForTimeout(60);s=await S();
ok('lift finger releases: one charge',!s.tw&&s.coins===c0-1,`${c0}->${s.coins}`);
await settle();
// C) 터치 드래그 후 엉뚱한 곳에서 손 떼기 → 과금X, 핀셋 유지 → 취소 버튼
c0=(await S()).coins;
await touch('touchStart',40,40);await touch('touchMove',60,50);await touch('touchMove',80,60);await touch('touchEnd',0,0);await p.waitForTimeout(80);
s=await S();ok('touch wrong lift: no charge, held',!!s.tw&&s.coins===c0);
const pre=await S();await p.tap('[data-twno]');await p.waitForTimeout(60);s=await S();ok('touch cancel button: no charge',!s.tw&&s.coins===c0,JSON.stringify({pre,s,c0}));
ok('no page errors',errs.length===0,errs.join('\n'));
console.log('SUMMARY',results.filter(x=>x).length,'/',results.length);
await b.close();})();
