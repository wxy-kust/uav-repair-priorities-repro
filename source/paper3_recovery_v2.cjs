'use strict';
// Paper 3 | synthetic online service recovery | v2.0 | Node.js 18+ standard library only
// Run: node paper3_recovery_v2.cjs [new_output_directory]
const base = {
  "tasks": [
    {
      "release": 0,
      "duration": 4,
      "soft": 8,
      "hard": 12,
      "weight": 2
    },
    {
      "release": 3,
      "duration": 5,
      "soft": 15,
      "hard": 20,
      "weight": 1
    }
  ],
  "repairs": [
    {
      "work": 6,
      "verify": 2
    },
    {
      "work": 4,
      "verify": 1
    }
  ],
  "switchBase": 2,
  "switchHigh": 4,
  "switchCost": 1,
  "cancelCost": 20,
  "crewCost": 0.5,
  "horizon": 30
};
const families = ["SERIAL","HUB","DISTRIBUTED","MODULAR","RANDOM_DAG","PREFERENTIAL_DAG"];
// Compact source controls in family, size, replicate order.
// Each triple stores edge count and total unavailable stage checks over all single/pair cases.
const sourceCounts = [
  [15,73,974], [12,60,840], [13,63,870], [12,60,840], [15,83,1078], [16,82,1090], [16,70,959], [17,72,972], [15,77,1015], [16,76,1002],
  [18,81,1077], [13,62,866], [14,65,896], [16,81,1051], [15,75,992], [18,87,1138], [13,68,928], [15,69,947], [13,62,863], [12,60,840],
  [27,61,1829], [28,71,2097], [35,81,2370], [34,89,2559], [35,90,2598], [29,75,2221], [33,79,2314], [30,75,2189], [31,87,2511], [29,80,2349],
  [32,72,2115], [27,69,2052], [26,64,1905], [32,76,2233], [31,73,2138], [28,60,1800], [29,77,2247], [34,93,2653], [29,86,2496], [29,77,2238],
  [17,77,1039], [13,60,840], [17,75,1009], [16,75,1009], [16,69,946], [13,61,853], [15,62,862], [19,91,1149], [16,70,943], [18,101,1259],
  [17,81,1075], [18,87,1150], [15,74,986], [17,92,1167], [17,71,968], [17,76,1002], [16,66,911], [16,74,983], [16,76,1017], [18,79,1046],
  [35,90,2581], [32,85,2452], [29,72,2121], [34,95,2728], [34,69,2047], [39,107,3037], [31,73,2158], [33,75,2205], [32,84,2433], [34,90,2589],
  [30,76,2232], [33,76,2232], [31,85,2459], [30,71,2099], [32,81,2362], [36,96,2742], [31,70,2076], [33,90,2587], [31,78,2266], [33,75,2205],
  [27,111,1365], [26,113,1372], [27,117,1404], [26,123,1449], [26,113,1376], [28,122,1436], [25,112,1369], [24,115,1392], [25,122,1432], [25,122,1440],
  [26,118,1403], [26,114,1382], [24,117,1398], [26,125,1461], [24,102,1284], [25,109,1334], [25,119,1428], [25,112,1366], [24,118,1408], [24,114,1386],
  [75,198,4914], [75,198,4920], [75,198,4931], [73,190,4786], [75,201,4959], [74,191,4780], [75,199,4935], [75,204,5007], [75,202,4988], [76,201,4950],
  [76,190,4782], [75,199,4931], [75,202,4990], [78,193,4857], [74,201,4974], [73,202,4993], [74,199,4953], [76,193,4843], [75,190,4785], [75,198,4919],
  [15,75,1002], [16,76,1020], [17,83,1094], [17,78,1017], [18,95,1207], [16,75,1003], [16,80,1054], [17,85,1111], [16,70,941], [16,80,1043],
  [16,87,1113], [16,84,1095], [16,75,1005], [17,84,1101], [18,95,1196], [16,76,1012], [17,84,1077], [14,75,990], [18,94,1197], [19,86,1106],
  [27,61,1828], [29,75,2202], [34,89,2578], [34,84,2452], [31,74,2170], [32,71,2100], [38,96,2743], [34,92,2630], [33,91,2615], [32,87,2529],
  [37,83,2414], [35,81,2371], [32,73,2154], [35,96,2764], [28,63,1882], [32,67,1991], [30,75,2209], [34,78,2295], [33,78,2283], [34,75,2210]
];
const inventory = [];
for(const [familyIndex,family] of families.entries()){
  for(const n of [16,32])for(let replicate=0;replicate<20;replicate++){
    const id=family+'_N'+n+'_R'+String(replicate).padStart(2,'0');
    const seed=20261119+(familyIndex+1)*100000+n*100+replicate;
    const entry={id,n,seed}, ref=sourceCounts[inventory.length];
    if(ref){
      entry.e=ref[0];entry.single=ref[1]/(24*n);entry.double=ref[2]/(24*n*(n-1)/2);
    }
    inventory.push(entry);
  }
}


  class PyRng {
    constructor(seed) {
      const a = this.a = new Uint32Array(624);
      a[0] = 19650218;
      for (let i=1;i<624;i++) a[i]=(Math.imul(a[i-1] ^ (a[i-1]>>>30),1812433253)+i)>>>0;
      let i=1;
      for(let k=0;k<624;k++) {const p=a[i-1];a[i]=((a[i] ^ Math.imul(p^(p>>>30),1664525))+seed)>>>0;if(++i===624){a[0]=a[623];i=1;}}
      for(let k=0;k<623;k++) {const p=a[i-1];a[i]=((a[i]^Math.imul(p^(p>>>30),1566083941))-i)>>>0;if(++i===624){a[0]=a[623];i=1;}}
      a[0]=0x80000000; this.i=624;
    }
    word(){const a=this.a;if(this.i>=624){for(let i=0;i<624;i++){const y=(a[i]&0x80000000)|(a[(i+1)%624]&0x7fffffff);a[i]=a[(i+397)%624]^(y>>>1)^((y&1)?0x9908b0df:0);}this.i=0;}let y=a[this.i++];y^=y>>>11;y^=(y<<7)&0x9d2c5680;y^=(y<<15)&0xefc60000;y^=y>>>18;return y>>>0;}
    real(){return ((this.word()>>>5)*67108864+(this.word()>>>6))/9007199254740992;}
    below(n){const k=32-Math.clz32(n);let v;do{v=this.word()>>>(32-k);}while(v>=n);return v;}
    pick(a){return a[this.below(a.length)];}
    sample(a,k){const p=a.slice(),out=[];for(let i=0;i<k;i++){const j=this.below(p.length-i);out.push(p[j]);p[j]=p[p.length-i-1];}return out;}
    shuffle(a){for(let i=a.length-1;i>0;i--){const j=this.below(i+1);[a[j],a[i]]=[a[i],a[j]];}return a;}
  }
  function pop(x){x>>>=0;x-=((x>>>1)&0x55555555);x=(x&0x33333333)+((x>>>2)&0x33333333);return (((x+(x>>>4))&0x0f0f0f0f)*0x01010101)>>>24;}
  function rebuild(rec) {
    const n=rec.n, sz=n/4, family=rec.id.split('_N')[0], high=Number(rec.id.split('_R')[1])%2===1;
    const rng=new PyRng(rec.seed);
    const layers=Array.from({length:4},(_,h)=>Array.from({length:sz},(_,j)=>h*sz+j));
    const hubs=family==="HUB"?layers.slice(0,3).map(l=>rng.sample(l,2)):[];
    const edges=[],outDegree=Array(n).fill(0);
    for(let l=1;l<4;l++)for(let j=0;j<sz;j++){
      const prev=layers[l-1],older=l>=2?layers[l-2]:[];let chosen=[];
      if(family==="SERIAL"||family==="HUB"){chosen=[rng.pick(family==="HUB"?hubs[l-1]:prev)];if(rng.real()<(family==="HUB"?0.35:0.25))chosen.push(rng.pick(prev.filter(u=>u!==chosen[0])));}
      else if(family==="DISTRIBUTED"){chosen=rng.sample(prev,sz<8?2:3);if(older.length&&rng.real()<0.2)chosen.push(rng.pick(older));}
      else if(family==="MODULAR"){const same=prev.filter((v,i)=>i%4===j%4);chosen=[rng.pick(same.length?same:prev)];if(rng.real()<0.35){const set=(rng.real()<0.8&&same.length>1?same:prev).filter(v=>v!==chosen[0]);if(set.length)chosen.push(rng.pick(set));}}
      else if(family==="RANDOM_DAG"){
        const up=layers.slice(0,l).flat(); chosen=up.filter(()=>rng.real()<Math.min(1,2/up.length));
        if(!chosen.length)chosen=[rng.pick(up)];
      } else if(family==="PREFERENTIAL_DAG"){
        const up=layers.slice(0,l).flat();
        for(let k=0;k<2;k++){
          const total=up.reduce((v,u)=>v+1+outDegree[u],0);let target=rng.real()*total,idx=0;
          while(idx<up.length-1&&target>=1+outDegree[up[idx]]){target-=1+outDegree[up[idx]];idx++;}
          chosen.push(up.splice(idx,1)[0]);
        }
      } else throw Error("Unknown archived family "+family);
      for(const u of chosen){edges.push([u,layers[l][j]]);outDegree[u]++;}
    }
    const hot=layers.map(l=>high?rng.sample(l,sz/2):[]);
    const tasks=Array.from({length:6},()=>layers.map((l,i)=>rng.pick(high&&rng.real()<0.65?hot[i]:l)));
    const desc=Array.from({length:n},(_,i)=>1<<i),deg=Array(n).fill(0);
    for(const [u,v] of edges){deg[u]++;deg[v]++;}
    for(let j=edges.length-1;j>=0;j--){const [u,v]=edges[j];desc[u]|=desc[v];}
    function requirements(r) {
      const rr=new PyRng(rec.seed+880000+r*101);
      const pools=layers.map((l,i)=>new Set(new PyRng(rec.seed+990001+i).sample(l,Math.min(sz,Math.max(2,Math.floor((sz+1)/2))))));
      return tasks.flatMap(task=>task.map((main,i)=>{
        const opts=layers[i].filter(u=>u!==main);
        const ranked=high?[...rr.shuffle(opts.filter(x=>pools[i].has(x))),...rr.shuffle(opts.filter(x=>!pools[i].has(x)))]:rr.shuffle(opts);
        return [main,...ranked.slice(0,r-1)].reduce((m,x)=>m|(1<<x),0);
      }));
    }
    if(rec.e!=null&&edges.length!==rec.e)throw Error("Edge mismatch "+rec.id);
    const prim=tasks.flat(), masks=requirements(3);
    const opts=prim.map((p,i)=>[p,...Array.from({length:n},(_,j)=>j).filter(j=>j!==p&&(masks[i]&(1<<j)))]);
    if(opts.some(o=>o.length!==3))throw Error('wrong number of providers');
    if(rec.single!=null){
      const loss=m=>prim.filter(v=>m&(1<<v)).length/24;
      const s=desc.reduce((a,d)=>a+loss(d),0)/n;
      let sum=0;for(let x=0;x<n;x++)for(let y=x+1;y<n;y++)sum+=loss(desc[x]|desc[y]);
      if(Math.abs(s-rec.single)>1e-10||Math.abs(sum/(n*(n-1)/2)-rec.double)>1e-10)throw Error('archive controls');
    }
    return {...rec,family,rep:Number(rec.id.split('_R')[1]),edges,opts,desc};
  }

const networks=inventory.map(rebuild);
const expected=[[14.70,30.40],[16.35,32.65],[25.40,74.95],[16.55,32.70],[23.90,49.80],[24,48]];
for (const [f,fam] of families.entries())for(const [j,n] of [16,32].entries()){const rows=networks.filter(q=>q.n===n&&q.family===fam);if(Math.abs(rows.reduce((s,q)=>s+q.edges.length,0)/20-expected[f][j])>1e-8)throw Error('family mean');}

const settings={off1:[1,0],mix1:[1,1],on1:[1,2],off2:[2,0],mix2:[2,1],on2:[2,2],slow_switch:[1,1],burst:[1,1],overrun:[1,1],compound:[1,1],more_faults:[1,1]};
const mainCells=['off1','mix1','on1','off2','mix2','on2'],stressCells=['slow_switch','burst','overrun','compound','more_faults'];
const policies=['SPT_EDF','marginal','backlog_joint','CE_joint','SAA_repair','SAA_dispatch','SAA_joint'];
const protocol={dev:'rep 0–7; one tape; mix1 and on2',test:'rep 8–19; 3 tapes per network per cell',M:[2,6,12],primary:'paired mean CE_joint minus SAA_joint in six balanced main cells; 4000 family × size stratified network bootstrap replicates',objective:'20 per cancellation, priority-specific tardiness, 1 per standby use, 0.5 per occupied crew-slot',forecast:'Public total count and arrival horizon; nominal iid arrival times uniform after t=0, types by layer weights 1:2:3:4, class A probability 1/2. Same forecasts under distribution shift.',publicInformation:'Network, disturbed functions, nominal repair times, standby qualification and switching duration known; individual future requests and realized repair durations hidden.',lookahead:'Search ordered first two pending starts, shortest-duration suffix, two standby dispatch modes. Future demand in CE represented by one deterministic stratified stream; SAA uses common random forecast paths. Proxy schedule has serial earliest feasible reservations in due-date order.',objectiveBasis:'relative points per scenario; stage-level requests, not aircraft-level end-to-end success',exact:'Offline exhaustive schedule search for 3 repairs and 5 requests, separate tapes; independent integer-time verification on a subset.',tuning:'minimize development mean cost; smaller M breaks exact ties',simulation:'one simulated minute per slot; period, freshness and latency remain in original ticks; indefinite uninterrupted handoff gate',crossing:'time zero civil service outage; nonurgent single-area point-to-point request boundary'};
function hash(...xs){let z=2166136261;for(const x of xs){z=Math.imul(z^(x>>>0),16777619);z^=z>>>13;}return z>>>0;}
function rng(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
const pick=(a,u)=>a[Math.min(a.length-1,Math.floor(a.length*u))];
function profiles(test){
 const a=[];for(const f of [200,800])for(const s of (test?[100,350,600]:[0,250,500]))for(const life of (test?[180,380]:[120,320]))for(const cap of (test?[75,125]:[50,100]))for(const lag of (test?[40,100]:[20,80])){
 a.push({f,s,life,cap,lag,ok:cap>=100&&s+lag<=life&&40+lag<=life});}return a;
}
const grid=[profiles(false),profiles(true)];
const layerSample=[0,1,1,2,2,2,3,3,3,3], inf=10000;
function type(u,v){return Math.floor(u*6)*4+pick(layerSample,v);}
function job(id,a,h,high){const q=base.tasks[high?0:1];return {id,a,h,p:q.duration,d:a+q.soft-q.release,b:a+q.hard-q.release,w:q.weight};}
function instance(net,tape,cell,small=false){
 const [crews,reg]=settings[cell],K=small?3:cell==='more_faults'?5:4;
 const J=small?5:cell==='compound'?18:12,init=small?2:3,window=small?10:18;
 const key=hash(net.seed,tape,small?17:389),rf=rng(hash(key,101)),rd=rng(hash(key,102)),rg=rng(hash(key,103)),rj=rng(hash(key,104));
 const faults=[],nom=[],dur=[];const masks=Array(net.n).fill(0),L=net.n/4;
 for(let k=0;k<K;k++){const layer=[0,1,2,0,3][k];
 const opts=Array.from({length:L},(_,i)=>layer*L+i).filter(x=>!faults.includes(x));const v=pick(opts,rf());faults.push(v);
 const w=base.repairs[rd()<0.5?0:1],e=w.work+w.verify;nom.push(e);dur.push(e+pick([-2,0,0,2],rd())+(['overrun','compound'].includes(cell)?3:0));
 for(let u=0;u<net.n;u++)if(net.desc[v]&(1<<u))masks[u]|=1<<k;}
 const all=grid[+(net.rep>=8)],valid=all.filter(p=>p.ok),gate=[],profileIds=[];
 for(let h=0;h<24;h++){const p=pick(reg===2?valid:all,rg());gate.push(Boolean(reg&&p.ok));profileIds.push(all.indexOf(p));}
 const sw=cell==='slow_switch'||cell==='compound'?base.switchHigh:base.switchBase;
 const jobs=[];for(let i=0;i<J;i++){const u=rj(),v=rj(),w=rj(),x=rj(),q=['burst','compound'].includes(cell)?u*u:u;
 jobs.push(job(i,i<init?0:1+Math.floor(q*window),type(v,w),x<0.5));}
 return {net:net.id,family:net.family,n:net.n,rep:net.rep,tape,cell,K,J,init,window,crews,faults,nom,dur,masks,opts:net.opts,gate,profileIds,sw,jobs,forecast:hash(key,7933)};
}
function conditional(base,elapsed,u,mean){
 const v=[base-2,base,base,base+2].filter(x=>x>elapsed);
 return v.length?(mean?v.reduce((p,q)=>p+q,0)/v.length:pick(v,u)):elapsed+1;
}
const byDue=(a,b)=>a.d-b.d||b.w-a.w||a.id-b.id;
function makePaths(I,t,seen,style,M){
 const out=[],left=I.J-seen;
 for(let m=0;m<M;m++){
 const r=rng(hash(I.forecast,t,m,100)),u=Array.from({length:I.K},()=>r()),jobs=[];
 if(style!=='backlog'&&t<I.window){
 for(let j=0;j<left;j++){let a,h,hi;
 if(style==='ce'){
 const phase=(hash(I.forecast,t,419)%60)/60;
 a=t+1+Math.min(I.window-t-1,Math.floor((j+0.5)/left*(I.window-t)));
 h=type((j/left+phase)%1,(j*0.61803398875+phase)%1);hi=(j+Math.floor(phase*60))%2===0;
 }else{a=t+1+Math.floor(r()*(I.window-t));h=type(r(),r());hi=r()<0.5;}
 jobs.push(job(100+j,a,h,hi));}}
 out.push({jobs,u,mean:style!=='saa'});}
 return out;
}

function resourceReady(I,repair){
 const stop=Array(1<<I.K).fill(0);
 for(let s=1;s<stop.length;s++){const bit=s&-s;stop[s]=Math.max(stop[s^bit],repair[31-Math.clz32(bit)]);}
 return I.masks.map(s=>stop[s]);
}
function planFinish(I,t,S,order,path){
 const crew=Array(I.crews).fill(t),release=Array(I.K).fill(0);let active=0;
 for(let k=0;k<I.K;k++)if(S.start[k]>=0&&!S.done[k]){
 const e=t-S.start[k];release[k]=S.start[k]+conditional(I.nom[k],e,path.u[k],path.mean);crew[active++]=release[k];}
 for(const k of order){let c=0;for(let h=1;h<crew.length;h++)if(crew[h]<crew[c])c=h;
 release[k]=crew[c]+conditional(I.nom[k],-1,path.u[k],path.mean);crew[c]=release[k];}
 return resourceReady(I,release);
}
function candidates(I,pending,shortOnly){
 const o=pending.slice().sort((a,b)=>I.nom[a]-I.nom[b]||a-b);
 if(shortOnly||o.length<=1)return [o];
 const out=[];for(const a of o)for(const b of o)if(a!==b)out.push([a,b,...o.filter(x=>x!==a&&x!==b)]);return out;
}
function nextSlot(at,work,vcal,scal){
 // Each calendar is small. Recheck all intervals after jumping over a conflict.
 let s=Math.ceil(at),old;
 do{old=s;for(const [a,b] of vcal)if(s<b&&s+work>a)s=b;
 if(scal)for(const [a,b] of scal)if(s<b&&s+work>a)s=b;}while(s!==old);
 return s;
}
function forecastCost(I,t,S,ready,jobs,care){
 const used=Array.from({length:I.n},()=>[]),reserve=[];
 for(let v=0;v<I.n;v++)if(S.busy[v]>t)used[v].push([t,S.busy[v]]);
 if(S.spare>t)reserve.push([t,S.spare]);
 let score=0;
 for(const j of jobs){
 const opts=I.opts[j.h];let bestKey=Infinity,bestV=-1,bestAt=0,bestEnd=0,bestAlt=false;
 for(let index=0;index<(I.gate[j.h]?3:1);index++){
 const v=opts[index],alt=index>0,p=j.p+(alt?I.sw:0);
 const s=nextSlot(Math.max(t,j.a,ready[v]),p,used[v],alt?reserve:null),end=s+p;
 if(end>j.b)continue;
 const key=care?end+(alt?2:0):s;
 if(key<bestKey){bestKey=key;bestV=v;bestAt=s;bestEnd=end;bestAlt=alt;}
 }
 if(bestV<0){score+=base.cancelCost;continue;}
 used[bestV].push([bestAt,bestEnd]);if(bestAlt)reserve.push([bestAt,bestEnd]);
 score+=j.w*Math.max(0,bestEnd-j.d)+(bestAlt?base.switchCost:0);
 }
 return score;
}
function nextPlan(I,t,S,name,M){
 const pending=I.nom.map((_,k)=>k).filter(k=>S.start[k]<0), shortest=candidates(I,pending,true)[0];
 if(name==='SPT_EDF')return [shortest,false];
 if(name==='marginal'){
 let mask=0;I.nom.forEach((_,k)=>{if(!S.done[k])mask|=1<<k;});const weights=Array(24).fill(0);
 for(const j of S.queue)weights[j.h]+=j.w;
 for(let h=0;h<24;h++)weights[h]+=(I.J-S.seen)*1.5*(h%4+1)/60;
 function service(m){let sum=0;for(let h=0;h<24;h++){const [v,p,q]=I.opts[h];sum+=weights[h]*(!(I.masks[v]&m)?1:I.gate[h]&&(!(I.masks[p]&m)||!(I.masks[q]&m))?4/(4+I.sw):0);}return sum;}
 const seq=[];while(seq.length<pending.length){let kBest=-1,best=-Infinity,initial=service(mask);
 for(const k of shortest)if(!seq.includes(k)){const z=(service(mask&~(1<<k))-initial)/I.nom[k];
 if(z>best+1e-10){best=z;kBest=k;}}
 seq.push(kBest);mask&=~(1<<kBest);}
 return [seq,false];
 }
 const style=name==='CE_joint'?'ce':name==='backlog_joint'?'backlog':'saa';
 const samples=name==='LHS_joint'?latinBank(I,t,S.seen,M):makePaths(I,t,S.seen,style,style==='saa'?M:1);
 for(const p of samples)p.demand=[...S.queue,...p.jobs].sort(byDue);
 let value=Infinity,selected;
 for(const order of candidates(I,pending,name==='SAA_dispatch')){
 const score=[0,0],both=name!=='SAA_repair'&&I.gate.some(Boolean);
 for(const path of samples){
 const ready=planFinish(I,t,S,order,path);
 score[0]+=forecastCost(I,t,S,ready,path.demand,false);
 if(both)score[1]+=forecastCost(I,t,S,ready,path.demand,true);
 }
 for(let m=0;m<(both?2:1);m++)if(score[m]<value-1e-9){value=score[m];selected=[order,Boolean(m)];}
 }
 return selected;
}
function simulate(I,policy,M,trace=false){
 const S={queue:[],busy:Array(I.n).fill(0),spare:0,start:Array(I.K).fill(-1),done:Array(I.K).fill(false),seen:0};
 let served=0,on=0,altN=0,tardy=0,rmax=0,order=[],care=false,decisions=0;const log=[];
 for(let t=0;t<100;t++){
 for(let k=0;k<I.K;k++)if(S.start[k]>=0&&!S.done[k]&&S.start[k]+I.dur[k]===t){
 S.done[k]=true;rmax=t;if(trace)log.push([t,'end',k]);}
 for(const j of I.jobs)if(j.a===t){S.queue.push(j);S.seen++;}
 S.queue=S.queue.filter(j=>j.p+t<=j.b).sort(byDue);
 const free=I.crews-S.start.filter((s,k)=>s>=0&&!S.done[k]).length;
 if(free>0&&S.start.includes(-1)){
 const plan=nextPlan(I,t,S,policy,M);order=plan[0];care=plan[1];decisions++;
 for(const k of order.slice(0,free)){S.start[k]=t;if(trace)log.push([t,'start',k,+care]);}
 }
 let mask=0;S.done.forEach((x,k)=>{if(!x)mask|=1<<k;});
 const predicted=care?planFinish(I,t,S,order.filter(k=>S.start[k]<0),{u:Array(I.K).fill(0),mean:true}):null;
 const waiting=[];
 for(const j of S.queue){
 const opts=I.opts[j.h],primary=opts[0];let v=-1,alt=false;
 if(!(I.masks[primary]&mask)&&S.busy[primary]<=t)v=primary;
 else if(I.gate[j.h]&&S.spare<=t&&t+j.p+I.sw<=j.b
 &&(!care||Math.max(S.busy[primary],predicted[primary])>t+I.sw+2||Math.max(S.busy[primary],predicted[primary])+j.p>j.b)){
 for(const b of opts.slice(1))if(!(I.masks[b]&mask)&&S.busy[b]<=t){v=b;alt=true;break;}
 }
 if(v<0){waiting.push(j);continue;}
 const end=t+j.p+(alt?I.sw:0);S.busy[v]=end;if(alt){S.spare=end;altN++;}
 served++;if(end<=j.d)on++;tardy+=j.w*Math.max(0,end-j.d);
 if(trace)log.push([t,'serve',j.id,v,end,+alt]);}
 S.queue=waiting;
 if(S.done.every(Boolean)&&S.seen===I.J&&!waiting.length)break;
 }
 if(!S.done.every(Boolean)||S.seen!==I.J)throw Error('time limit');
 const cancel=I.J-served,crewCost=base.crewCost*I.dur.reduce((u,v)=>u+v,0);
 return {cost:base.cancelCost*cancel+tardy+base.switchCost*altN+crewCost,on,served,J:I.J,cancel,alt:altN,tardy,crewCost,rmax,decisions,...(trace?{log}:{})};
}

function development(){
 const out=[];
 for(const net of networks.filter(x=>x.rep<8))for(const cell of ['mix1','on2']){
 const I=instance(net,0,cell);
 for(const m of protocol.M){const s=simulate(I,'SAA_joint',m);out.push({id:net.id,cell,m,cost:s.cost});}
 }
 return out;
}
function selectedM(dev){
 return protocol.M.map(m=>[m,dev.filter(x=>x.m===m).reduce((s,x)=>s+x.cost,0)/dev.filter(x=>x.m===m).length]).sort((a,b)=>a[1]-b[1]||a[0]-b[0])[0][0];
}
function verify(I,s){
 const jobs=new Map(I.jobs.map(j=>[j.id,j])), repair=new Map,served=new Set(),cal=Array.from({length:I.n+1},()=>[]),crews=[];
 let on=0,late=0,alts=0;
 for(const e of s.log){if(e[1]==='start'){
 const [t,,k]=e;if(repair.has(k))throw Error('duplicate repair');repair.set(k,t+I.dur[k]);crews.push([t,t+I.dur[k]]);
 }else if(e[1]==='serve'){
 const [t,,i,v,end,alt]=e,j=jobs.get(i);
 if(served.has(i)||t<j.a||end>j.b||end!==t+j.p+(alt?I.sw:0)||!I.opts[j.h].includes(v)||Boolean(alt)!==(v!==I.opts[j.h][0])||(alt&&!I.gate[j.h]))throw Error('request feasibility');
 for(let k=0;k<I.K;k++)if((I.masks[v]&(1<<k))&&(!repair.has(k)||repair.get(k)>t))throw Error('repair precedence');
 cal[v].push([t,end]);if(alt)cal[I.n].push([t,end]);served.add(i);on+=+(end<=j.d);late+=j.w*Math.max(0,end-j.d);alts+=alt;
 }}
 for(const ints of cal){ints.sort((a,b)=>a[0]-b[0]);for(let i=1;i<ints.length;i++)if(ints[i][0]<ints[i-1][1])throw Error('overlap');}
 for(let t=0;t<100;t++)if(crews.filter(([a,b])=>a<=t&&t<b).length>I.crews)throw Error('crew overlap');
 const cost=(I.J-served.size)*base.cancelCost+late+alts*base.switchCost+I.dur.reduce((a,b)=>a+b,0)*base.crewCost;
 if(repair.size!==I.K||s.rmax!==Math.max(...repair.values())||cost!==s.cost||s.on!==on||s.served!==served.size||s.alt!==alts)throw Error('metric mismatch');
}
const fields=['cost','on','served','J','cancel','alt','tardy','crewCost','rmax','decisions'];
function testChunk(family,M,tape){
 const rows=[];let audit=0;
 for(const net of networks.filter(q=>q.family===family&&q.rep>=8))for(const cell of [...mainCells,...stressCells]){
 const I=instance(net,tape,cell);
 for(const p of policies){const s=simulate(I,p,M,true);verify(I,s);audit++;
 rows.push([net.id,cell,tape,p,...fields.map(k=>s[k])]);}
 }
 return {rows,audit};
}

const avg=x=>x.reduce((a,b)=>a+b,0)/x.length;
const quant=(a,p)=>{const z=a.slice().sort((a,b)=>a-b),h=(z.length-1)*p,k=Math.floor(h);return z[k]+(z[Math.min(k+1,z.length-1)]-z[k])*(h-k);};
function analyze(raw,cert,xchg,dev){
 const index=new Map();
 for(const row of raw){const k=[row[0],row[1],row[2]].join('|');if(!index.has(k))index.set(k,{});index.get(k)[row[3]]=row;}
 const samples=[...index.values()],ids=networks.filter(v=>v.rep>=8).map(x=>x.id),strata=[];
 for(const f of families)for(const n of [16,32])strata.push(ids.filter(id=>id.startsWith(f+'_N'+n+'_')));
 const cluster=(pairs)=>{
 const per=new Map;for(const [id,val] of pairs){if(!per.has(id))per.set(id,[]);per.get(id).push(val);}
 const groups=strata.map(g=>g.filter(v=>per.has(v)).map(v=>avg(per.get(v)))).filter(x=>x.length);
 const R=rng(832911),boot=[],n=groups.reduce((a,g)=>a+g.length,0);
 for(let i=0;i<4000;i++){let total=0;for(const g of groups)for(let k=0;k<g.length;k++)total+=pick(g,R());boot.push(total/n);}
 return [avg(groups.flat()),quant(boot,.025),quant(boot,.975)];
 };
 function summarize(samples,p){
 const rows=samples.map(s=>s[p]);const cost=rows.map(r=>r[4]);
 const J=rows.reduce((a,r)=>a+r[7],0);
 const ordered=cost.slice().sort((a,b)=>b-a),tail=cost.length*.1,i=Math.floor(tail);
 const topMean=(ordered.slice(0,i).reduce((a,b)=>a+b,0)+(tail-i)*(ordered[i]??0))/tail;
 return {p,N:cost.length,cost:avg(cost),on:rows.reduce((a,r)=>a+r[5],0)/J,completion:rows.reduce((a,r)=>a+r[6],0)/J,
     tail:topMean,alt:avg(rows.map(r=>r[9])),rmax:avg(rows.map(r=>r[12])),repair:avg(rows.map(r=>r[11]))};
 }
 function compare(samples,p,q){
 const val=samples.map(s=>s[p][4]-s[q][4]),g=cluster(samples.map((s,i)=>[s[p][0],val[i]]));
 return {p,q,N:val.length,delta:g[0],lo:g[1],hi:g[2],pct:g[0]/avg(samples.map(s=>s[p][4])),win:val.filter(v=>v>0).length/val.length,tie:val.filter(v=>!v).length/val.length,lose:val.filter(v=>v<0).length/val.length};
 }
 const main=samples.filter(s=>mainCells.includes(s.SAA_joint[1]));
 const summary=policies.map(p=>summarize(main,p));
 const contrast=policies.filter(p=>p!=='SAA_joint').map(p=>compare(main,p,'SAA_joint'));
 const policyMetrics=Object.keys(settings).flatMap(cell=>policies.map(p=>({cell,...summarize(samples.filter(s=>s[p][1]===cell),p)})));
 const perCell=Object.keys(settings).map(cell=>{const a=samples.filter(s=>s.SAA_joint[1]===cell);return {cell,...compare(a,'CE_joint','SAA_joint'),...{loss:avg(a.map(s=>s.SAA_joint[4]))}};});
 const byFamily=families.map(f=>({family:f,...compare(main.filter(s=>s.SAA_joint[0].startsWith(f+'_N')),'CE_joint','SAA_joint')}));
 const components=[['on',5],['completion',6]].map(([name,h])=>{const ps=main.map(s=>[s.SAA_joint[0],(s.SAA_joint[h]-s.CE_joint[h])/s.SAA_joint[7]*100]);const [delta,lo,hi]=cluster(ps);return {metric:name,delta,lo,hi};});
 const resources=[];
 for(const [a,b] of [['off1','off2'],['mix1','mix2'],['on1','on2'],['off1','on1'],['off2','on2'],['mix1','slow_switch'],['mix1','burst'],['mix1','overrun'],['mix1','compound'],['mix1','more_faults']]){
 const va=samples.filter(s=>s.SAA_joint[1]===a).map(s=>s.SAA_joint);
 const pairs=va.map(r=>[r[0],r[4]-index.get([r[0],b,r[2]].join('|')).SAA_joint[4]]);
 const [delta,lo,hi]=cluster(pairs);resources.push({a,b,delta,lo,hi});}
 const interactions=ids.flatMap(id=>[0,1,2].map(t=>{const get=cell=>index.get([id,cell,t].join('|')).SAA_joint[4];
 return [id,(get('off1')-get('off2'))-(get('on1')-get('on2'))];}));
 const interaction=cluster(interactions);
 const oracle=policies.map(p=>({p,mean:avg(cert.exact.map(row=>row[p])),oracle:avg(cert.exact.map(row=>row.best)),
 gap:avg(cert.exact.map(row=>row[p]-row.best)),hit:cert.exact.filter(row=>row[p]===row.best).length,
 relative:(avg(cert.exact.map(row=>row[p]))/avg(cert.exact.map(row=>row.best))-1),max:Math.max(...cert.exact.map(row=>row[p]-row.best))}));
 const xrows=xchg.rows,thresholds=xchg.critical;
 const switches={n:xrows.reduce((a,r)=>a+r.assignments,0),strict:thresholds.length,verified:xchg.checked,
    same:xrows.reduce((a,r)=>a+r.sameStrict,0),tieOne:xrows.reduce((a,r)=>a+r.oneTie,0),tieBoth:xrows.reduce((a,r)=>a+r.twoTies,0),
    q:[.25,.5,.75].map(p=>quant(thresholds,p)),byFamily:families.map(f=>{const a=xrows.filter(r=>r.family===f);return [f,a.reduce((s,r)=>s+r.strictSwitch,0),a.reduce((s,r)=>s+r.assignments,0)];})};
 return {summary,contrast,components,perCell,policyMetrics,byFamily,resources,interaction,oracle,switches,audit:raw.length,prefix:cert.prefix,devM:selectedM(dev)};
}

function perm(a){
 if(a.length===0)return [[]];const out=[];for(const x of a)for(const tail of perm(a.filter(y=>x!==y)))out.push([x,...tail]);return out;
}
function realReady(I,order){
 const crew=Array(I.crews).fill(0),end=Array(I.K);
 for(const k of order){const i=crew.indexOf(Math.min(...crew));end[k]=crew[i]+I.dur[k];crew[i]=end[k];}
 return resourceReady(I,end);
}
function exactRecovery(I,repeatCheck){
 const sequences=perm(I.dur.map((_,i)=>i)),jobs=I.jobs;
 const schedules=new Set();let best=jobs.length*20,other=jobs.length*20,visits=0,checks=0;
 for(const order of sequences){
 const ready=realReady(I,order),key=ready.join(',');if(schedules.has(key))continue;schedules.add(key);
 const cal=Array.from({length:I.n},()=>[]),pool=[];
 function enumerate(mask,cost){
 visits++;if(cost>=best)return;
 best=Math.min(best,cost+20*(jobs.length-pop(mask)));
 for(let j=0;j<jobs.length;j++)if(!(mask&(1<<j))){
 const q=jobs[j];for(let i=0;i<(I.gate[q.h]?3:1);i++){
 const v=I.opts[q.h][i],alt=i>0,p=q.p+(alt?I.sw:0);
 const s=nextSlot(Math.max(q.a,ready[v]),p,cal[v],alt?pool:null),e=s+p;
 if(e>q.b)continue;const item=[s,e];cal[v].push(item);if(alt)pool.push(item);
 enumerate(mask|(1<<j),cost+(alt?1:0)+q.w*Math.max(0,e-q.d));
 cal[v].pop();if(alt)pool.pop();
 }}}
 enumerate(0,0);
 if(repeatCheck){
 // Alternative exact search: start slots and nonoverlap masks, fixed request order.
 const domains=jobs.map(q=>{
 const a=[];for(let i=0;i<(I.gate[q.h]?3:1);i++){
 const v=I.opts[q.h][i],alt=i>0,p=q.p+(alt?I.sw:0);
 for(let s=Math.max(q.a,ready[v]);s+p<=q.b;s++){
 if(s+p>=31)throw Error('small verification bitset horizon exceeded');
 a.push({v,alt,mask:((1<<p)-1)<<s,cost:q.w*Math.max(0,s+p-q.d)+(alt?1:0)});}}
 a.sort((p,q)=>p.cost-q.cost);return a;
 }).sort((a,b)=>a.length-b.length);
 const occupied=Array(I.n).fill(0);
 function times(j,sMask,cost){
 checks++;if(cost>=other)return;
 if(j===jobs.length){other=cost;return;}
 for(const x of domains[j])if(!(occupied[x.v]&x.mask)&&(!x.alt||!(sMask&x.mask))){
 occupied[x.v]|=x.mask;times(j+1,x.alt?sMask|x.mask:sMask,cost+x.cost);occupied[x.v]^=x.mask;}
 times(j+1,sMask,cost+20);}
 times(0,0,0);
 }
 }
 if(repeatCheck&&Math.abs(best-other)>1e-9)throw Error('oracle mismatch '+I.net);
 const fixed=I.dur.reduce((a,b)=>a+b,0)*base.crewCost;
 return {best:best+fixed,check:repeatCheck?other+fixed:null,visits,checks};
}
function validations(M){
 const exact=[],prefix=[];let avoid=0;
 for(const f of families)for(const n of [16,32])for(const cell of ['off1','on1','mix2','on2']){
 const net=networks.find(x=>x.family===f&&x.n===n&&x.rep===(cell.endsWith('1')?16:17)),
 I=instance(net,91,cell,true),cert=exactRecovery(I,true);const obj={};
 for(const p of policies){const run=simulate(I,p,M,true);verify(I,run);obj[p]=run.cost;
 if(run.cost+1e-9<cert.best)throw Error('online policy below oracle');}
 exact.push({net:net.id,n,cell,tape:91,...cert,...obj});
 }
 for(const f of families)for(const n of [16,32])for(const cell of ['mix1','on2']){
 const net=networks.find(x=>x.family===f&&x.n===n&&x.rep===11),I=instance(net,115,cell);
 for(const cut of [0,3,7]){
 // Alter unseen arrivals only and extend times only for repairs still incomplete at the cut.
 const J={...I,jobs:I.jobs.map(j=>j.a<=cut?j:job(j.id,Math.max(cut+1,I.window-(j.a-cut-1)),(j.h+7)%24,j.w!==2))};
 for(const p of policies){
 const a=simulate(I,p,M,true);const ends=new Set(a.log.filter(e=>e[1]==='end'&&e[0]<=cut).map(e=>e[2]));
 J.dur=I.dur.map((v,k)=>ends.has(k)?v:v+4);
 const b=simulate(J,p,M,true);const la=a.log.filter(e=>e[0]<=cut),lb=b.log.filter(e=>e[0]<=cut);
 if(JSON.stringify(la)!==JSON.stringify(lb))throw Error('future information used');
 avoid++;}}}
 return {exact,prefix:avoid};
}

function switchingEvidence(){
 const rows=[],critical=[];let checked=0;
 for(const net of networks){
 const initial=net.opts.map(o=>o[0]),multi=net.opts.map(o=>o.reduce((m,v)=>m|(1<<v),0));
 function losses(mask){
 let a=0,b=0;for(let i=0;i<24;i++){a+=+(Boolean(mask&(1<<initial[i])));b+=+(!(multi[i]&~mask));}return [a,b];}
 const singles=net.desc.map(losses);
 let k=0,switches=0,stable=0,boundary=0,tieBoth=0;const roots=[];
 for(let i=0;i<net.n;i++)for(let j=i+1;j<net.n;j++){
 const l=losses(net.desc[i]|net.desc[j]),p=singles[i],q=singles[j];
 for(const [da,db] of [[5,8],[8,5]]){
 const diff=[0,1].map(z=>(da-db)*l[z]+db*q[z]-da*p[z]);
 for(const z of [0,1]){
 const closed=da*(l[z]-p[z])-db*(l[z]-q[z]);
 if(diff[z]!==closed)throw Error('exchange formula');checked++;}
 k++;if(diff[0]*diff[1]<0){switches++;const s=diff[0]/(diff[0]-diff[1]);
 if(s<=0||s>=1||Math.abs((1-s)*diff[0]+s*diff[1])>1e-10)throw Error('threshold');roots.push(s);critical.push(s);}
 else if(diff[0]===0&&diff[1]===0)tieBoth++;
 else if(diff[0]===0||diff[1]===0)boundary++;
 else stable++;
 }}
 rows.push({network:net.id,family:net.family,n:net.n,assignments:k,strictSwitch:switches,sameStrict:stable,oneTie:boundary,twoTies:tieBoth,share:switches/k});
 }
 return {rows,critical,checked};
}

function latinBank(I,t,seen,M){
 const residual=I.J-seen,dim=I.K+4*residual,cols=[];
 for(let d=0;d<dim;d++){const rand=rng(hash(I.forecast,t,38711,d)),p=Array.from({length:M},(_,i)=>i);
 for(let i=M-1;i>0;i--){const j=Math.floor(rand()*(i+1));[p[i],p[j]]=[p[j],p[i]];}
 cols.push(p.map(x=>(x+0.5)/M));}
 const ans=[];for(let m=0;m<M;m++){
 const jobs=[];for(let j=0;t<I.window&&j<residual;j++){
 const k=I.K+4*j,arr=t+1+Math.floor(cols[k][m]*(I.window-t));
 jobs.push(job(100+j,arr,type(cols[k+1][m],cols[k+2][m]),cols[k+3][m]<0.5));}
 ans.push({u:cols.slice(0,I.K).map(c=>c[m]),mean:false,jobs});}
 return ans;
}
function extraStudy(M){
 const extra=[],check=[];const variants=[[20,1],[10,1],[40,1],[20,3]];
 for(const [cancel,sw] of variants){base.cancelCost=cancel;base.switchCost=sw;
 for(const net of networks.filter(n=>n.rep>=8))for(const cell of ['mix1','on2'])for(const tape of [200,201,202]){
 const I=instance(net,tape,cell);
 for(const p of ['CE_joint','LHS_joint','SAA_joint']){
 const s=simulate(I,p,M,true);verify(I,s);
 extra.push([net.id,cell,tape,cancel,sw,p,s.cost,s.on,s.served,s.J,s.alt,s.tardy,s.crewCost]);}
 }}
 base.cancelCost=20;base.switchCost=1;return extra;
}
function summarizeExtra(extra){
 const totals=[];
 for(const [c,w] of [[20,1],[10,1],[40,1],[20,3]]){
 const selected=extra.filter(r=>r[3]===c&&r[4]===w),pairs=new Map();
 for(const x of selected){const key=x.slice(0,3).join('|');if(!pairs.has(key))pairs.set(key,{});pairs.get(key)[x[5]]=x;}
 const rows=[...pairs.values()];
 for(const p of ['CE_joint','LHS_joint']){
 const vals=rows.map(r=>r[p][6]-r.SAA_joint[6]), per=new Map();
 rows.forEach((r,k)=>{const id=r[p][0];if(!per.has(id))per.set(id,[]);per.get(id).push(vals[k]);});
 const groups=[];for(const f of families)for(const n of [16,32]){
 const g=[...per].filter(([k])=>k.startsWith(f+'_N'+n+'_')).map(([,a])=>avg(a));groups.push(g);}
 const seed=rng(932911),boot=[];for(let k=0;k<4000;k++){let sum=0,count=0;
 for(const g of groups){count+=g.length;for(let j=0;j<g.length;j++)sum+=pick(g,seed());}boot.push(sum/count);}
 totals.push({cancel:c,switchCost:w,baseline:p,n:rows.length,saa:avg(rows.map(r=>r.SAA_joint[6])),other:avg(rows.map(r=>r[p][6])),delta:avg(vals),lo:quant(boot,.025),hi:quant(boot,.975),
    saaOn:avg(rows.map(r=>r.SAA_joint[7]/r.SAA_joint[9])),saaCompletion:avg(rows.map(r=>r.SAA_joint[8]/r.SAA_joint[9])),
    baselineOn:avg(rows.map(r=>r[p][7]/r[p][9])),baselineCompletion:avg(rows.map(r=>r[p][8]/r[p][9]))});}
 }
 return totals;
}


const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const out=process.argv[2]||('paper3_round2_'+new Date().toISOString().replace(/[:.]/g,'-'));
fs.mkdirSync(out,{recursive:false});
const save=(n,bytes)=>fs.writeFileSync(path.join(out,n),bytes);
const json=(n,x)=>save(n,JSON.stringify(x,null,2)+'\n');
function csv(name,headers,rows){
 const lines=[headers,...rows].map(a=>a.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n';
 if(name.endsWith('.gz'))save(name,zlib.gzipSync(Buffer.from('\uFEFF'+lines)));else save(name,'\uFEFF'+lines);
}
function objectCSV(name,rows){const keys=Object.keys(rows[0]);csv(name,keys,rows.map(r=>keys.map(k=>r[k])));}
const dev=development(),M=selectedM(dev),raw=[];
console.log('Development complete, path count = '+M);
for(const f of families){for(const t of [0,1,2])raw.push(...testChunk(f,M,t).rows);console.log('Completed '+f);}
const certified=validations(M),exchange=switchingEvidence(),stats=analyze(raw,certified,exchange,dev);
const extra=extraStudy(M),extraStats=summarizeExtra(extra);
if(raw.length!==33264||extra.length!==10368||certified.prefix!==504||exchange.checked!==295680)throw Error('unexpected study dimensions');
json('protocol.json',protocol);json('results.json',{...stats,equal_budget_and_cost_sensitivity:extraStats});
json('networks.json',networks.map(z=>({id:z.id,seed:z.seed,edges:z.edges,providers:z.opts,archivedInventory:z.e!=null})));
json('profile_grids.json',{development:grid[0],test:grid[1],units:'Source ticks. Period 40. Demand 100.'});
json('example01.json',base);
csv('test_runs.csv.gz',['network','cell','tape','policy',...fields],raw);
csv('fresh_tape_runs.csv.gz',['network','cell','tape','cancel_cost','switch_cost','policy','cost','on','served','J','alt','weighted_tardy','crew_cost'],extra);
objectCSV('development.csv',dev);objectCSV('exact_small_cases.csv',certified.exact);
objectCSV('exchange_by_network.csv',exchange.rows);csv('switch_thresholds.csv',['s'],exchange.critical.map(v=>[v]));
objectCSV('main_comparison.csv',stats.contrast);objectCSV('scenario_policy_means.csv',stats.policyMetrics);
objectCSV('scenario_effects.csv',stats.perCell);objectCSV('families.csv',stats.byFamily);
objectCSV('resource_value.csv',stats.resources);objectCSV('fresh_tape_comparison.csv',extraStats);
json('verification.json',{audited_runs:raw.length+extra.length,exact_cases:certified.exact.length,
 independent_exact_disagreements:certified.exact.filter(r=>r.best!==r.check).length,
 unchanged_prefix_checks:certified.prefix,network_controls:160,family_size_mean_checks:12,
 static_formula_checks:exchange.checked,source:'same nominal protocol, disjoint development and evaluation tapes'});
const manifest=Object.fromEntries(fs.readdirSync(out).sort().map(n=>[n,crypto.createHash('sha256').update(fs.readFileSync(path.join(out,n))).digest('hex')]));
json('sha256.json',manifest);
console.log('Wrote '+out);

