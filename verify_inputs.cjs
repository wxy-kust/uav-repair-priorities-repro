'use strict';
const fs=require('node:fs'),path=require('node:path');
const core=require('./source/engine.cjs'),archived=require('./inputs/networks_archive.json');
const source=require('./inputs/test_profiles.json'),plan=require('./protocol.json');
const sortedEdges=e=>e.map(q=>q.join(':')).sort();
const ref=new Map(archived.map(n=>[n.id,n]));
let directly=0;
for(const n of core.networks){
 const old=ref.get(n.id);
 if(!old||old.seed!==n.seed||JSON.stringify(sortedEdges(n.edges))!==JSON.stringify(sortedEdges(old.edges))||
    JSON.stringify(n.opts)!==JSON.stringify(old.providers))throw Error('source topology or stage-provider set mismatch '+n.id);
 directly+=Number(old.source_inventory);
}
if(ref.size!==240||directly!==160)throw Error('source inventory');
function unionCoverage(p,L){
 // Initial primary record valid on the closed interval [0,L]; independent packet replay.
 const stop=2000;
 const intervals=[[0,L]];
 if(p.standby_capacity>=source.mission.demand){
  for(let gen=p.switch_delay;gen<=stop;gen+=source.mission.data_packet_period){
   const recv=gen+p.latency,expires=gen+L;
   if(recv<=expires)intervals.push([recv,expires]);
  }
 }
 intervals.sort((a,b)=>a[0]-b[0]);let covered=0;
 for(const [start,end] of intervals){if(start>covered)break;covered=Math.max(covered,end);if(covered>=stop)return true;}
 return false;
}
const boundaries=[...new Set(source.configs.map(p=>Math.max(p.switch_delay+p.latency,source.mission.data_packet_period+p.latency)))].sort((a,b)=>a-b);
const testLevels=[...new Set([...plan.levels,...boundaries.flatMap(v=>[v-1,v,v+1])])].sort((a,b)=>a-b);
let count=0;
for(const p of source.configs)for(const L of testLevels){
 const q=p.standby_capacity>=source.mission.demand&&p.switch_delay+p.latency<=L&&source.mission.data_packet_period+p.latency<=L;
 if(q!==unionCoverage(p,L))throw Error('packet replay disagrees with gate');count++;
}
const audit={matching_networks:ref.size,direct_inventory_networks:directly,regenerated_networks:ref.size-directly,
 stage_provider_triples:ref.size*24,test_profiles:48,test_levels:testLevels,qualification_boundaries:boundaries,
 independent_packet_replays:count,disagreements:0};
if(process.argv[2])fs.writeFileSync(path.resolve(process.argv[2]),JSON.stringify(audit,null,2)+'\n');
console.log(JSON.stringify(audit));
