// v3.1(main 96e43ea) 실제 저장 → v3.2 브랜치에서 불러오기 → 핀셋으로 먹이 → 다시 저장 → 새로고침 후 보존 확인
const {chromium}=require('playwright');
const out=(process.env.OUT||require('os').tmpdir())+'/';
const results=[];const ok=(n,c,i='')=>{results.push(c);console.log(c?'PASS':'FAIL',n,i);};
(async()=>{const b=await chromium.launch();
// 1) v3.1에서 플레이해 저장 만들기
let p=await b.newPage({viewport:{width:1280,height:860}});p.on('pageerror',e=>console.log('ERR31',e.message));
await p.goto('http://localhost:8766/index.html');await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(800);
await p.click('#startBtn');await p.click('[data-pickid=wang]');await p.click('#goBtn');await p.waitForTimeout(500);
await p.evaluate(()=>{const d=__dbg;d.S.coins=77;d.S.decor.stump=true;d.S.decorX={stump:150};d.S.owned[d.S.active].full=40;});
await p.click('#camBtn');await p.waitForTimeout(200);await p.click('#camBtn');await p.waitForTimeout(200);
await p.evaluate(()=>{__dbg.S.lastSeen=Date.now();localStorage.setItem('mantis-terrarium-v1',JSON.stringify(__dbg.S));});
const save31=await p.evaluate(()=>localStorage.getItem('mantis-terrarium-v1'));
const o31=JSON.parse(save31);
console.log('v3.1 save bytes',save31.length,'photos',o31.photos.length,'owned',Object.keys(o31.owned),'dex',JSON.stringify(o31.dex||o31.seen||null).slice(0,80),'has feedMode',('feedMode' in o31));
await p.close();
// 2) v3.2에서 같은 저장 불러오기
const ctx=await b.newContext({viewport:{width:1280,height:860}});
await ctx.addInitScript(s=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem('mantis-terrarium-v1',s);sessionStorage.setItem('seeded','1');}},save31);
p=await ctx.newPage();const errs=[];p.on('pageerror',e=>{errs.push(e.message);console.log('ERR32',e.stack||e.message)});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(1000);await p.click('#contBtn');await p.waitForTimeout(600);
// 이어하기 화면이 있으면 닫기
const st=await p.evaluate(()=>({active:__dbg.S.active,coins:__dbg.S.coins,photos:(__dbg.S.photos||[]).length,decorX:__dbg.S.decorX,fm:__dbg.S.feedMode,owned:Object.keys(__dbg.S.owned)}));
console.log('loaded on v3.2',JSON.stringify(st));
ok('v3.1 save loads: active/owned kept',st.active===o31.active&&JSON.stringify(st.owned)===JSON.stringify(Object.keys(o31.owned)));
ok('photos kept',st.photos===o31.photos.length&&st.photos===2,`${st.photos}`);
ok('decorX kept',JSON.stringify(st.decorX)===JSON.stringify(o31.decorX));
ok('coins kept (±offline hearts)',Math.abs(st.coins-77)<=5,`${st.coins}`);
ok('new field defaults to drop',st.fm==='drop');
const dexKeys=['decorOwned','themes','decor','skins','tickets','seenFacts','totalHearts'];
const ownSig=o=>JSON.stringify(Object.fromEntries(Object.entries(o.owned).map(([k,r])=>[k,[r.name,r.stage,r.sp||r.species||'',r.shiny||false]])));
ok('owned mantis identity kept',await p.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(__dbg.S.owned).map(([k,r])=>[k,[r.name,r.stage,r.sp||r.species||'',r.shiny||false]]))))===ownSig(o31));
for(const k of dexKeys) ok('dex field kept: '+k,await p.evaluate(([k,v])=>JSON.stringify(__dbg.S[k])===v,[k,JSON.stringify(o31[k])]));
// 3) 핀셋으로 한 번 먹이고 저장
await p.evaluate(()=>{const d=__dbg;d.S.owned[d.S.active].full=30;d.M.restT=0;d.G.hearts.length=0;d.G.prey.length=0;});
const box=await p.locator('#scene').boundingBox();const sc=(x,y)=>[box.x+x/384*box.width,box.y+y/216*box.height];
const ov=await p.locator('#modal:not([hidden])').count();if(ov){await p.keyboard.press('Escape');}
await p.click('[data-tool=food]');await p.click('[data-feedmode=tweez]');
const c0=await p.evaluate(()=>__dbg.S.coins);
await p.mouse.move(...sc(60,60));await p.mouse.down();
let ready=false;for(let i=0;i<60;i++){const f=await p.evaluate(()=>{const d=__dbg;return [Math.max(14,Math.min(370,d.M.head.x+d.M.flip*9)),Math.max(24,Math.min(190,d.M.head.y+1))]});await p.mouse.move(...sc(...f),{steps:2});await p.waitForTimeout(120);if(await p.evaluate(()=>__dbg.G.tw&&__dbg.G.tw.ready)){ready=true;break;}}
await p.mouse.up();await p.waitForTimeout(80);
const c1=await p.evaluate(()=>__dbg.S.coins);ok('tweezers feed on migrated save: one charge',ready&&c1===c0-1,`${c0}->${c1}`);
await p.evaluate(()=>{__dbg.S.lastSeen=Date.now();});await p.click('[data-back-tray]');
await p.evaluate(()=>localStorage.setItem('mantis-terrarium-v1',JSON.stringify(__dbg.S)));
await p.reload();await p.waitForTimeout(1000);await p.click('#contBtn');await p.waitForTimeout(500);
const o32=await p.evaluate(()=>JSON.parse(localStorage.getItem('mantis-terrarium-v1')));
ok('after re-save+reload: photos/decorX/owned kept',ownSig(o32)===ownSig(o31)&&o32.photos.length===2&&JSON.stringify(o32.decorX)===JSON.stringify(o31.decorX)&&JSON.stringify(Object.keys(o32.owned))===JSON.stringify(Object.keys(o31.owned)));
ok('re-saved has feedMode=tweez, v unchanged',o32.feedMode==='tweez'&&o32.v===o31.v,`v=${o32.v}`);
for(const k of ['decorOwned','themes','decor','skins','tickets']) ok('kept after re-save: '+k,JSON.stringify(o32[k])===JSON.stringify(o31[k]));
// 4) 다시 v3.1로 되돌려도 읽히는지 (새 필드가 무시되는지)
const p3=await b.newPage();const e3=[];p3.on('pageerror',e=>e3.push(e.message));
await p3.goto('http://localhost:8766/index.html');await p3.evaluate(s=>localStorage.setItem('mantis-terrarium-v1',s),JSON.stringify(o32));await p3.reload();await p3.waitForTimeout(1000);await p3.click('#contBtn');await p3.waitForTimeout(500);
ok('v3.2 save still opens on v3.1 (rollback)',e3.length===0&&await p3.evaluate(()=>(__dbg.S.photos||[]).length===2),e3.join(';'));
ok('no page errors (v3.2)',errs.length===0,errs.join('\n'));
console.log('SUMMARY',results.filter(x=>x).length,'/',results.length);
await b.close();})();
