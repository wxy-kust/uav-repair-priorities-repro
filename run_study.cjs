'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const {spawn} = require('node:child_process');
const A = require('./source/engine.cjs');
const P = require('./protocol.json');
const source = require('./inputs/test_profiles.json');
const M = 12;
const SHORT = P.main_contrast.short, LONG = P.main_contrast.long;
const stamp = obj => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
const eq = (a,b) => JSON.stringify(a) === JSON.stringify(b);
function ensure(condition,message) { if(!condition) throw Error(message); }

const T = source.configs;
ensure(T.length===48 && source.mission.demand===100 && source.mission.data_packet_period===40,'source grid');
T.forEach((p,i)=>{
  const q=A.grid[1][i];
  ensure(eq([p.fault_time,p.switch_delay,p.latency,p.standby_capacity,p.freshness],
            [q.f,q.s,q.lag,q.cap,q.life]),'profile mismatch');
});
function gate(p,L,cap=p.standby_capacity) {
  return cap>=source.mission.demand &&
    Math.max(p.switch_delay+p.latency,source.mission.data_packet_period+p.latency)<=L;
}
function withLife(I,L,lowCapacity=false) {
  return {...I,gate:I.profileIds.map(i=>gate(T[i],L,lowCapacity ? 75 : T[i].standby_capacity))};
}
function batches(run) {
  const groups = new Map();
  for(const [t,event,k] of run.log) if(event==='start'){
    if(!groups.has(t)) groups.set(t,[]);
    groups.get(t).push(k);
  }
  return [...groups].map(([t,g])=>[t,g.sort((a,b)=>a-b)]);
}
function endpoint(I,mode='adapt',shadow=null){
  const plans={};
  function choose(x,t,state,m){
    let plan;
    if(mode==='adapt') plan=A.nextPlan(x,t,state,'SAA_joint',m);
    else{
      const ref=shadow[t];
      ensure(ref && eq(ref.order.slice().sort(),x.nom.map((_,k)=>k).filter(k=>state.start[k]<0).sort()),'shadow epoch or pending set');
      plan=mode==='freeze' ? [ref.order,ref.care] : A.nextPlan(x,t,state,'SAA_joint',m,ref.order);
    }
    plans[t]={order:plan[0].slice(),care:plan[1]};
    return plan;
  }
  const run=A.simulate(I,choose,M,true);
  A.verify(I,run);
  const groups=batches(run);
  return {run,plans,groups};
}
function jobEvent(run,j){
  const event=run.log.find(e=>e[1]==='serve' && e[2]===j.id);
  if(!event) return {status:'cancelled',start:null,finish:null,provider:null,standby:null};
  return {status:event[4]<=j.d?'on_time':'late',start:event[0],finish:event[4],provider:event[3],standby:event[5]};
}
function metrics(run) {
  return Object.fromEntries(['cost','on','served','J','cancel','alt','tardy','crewCost','rmax'].map(k=>[k,run[k]]));
}
function checkOriginal(sets) {
  const cols=['off1','on1','mix1','mix2'], totals=[0,0,0,0];
  let N=0,first=0,sequence=0;
  for(const n of sets) for(const t of [0,1,2]){
    const runs=cols.map(c=>{
      const I=A.instance(n,t,c);
      const a=A.simulate(I,'SAA_joint',M,true);A.verify(I,a);return a;
    });
    for(let k=0;k<4;k++)totals[k]+=runs[k].cost;
    const a=batches(runs[0]),b=batches(runs[1]);
    first+=+(!eq(a[0],b[0]));sequence+=+(!eq(a,b));N++;
  }
  return {N,totals,first,sequence};
}
function mainFamily(family){
  const nets=A.networks.filter(n=>n.family===family && n.rep>=8);
  const output={anchor:checkOriginal(nets),sweep:[],pairs:[],requests:[],plans:[],exact:[],checks:{plateau:0,lowcap:0,sham:0,endpoint_constraints:0,conditional_exact:0}};
  for(const n of nets)for(const tape of P.tapes)for(const crews of P.crews){
    const I=A.instance(n,tape,'mix'+crews);
    const {gate:originalGate, ...pairedInputs}=I;
    const inputHash=stamp(pairedInputs);
    const key={network:n.id,family:n.family,n:n.n,rep:n.rep,tape,crews};
    const levels=new Map(), traces=new Map();
    let prev=Array(24).fill(false);
    ensure(I.K===4 && I.J===12 && I.sw===2,'main workload or switch minutes');
    for(const life of P.levels){
      const x=withLife(I,life);
      ensure(prev.every((enabled,k)=>!enabled||x.gate[k]),'non-monotone eligibility');
      prev=x.gate;
      const v=endpoint(x);output.checks.endpoint_constraints++;
      levels.set(life,x.gate);traces.set(life,v);
      output.sweep.push({...key,life,eligible:x.gate.filter(Boolean).length,first_batch:v.groups[0][1].join('+'),
                         repair_batches:JSON.stringify(v.groups),...metrics(v.run)});
    }
    const S=traces.get(SHORT),L=traces.get(LONG),V=traces.get(200);
    ensure(eq(levels.get(200),levels.get(380)) && eq(V.run.log,L.run.log) && eq(V.plans,L.plans) && eq(metrics(V.run),metrics(L.run)),'200/380 plateau');
    output.checks.plateau++;
    const x=withLife(I,LONG);
    const F=endpoint(x,'freeze',S.plans), C=endpoint(x,'order',S.plans);
    output.checks.endpoint_constraints+=2;
    ensure(eq(F.groups,S.groups)&&eq(C.groups,S.groups)&&eq(F.plans,S.plans),'frozen resource timeline');
    const gained=[];
    levels.get(LONG).forEach((v,h)=>{if(v&&!levels.get(SHORT)[h])gained.push(h);});
    for(const h of gained){const p=T[I.profileIds[h]];ensure(p.standby_capacity===125&&p.switch_delay===100&&p.latency===100,'unexpected primary gate crossing');}
    if(!gained.length) ensure(eq(S.run.log,L.run.log) && eq(F.run.log,L.run.log) && eq(C.run.log,L.run.log),'no-change gate');
    const pair={...key,input_sha256:inputHash,eligible_short:levels.get(SHORT).filter(Boolean).length,eligible_long:levels.get(LONG).filter(Boolean).length,
      newly_eligible:gained.length,changed_first:+!eq(S.groups[0][1],L.groups[0][1]),changed_sequence:+!eq(S.groups,L.groups),
      short_first:S.groups[0][1].join('+'),long_first:L.groups[0][1].join('+')};
    for(const [id,f] of Object.entries({S,F,C,L}))for(const [metric,val] of Object.entries(metrics(f.run)))pair[id+'_'+metric]=val;
    output.pairs.push(pair);
    for(const j of I.jobs){
      const p=T[I.profileIds[j.h]],event={...key,job_id:j.id,type:j.h,arrival:j.a,work:j.p,soft:j.d,hard:j.b,weight:j.w,
        primary:I.opts[j.h][0],backup_nodes:I.opts[j.h].slice(1).join('+'),capacity:p.standby_capacity,source_handoff_ticks:p.switch_delay,source_latency_ticks:p.latency,
        gate_short:+levels.get(SHORT)[j.h],gate_long:+levels.get(LONG)[j.h]};
      for(const [id,f] of Object.entries({S,F,C,L}))for(const [k,v] of Object.entries(jobEvent(f.run,j)))event[id+'_'+k]=v;
      output.requests.push(event);
    }
    output.plans.push({...key,input_sha256:inputHash,profiles:I.profileIds,nominal:I.nom,durations:I.dur,
      traces:Object.fromEntries(Object.entries({S,F,C,L}).map(([id,f])=>[id,{decisions:f.plans,events:f.run.log}]))});
    if(tape===P.tapes[0]){
      const N1=endpoint(withLife(I,SHORT,true)),N2=endpoint(withLife(I,LONG,true));
      ensure(eq(N1.run.log,N2.run.log)&&eq(N1.plans,N2.plans),'low capacity placebo');
      const fakeF=endpoint(withLife(I,SHORT),'freeze',S.plans),fakeC=endpoint(withLife(I,SHORT),'order',S.plans);
      ensure(eq(fakeF.run.log,S.run.log)&&eq(fakeC.run.log,S.run.log),'same-life replay');
      output.checks.lowcap++;output.checks.sham++;output.checks.endpoint_constraints+=4;
    }
  }
  for(const n of nets.filter(n=>P.exact_small.replicates.includes(n.rep)))for(const tape of P.exact_small.tapes)for(const crews of P.crews){
    const I=A.instance(n,tape,'mix'+crews,true),r={network:n.id,family:n.family,n:n.n,rep:n.rep,tape,crews};
    const optsets=[];
    for(const [name,life] of [['short',SHORT],['long',LONG]]){
      const x=withLife(I,life),opt=A.exactRecovery(x,true),a=endpoint(x);
      ensure(opt.check===opt.best&&a.run.cost>=opt.best,'exact optimum discrepancy');
      r[name+'_opt']=opt.best;r[name+'_integer_check']=opt.check;r[name+'_online']=a.run.cost;
      output.checks.endpoint_constraints++;
      if(crews===1){
        const vals=I.dur.map((_,k)=>A.exactRecovery(x,true,k));
        ensure(vals.every(v=>v.check===v.best)&&Math.min(...vals.map(v=>v.best))===opt.best,'conditional exact mismatch');
        const arg=vals.map((v,k)=>v.best===opt.best?k:-1).filter(k=>k>=0);
        r[name+'_optimal_first']=arg.join('+');r[name+'_cost_by_first']=vals.map(v=>v.best).join('|');
        optsets.push(arg);output.checks.conditional_exact+=vals.length;
      }else{r[name+'_optimal_first']=null;r[name+'_cost_by_first']=null;}
    }
    ensure(r.long_opt<=r.short_opt,'optimal loss increased with nested feasible set');
    r.disjoint_optimal_first=crews===1 ? +(!optsets[0].some(k=>optsets[1].includes(k))) : null;
    r.changed_optimal_first_set=crews===1 ? +(!eq(optsets[0],optsets[1])) : null;
    output.exact.push(r);
  }
  return output;
}
function csv(rows){
  const keys=Object.keys(rows[0]),escape=v=>{const s=String(v??'');return /["\n\r,]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
  return '\ufeff'+[keys.join(','),...rows.map(r=>keys.map(k=>escape(r[k])).join(','))].join('\r\n')+'\r\n';
}
function child(f,out){
  return new Promise((resolve,reject)=>{
    const p=spawn(process.execPath,[__filename,'--family',f,out],{stdio:'inherit'});
    p.on('error',reject);p.on('exit',code=>code===0?resolve():reject(Error('Worker failed: '+f)));
  });
}
async function main(){
  if(process.argv[2]==='--family'){
    const f=process.argv[3],dir=process.argv[4];ensure(A.families.includes(f),'unknown family');
    const rows=mainFamily(f);fs.writeFileSync(path.join(dir,'.'+f+'.json.gz'),zlib.gzipSync(JSON.stringify(rows)));
    console.log(f+' finished');return;
  }
  const dir=path.resolve(process.argv[2]||('ttl_results_'+new Date().toISOString().replace(/[:.]/g,'-')));
  fs.mkdirSync(dir,{recursive:false});
  const workers=Math.max(1,Math.min(Number(process.env.PAPER3_WORKERS)||4,os.availableParallelism?.()||2,6)),todo=A.families.slice();
  await Promise.all(Array.from({length:workers},async()=>{while(todo.length)await child(todo.shift(),dir);}));
  const rows={sweep:[],pairs:[],requests:[],plans:[],exact:[]},checks={},anchor={N:0,first:0,sequence:0,totals:[0,0,0,0]};
  for(const f of A.families){
    const file=path.join(dir,'.'+f+'.json.gz'),g=JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
    for(const k of Object.keys(rows))rows[k].push(...g[k]);
    for(const [k,v] of Object.entries(g.checks))checks[k]=(checks[k]||0)+v;
    for(const k of ['N','first','sequence'])anchor[k]+=g.anchor[k];
    g.anchor.totals.forEach((v,i)=>anchor.totals[i]+=v);
    fs.unlinkSync(file);
  }
  const means=anchor.totals.map(v=>v/anchor.N),ref=[77.29513888888889,56.09375,72.72800925925925,43.241898148148145];
  ensure(means.every((v,i)=>Math.abs(v-ref[i])<1e-10)&&anchor.first===50&&anchor.sequence===115&&anchor.N===432,'original benchmarks');
  ensure(rows.pairs.length===1728&&rows.sweep.length===15552&&rows.requests.length===20736&&rows.exact.length===768,'study dimensions');
  for(const k of ['sweep','pairs','requests','exact'])fs.writeFileSync(path.join(dir,k+'.csv.gz'),zlib.gzipSync(csv(rows[k])));
  fs.writeFileSync(path.join(dir,'plans.jsonl.gz'),zlib.gzipSync(rows.plans.map(r=>JSON.stringify(r)).join('\n')+'\n'));
  const profileTable=P.levels.map(life=>({life,total_profiles:T.length,qualified:T.filter(p=>gate(p,life)).length}));
  fs.writeFileSync(path.join(dir,'profile_qualification.csv'),csv(profileTable));
  const check={anchor:{...anchor,means,cells:['off1','on1','mix1','mix2']},checks,
     sweep:rows.sweep.length,primary_pairs:rows.pairs.length,requests:rows.requests.length,exact_pairs:rows.exact.length,
     engine_sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'source/paper3_recovery_v2.cjs'))).digest('hex'),
     protocol_sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'protocol.json'))).digest('hex')};
  fs.writeFileSync(path.join(dir,'verification.json'),JSON.stringify(check,null,2)+'\n');
  console.log(JSON.stringify(check));
}
main().catch(err=>{console.error(err);process.exitCode=1;});
