// 게임 안 음악·효과음을 WAV로 뽑아 들어 보기 (게임 코드 그대로 오프라인 렌더)
// 사용: (cd game && python3 -m http.server 8765 &) ; node tools/export_audio.js <출력폴더>
const {chromium}=require('playwright');const fs=require('fs');
const out=(process.argv[2]||'.')+'/';fs.mkdirSync(out,{recursive:true});
const URL=process.env.URL||'http://localhost:8765/index.html';
(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(URL);await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(800);
await p.click('#startBtn');await p.click('[data-pickid=wang]');await p.click('#goBtn');await p.waitForTimeout(1500); // 첫 제스처 → 소리 준비 + OGG 디코드
const files=await p.evaluate(async()=>{
  const {AU,MUS}=__dbg,SR=44100;
  const wav=(d)=>{const n=d.length,buf=new ArrayBuffer(44+n*2),v=new DataView(buf);const W=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
    W(0,'RIFF');v.setUint32(4,36+n*2,true);W(8,'WAVE');W(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,SR,true);v.setUint32(28,SR*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);W(36,'data');v.setUint32(40,n*2,true);
    let pk=0;for(const x of d)pk=Math.max(pk,Math.abs(x));const g=pk>0?Math.min(40,0.7/pk):1; // 듣기 편하게 -3dB 근처로 맞춤(게임 안 비율은 그대로)
    for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,d[i]*g))*32767,true);
    let s='';const u=new Uint8Array(buf);for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return {b64:btoa(s),gain:+g.toFixed(2),peak:+pk.toFixed(4)};};
  const render=async(len,fn)=>{const oc=new OfflineAudioContext(1,Math.ceil(len*SR),SR);await fn(oc);return (await oc.startRendering()).getChannelData(0);};
  const bus=(oc,v)=>{const g=oc.createGain();g.gain.value=v;g.connect(oc.destination);return g;};
  const loop=(m,reps)=>render(reps*64*MUS.STEP[m]+2.5,oc=>{const g=bus(oc,MUS.GAIN*0.6*0.5);for(let i=0;i<reps*64;i++)MUS.sched(oc,g,m,i%64,0.05+i*MUS.STEP[m]);});
  // 효과음은 게임의 AU를 잠깐 오프라인 컨텍스트에 연결해서 그대로 재생
  const withAU=async(oc,steps)=>{const keep={ctx:AU.ctx,sfxBus:AU.sfxBus};const sb=bus(oc,0.8*0.5);
    for(const [t,n] of steps)oc.suspend(t).then(()=>{AU.ctx=oc;AU.sfxBus=sb;AU.sfx(n);AU.ctx=keep.ctx;AU.sfxBus=keep.sfxBus;oc.resume();});};
  const res={};
  res['music_day_loop_x2.wav']=wav(await loop('day',2));
  res['music_night_loop_x2.wav']=wav(await loop('night',2));
  const hunt=[[0.4,'ready'],[1.6,'strike'],[1.75,'thud'],[2.2,'munch'],[3.1,'munch'],[4.0,'munch']];
  res['hunt_demo_ready_strike_munch.wav']=wav(await render(5.5,async oc=>{await withAU(oc,hunt);}));
  res['hunt_demo_with_day_music.wav']=wav(await render(7,async oc=>{const g=bus(oc,MUS.GAIN*0.6*0.5);for(let i=0;i<22;i++)MUS.sched(oc,g,'day',i,0.05+i*MUS.STEP.day);await withAU(oc,hunt.map(([t,n])=>[t+0.6,n]));}));
  res['sfx_each_ready_strike_thud_munch_miss.wav']=wav(await render(6,async oc=>{await withAU(oc,[[0.2,'ready'],[1.4,'strike'],[2.4,'thud'],[3.4,'munch'],[4.8,'miss']]);}));
  res.__src=AU.src;return res;});
for(const [k,v] of Object.entries(files)){if(k==='__src'){console.log('sfx sources',JSON.stringify(v));continue;}fs.writeFileSync(out+k,Buffer.from(v.b64,'base64'));console.log(k,'peak',v.peak,'norm gain',v.gain);}
await b.close();})();
