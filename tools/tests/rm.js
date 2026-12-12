const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:860},reducedMotion:'reduce'});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8765/index.html');await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(800);
await p.click('#startBtn');await p.click('[data-pickid=wang]');await p.click('#goBtn');await p.waitForTimeout(500);
await p.evaluate(()=>{const d=__dbg;d.S.owned[d.S.active].full=30;d.S.coins=20;});
await p.click('[data-tool=food]');await p.click('[data-feedmode=tweez]');
const box=await p.locator('#scene').boundingBox();const sc=(x,y)=>[box.x+x/384*box.width,box.y+y/216*box.height];
await p.mouse.move(...sc(60,60));await p.mouse.down();
let maxShake=0,maxFlash=0,ready=false;
for(let i=0;i<60;i++){const f=await p.evaluate(()=>{const d=__dbg;return [d.M.head.x+d.M.flip*9,d.M.head.y+1]});await p.mouse.move(...sc(...f),{steps:2});await p.waitForTimeout(120);if(await p.evaluate(()=>__dbg.G.tw&&__dbg.G.tw.ready)){ready=true;break;}}
await p.mouse.up();
for(let i=0;i<30;i++){const v=await p.evaluate(()=>[__dbg.G.shake||0,__dbg.G.flash||0]);maxShake=Math.max(maxShake,v[0]);maxFlash=Math.max(maxFlash,v[1]);await p.waitForTimeout(20);}
const anim=await p.evaluate(()=>getComputedStyle(document.querySelector('.fm.on')).animationName);
console.log(ready&&maxShake===0&&maxFlash===0?'PASS':'FAIL','reduced motion: ready',ready,'maxShake',maxShake,'maxFlash',maxFlash,'anim',anim,'errs',errs.length);
await b.close();})();
