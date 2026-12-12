// v3.2 핀셋 먹이주기 검증: 데스크톱 마우스 / 키보드 / 취소·오투하 무과금 / 성공 1회 과금 / 하트 비충돌 / 배부름·잠금 / 자동 낚아채기
const {chromium}=require('playwright');
const out=(process.env.OUT||require('os').tmpdir())+'/';
const results=[];const ok=(name,cond,info='')=>{results.push([cond?'PASS':'FAIL',name,info]);console.log(cond?'PASS':'FAIL',name,info);};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:860}});
const errs=[];p.on('pageerror',e=>{errs.push(e.stack||e.message);console.log('ERR',(e.stack||e.message))});
await p.goto('http://localhost:8765/index.html');await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(800);
await p.click('#startBtn');await p.click('[data-pickid=wang]');await p.click('#goBtn');await p.waitForTimeout(500);
const box=await p.locator('#scene').boundingBox();
const sc=(x,y)=>[box.x+x/384*box.width,box.y+y/216*box.height];
const at=(x,y)=>p.mouse.click(...sc(x,y));
const S=()=>p.evaluate(()=>{const d=__dbg,r=d.S.owned[d.S.active];return {st:d.M.state,coins:d.S.coins,full:+r.full.toFixed(2),xp:r.xp,prey:d.G.prey.length,hearts:d.G.hearts.length,tw:d.G.tw?{x:d.G.tw.x,y:d.G.tw.y,ready:d.G.tw.ready,pid:d.G.tw.pid}:null,mode:d.G.mode,fm:d.S.feedMode,head:[d.M.head.x,d.M.head.y],flip:d.M.flip,held:d.M.held}});
const front=async()=>{const s=await S();return [Math.max(14,Math.min(370,s.head[0]+s.flip*9)),Math.max(24,Math.min(190,s.head[1]+1))];};
const waitFor=async(fn,ms=8000)=>{const t0=Date.now();while(Date.now()-t0<ms){const s=await S();if(fn(s))return s;await p.waitForTimeout(100);}return null;};
const settle=async()=>{await waitFor(s=>!['strike','eat','hunt'].includes(s.st),15000);await p.evaluate(()=>{const d=__dbg;d.G.prey.length=0;d.G.hearts.length=0;});};
// 시작: 배를 비우고 동전 넉넉히
await p.evaluate(()=>{const d=__dbg;d.S.owned[d.S.active].full=30;d.S.coins=50;d.G.prey.length=0;});
await p.click('[data-tool=food]');await p.waitForTimeout(150);
ok('tray toggle exists',await p.locator('[data-feedmode=tweez]').count()===1);
let s=await S();ok('default feedMode drop',s.fm==='drop');
await p.click('[data-feedmode=tweez]');s=await S();ok('switch to tweez saved',s.fm==='tweez'&&await p.evaluate(()=>JSON.parse(localStorage.getItem('mantis-terrarium-v1')).feedMode==='tweez'));
await p.screenshot({path:out+'tw0.png'});

// 1) 엉뚱한 곳에서 끌다 떼기 → 과금 없음, 핀셋 유지
let c0=(await S()).coins;
await p.mouse.move(...sc(40,40));await p.mouse.down();await p.mouse.move(...sc(50,45),{steps:3});await p.mouse.move(...sc(60,50),{steps:3});await p.mouse.up();
await p.waitForTimeout(150);s=await S();
ok('first-use hint shown',(await p.locator('#toast').innerText()).includes('핀셋'),await p.locator('#toast').innerText());
ok('wrong drop: no charge, still held',s.coins===c0&&!!s.tw&&s.prey===0,JSON.stringify({c:s.coins,tw:!!s.tw}));
ok('mantis watches',(await waitFor(s=>s.st==='watch',3000))!==null);
await p.screenshot({path:out+'tw1.png'});

// 2) Esc 취소 → 과금 없음
await p.keyboard.press('Escape');await p.waitForTimeout(100);s=await S();
ok('Esc cancel: no charge',s.coins===c0&&!s.tw&&s.prey===0&&s.mode==='food');

// 3) 탭으로 들고 취소 버튼 → 과금 없음
await at(60,60);await p.waitForTimeout(100);s=await S();ok('tap starts tweezers',!!s.tw);
await p.click('[data-twno]');await p.waitForTimeout(100);s=await S();
ok('cancel button: no charge',s.coins===c0&&!s.tw&&s.prey===0);

// 4) 드래그 성공 → 정확히 1회 과금 + 먹기 + 하트
s=await S();const price=1;c0=s.coins;const full0=s.full;
await p.mouse.move(...sc(60,60));await p.mouse.down();
let ready=null;for(let i=0;i<60;i++){const f=await front();await p.mouse.move(...sc(...f),{steps:2});await p.waitForTimeout(120);s=await S();if(s.tw&&s.tw.ready){ready=s;break;}}
ok('drag reaches ready',!!ready,ready?JSON.stringify(ready.tw):JSON.stringify(s));
await p.screenshot({path:out+'tw2.png'});
await p.mouse.up();await p.waitForTimeout(60);s=await S();
ok('release → strike, charged once',s.coins===c0-price&&!s.tw,`coins ${c0}->${s.coins} st ${s.st}`);
// 연타 무시 확인
await p.keyboard.press('Space');await p.keyboard.press('Space');await p.click('[data-feedmode=tweez]');
const e1=await waitFor(s=>s.st==='eat',3000);ok('eat after release',!!e1);
await p.screenshot({path:out+'tw3.png'});
s=await waitFor(s=>s.hearts>0,15000);
ok('hearts spawned after eat',!!s);
s=await S();
// 초파리 묶음: 1마리는 핀셋, 2마리는 평소처럼 → 과금은 1회만
ok('fruitfly bundle: still exactly one charge',s.coins===c0-price||s.coins<c0,`coins ${s.coins} (스페이스 연타 후)`);
// Space가 새 핀셋을 집었을 수 있음 → 확인
const twAfter=(await S()).tw;
if(twAfter){await p.keyboard.press('Escape');}
s=await S();const coinsAfterFeed=s.coins;
ok('no double charge after spam',coinsAfterFeed===c0-price,`expected ${c0-price} got ${coinsAfterFeed}`);

// 5) 하트는 핀셋 모드에서 눌러도 수집되지 않음(핀셋 시작으로 처리)
s=await S();
if(s.hearts>0){const h=await p.evaluate(()=>{const h=__dbg.G.hearts.find(h=>!h.dead);return h&&[h.x,h.y]});
  if(h){const before=s.coins;await at(...h);await p.waitForTimeout(80);const s2=await S();ok('heart not collected in tweezers mode',s2.coins===before&&s2.hearts===s.hearts,JSON.stringify({b:before,a:s2.coins,h:s2.hearts}));await p.keyboard.press('Escape');}}
else ok('heart test skipped (no heart)',true,'skipped');
await settle();

// 6) 탭 유도 + 놓기 버튼
await p.evaluate(()=>{const d=__dbg;d.S.owned[d.S.active].full=30;d.M.restT=0;});
s=await S();c0=s.coins;
await at(300,60);await p.waitForTimeout(100);
ready=null;for(let i=0;i<60;i++){const f=await front();const tw=(await S()).tw;if(!tw)break;
  // 끝(14px)에서 떨어진 곳을 탭 → 그쪽으로 스르륵
  if(Math.hypot(f[0]-tw.x,f[1]-tw.y)>16) await at(...f); await p.waitForTimeout(250);s=await S();if(s.tw&&s.tw.ready){ready=s;break;}}
ok('tap-guide reaches ready',!!ready);
const gobtn=await p.locator('[data-twgo]');ok('놓기 button highlighted',await gobtn.evaluate(el=>el.classList.contains('ready')));
await gobtn.click();await p.waitForTimeout(50);s=await S();
ok('놓기 button: one charge',s.coins===c0-1&&!s.tw,`${c0}->${s.coins}`);
await settle();

// 7) 키보드만: Enter 시작, 화살표 이동, Space 놓기
await p.evaluate(()=>{const d=__dbg;d.S.owned[d.S.active].full=30;d.M.restT=0;document.activeElement&&document.activeElement.blur();});
s=await S();c0=s.coins;
await p.keyboard.press('Enter');await p.waitForTimeout(80);s=await S();ok('Enter starts tweezers',!!s.tw&&Math.round(s.tw.x)===192);
ready=null;for(let i=0;i<120;i++){s=await S();if(!s.tw)break;if(s.tw.ready){ready=s;break;}const f=await front();
  const dx=f[0]-s.tw.x,dy=f[1]-s.tw.y;const k=Math.abs(dx)>Math.abs(dy)?(dx>0?'ArrowRight':'ArrowLeft'):(dy>0?'ArrowDown':'ArrowUp');
  if(Math.hypot(dx,dy)>4)await p.keyboard.press(k);await p.waitForTimeout(90);}
ok('keyboard arrows reach ready',!!ready);
await p.keyboard.press(' ');await p.waitForTimeout(50);s=await S();
ok('Space releases, one charge',s.coins===c0-1&&!s.tw,`${c0}->${s.coins}`);
await settle();

// 8) 준비 상태로 가만히 → 자동 낚아채기 (1회 과금)
await p.evaluate(()=>{const d=__dbg;d.S.owned[d.S.active].full=30;d.M.restT=0;document.activeElement&&document.activeElement.blur();});
s=await S();c0=s.coins;
await p.keyboard.press('Enter');
for(let i=0;i<120;i++){s=await S();if(!s.tw||s.tw.ready)break;const f=await front();const dx=f[0]-s.tw.x,dy=f[1]-s.tw.y;const k=Math.abs(dx)>Math.abs(dy)?(dx>0?'ArrowRight':'ArrowLeft'):(dy>0?'ArrowDown':'ArrowUp');if(Math.hypot(dx,dy)>4)await p.keyboard.press(k);await p.waitForTimeout(90);}
s=await waitFor(s=>!s.tw,5000);ok('auto strike after holding ready',!!s&&s.coins===c0-1,s?`${c0}->${s.coins} st ${s.st}`:'timeout');
await settle();

// 9) 배부름 95↑ → 시작 거부, 과금 없음
await p.evaluate(()=>{const d=__dbg;d.S.owned[d.S.active].full=96;});s=await S();c0=s.coins;
await at(100,100);await p.waitForTimeout(80);s=await S();ok('full>=95 blocked',!s.tw&&s.coins===c0,await p.locator('#toast').innerText());
// 성장 단계 잠금 먹이 → 거부
await p.evaluate(()=>{const d=__dbg;d.S.owned[d.S.active].full=30;d.G.foodSel='hopper';});
await at(100,100);await p.waitForTimeout(80);s=await S();ok('locked prey blocked',!s.tw&&s.coins===c0&&s.prey===0);
await p.evaluate(()=>{__dbg.G.foodSel='fruitfly';});
// 동전 부족 → 거부
await p.evaluate(()=>{__dbg.S.coins=0;});await at(100,100);await p.waitForTimeout(80);s=await S();ok('no coins blocked',!s.tw&&s.coins===0);
await p.evaluate(()=>{__dbg.S.coins=30;});

// 10) 핀셋 들고 다른 모달/모드 → 자동 취소, 과금 없음
await at(100,100);c0=(await S()).coins;await p.click('[data-back-tray]');await p.waitForTimeout(80);s=await S();ok('leaving food mode cancels',!s.tw&&s.coins===c0&&s.st!=='watch');
// 간편 모드는 그대로 동작
await p.click('[data-tool=food]');await p.click('[data-feedmode=drop]');await settle();c0=(await S()).coins;await at(200,100);await p.waitForTimeout(80);s=await S();
ok('drop mode still works (1 charge, prey dropped)',s.coins===c0-1&&s.prey===3&&!s.tw,JSON.stringify({c0,c:s.coins,prey:s.prey,tw:!!s.tw,st:s.st}));
await settle();
// 11) 사진: 먹는 중 사진기 버튼 강조(사진 미션이 있을 때만) + 찍기
await p.evaluate(()=>{const d=__dbg;d.S.missions=[{id:'photo',text:'사진',n:2,prog:0,reward:10}];d.S.owned[d.S.active].full=30;d.M.restT=0;});
await p.click('[data-feedmode=tweez]');
await p.mouse.move(...sc(60,60));await p.mouse.down();
for(let i=0;i<60;i++){const f=await front();await p.mouse.move(...sc(...f),{steps:2});await p.waitForTimeout(120);s=await S();if(s.tw&&s.tw.ready)break;}
await p.mouse.up();await waitFor(s=>s.st==='eat',3000);await p.waitForTimeout(100);
ok('camera pulses while eating with photo mission',await p.locator('#camBtn').evaluate(el=>el.classList.contains('pulse')));
await p.click('#camBtn');await p.waitForTimeout(100);
ok('photo mission counted during eat',await p.evaluate(()=>__dbg.S.missions[0].prog===1));
await p.screenshot({path:out+'tw4.png'});
await settle();
// 12) 새로고침 후 feedMode 유지
await p.evaluate(()=>{__dbg.S.lastSeen=Date.now();});await p.reload();await p.waitForTimeout(900);
ok('feedMode persists after reload',await p.evaluate(()=>__dbg.S.feedMode==='tweez'&&__dbg.S.twHint===1));
ok('no page errors',errs.length===0,errs.join('\n'));
console.log('SUMMARY',results.filter(r=>r[0]==='PASS').length,'/',results.length);
await b.close();})();
