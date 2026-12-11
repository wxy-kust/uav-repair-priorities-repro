'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');

// The baseline stays byte-for-byte archived. The four small hooks expose plans and
// conditional exact solves without changing the default scheduling calculations.
const archived = fs.readFileSync(path.join(__dirname, 'paper3_recovery_v2.cjs'));
const hash = crypto.createHash('sha256').update(archived).digest('hex');
if (hash !== 'e468dad81c6febc0381ff73c0dfc9dbbc326233152bd9c0fd6e78a2e157df6a3') throw Error('Baseline fingerprint changed.');
const full = archived.toString('utf8');
const entry = full.indexOf("const fs=require('node:fs')");
if (entry < 0) throw Error('Missing archived command entry.');
let src = full.slice(0, entry);
function replaceOnce(oldText, newText) {
  if (src.split(oldText).length !== 2) throw Error('Unexpected baseline for ' + oldText);
  src = src.replace(oldText, newText);
}
replaceOnce('function nextPlan(I,t,S,name,M){','function nextPlan(I,t,S,name,M,fixedOrder=null){');
replaceOnce("for(const order of candidates(I,pending,name==='SAA_dispatch')){",
            "for(const order of (fixedOrder ? [fixedOrder] : candidates(I,pending,name==='SAA_dispatch'))){");
replaceOnce('const plan=nextPlan(I,t,S,policy,M);',
            "const plan=typeof policy==='function' ? policy(I,t,S,M) : nextPlan(I,t,S,policy,M);");
replaceOnce('function exactRecovery(I,repeatCheck){','function exactRecovery(I,repeatCheck,first=null){');
replaceOnce('const sequences=perm(I.dur.map((_,i)=>i)),jobs=I.jobs;',
            'const sequences=perm(I.dur.map((_,i)=>i)).filter(order=>first===null||order[0]===first),jobs=I.jobs;');
const documented = ['networks','families','grid','instance','nextPlan','simulate','verify','exactRecovery'];
module.exports = vm.compileFunction(src + '\nreturn {' + documented.join(',') + '};', [],
                                  {filename:'verified_round2_engine.cjs'})();
