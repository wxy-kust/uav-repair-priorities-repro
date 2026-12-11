"""Compute paired estimates, network-cluster intervals, requests and illustrative traces."""
from __future__ import annotations
import gzip
import json
import sys
from pathlib import Path
import numpy as np
import pandas as pd

HERE=Path(__file__).resolve().parent
FAMILIES=['SERIAL','HUB','DISTRIBUTED','MODULAR','RANDOM_DAG','PREFERENTIAL_DAG']
KEY=['network','tape','crews']
STATES=['on_time','late','cancelled']
B=5000
PROTOCOL=json.loads((HERE/'protocol.json').read_text())
LEVELS=PROTOCOL['levels']

def scalar(x):
    if isinstance(x,np.generic):return x.item()
    raise TypeError(type(x))

def records(df):
    return json.loads(df.to_json(orient='records',double_precision=15))

def analyze(root, out):
    out.mkdir(parents=True,exist_ok=True)
    p=pd.read_csv(root/'pairs.csv.gz')
    r=pd.read_csv(root/'requests.csv.gz')
    w=pd.read_csv(root/'sweep.csv.gz')
    e=pd.read_csv(root/'exact.csv.gz')
    profile=pd.read_csv(root/'profile_qualification.csv').set_index('life')
    assert len(p)==1728 and not p[KEY].duplicated().any() and (r.groupby(KEY).size()==12).all()
    assert (p.S_J==p.L_J).all() and (p.S_crewCost==p.L_crewCost).all()
    assert (p.changed_first<=p.changed_sequence).all()
    assert e.short_opt.equals(e.short_integer_check) and e.long_opt.equals(e.long_integer_check)
    assert (e.long_opt<=e.short_opt).all()
    netinfo=p[['network','family','n']].drop_duplicates().set_index('network').sort_index()
    ids=netinfo.index
    rng=np.random.default_rng(202611293)
    weights=np.zeros((B,len(ids)),dtype=np.uint8)
    for _,g in netinfo.groupby(['family','n']):
        idx=ids.get_indexer(g.index)
        assert len(idx)==12
        weights[:,idx]=rng.multinomial(len(idx),np.full(len(idx),1/len(idx)),size=B)
    weights=weights.astype(float)/len(ids)
    def stats(df, cols):
        means=df.groupby('network')[cols].mean().reindex(ids)
        assert not means.isna().any().any()
        boot=weights@means.to_numpy()
        lows,highs=np.quantile(boot,[.025,.975],axis=0)
        return {c:dict(mean=float(means[c].mean()),lo=float(lows[i]),hi=float(highs[i])) for i,c in enumerate(cols)}
    p['loss_saved']=p.S_cost-p.L_cost
    p['on_pp']=100*(p.L_on-p.S_on)/p.S_J
    p['completion_pp']=100*(p.L_served-p.S_served)/p.S_J
    p['physical']=p.S_cost-p.F_cost
    p['routing']=p.F_cost-p.C_cost
    p['repair_response']=p.C_cost-p.L_cost
    p['decision_response']=p.F_cost-p.L_cost
    p['more_loss']=(p.loss_saved<0).astype(float)
    p['equal_loss']=(p.loss_saved==0).astype(float)
    p['less_loss']=(p.loss_saved>0).astype(float)
    p['any_gate_change']=(p.newly_eligible>0).astype(float)
    for k in ['S','F','C','L']:
        p[k+'_on_pct']=100*p[k+'_on']/p[k+'_J']
        p[k+'_done_pct']=100*p[k+'_served']/p[k+'_J']
    assert np.allclose(p.loss_saved,p.physical+p.routing+p.repair_response)
    assert (p.groupby(['network','tape']).input_sha256.nunique()==2).all()
    assert (p.groupby(['network','tape']).eligible_short.nunique()==1).all()
    for _,q in p.groupby(KEY):
        assert q.S_crewCost.iloc[0]==q.L_crewCost.iloc[0]
    metrics=['loss_saved','on_pp','completion_pp','changed_first','changed_sequence','physical','routing','repair_response','decision_response','any_gate_change','more_loss','equal_loss','less_loss','S_cost','F_cost','C_cost','L_cost','S_on_pct','L_on_pct','S_done_pct','L_done_pct','S_alt','L_alt','newly_eligible','S_rmax','L_rmax']
    main_rows=[];primary={}
    for c,d in p.groupby('crews'):
        st=stats(d,metrics)
        primary[str(c)]={'pairs':len(d),'graphs':d.network.nunique(),'stage_requests':int(d.S_J.sum()),'first_count':int(d.changed_first.sum()),'seq_count':int(d.changed_sequence.sum()),
          'better_count':int((d.loss_saved>0).sum()),'equal_count':int((d.loss_saved==0).sum()),'worse_count':int((d.loss_saved<0).sum()),
          'exposed_pairs':int((d.newly_eligible>0).sum()),'saving_pct_of_mean':100*d.loss_saved.mean()/d.S_cost.mean(),'metrics':st}
        main_rows.extend({'crews':int(c),'metric':k,**v} for k,v in st.items())
    pd.DataFrame(main_rows).to_csv(out/'primary_and_decomposition.csv',index=False)
    inter=p[p.crews==1].merge(p[p.crews==2],on=['network','tape'],suffixes=('_1','_2'),validate='1:1')
    for k in ['loss_saved','on_pp','completion_pp']:
        inter[k+'_1minus2']=inter[k+'_1']-inter[k+'_2']
    inter_metrics=stats(inter,[k+'_1minus2' for k in ['loss_saved','on_pp','completion_pp']])
    dose=[]
    for (c,l),d0 in w.groupby(['crews','life']):
        d=d0.merge(p[KEY+['S_cost']],on=KEY,validate='1:1')
        d['loss_saved_vs180']=d.S_cost-d.cost;d['on_pct']=100*d.on/d.J;d['completion_pct']=100*d.served/d.J
        st=stats(d,['loss_saved_vs180'])['loss_saved_vs180']
        dose.append(dict(crews=int(c),life=int(l),qualified_profiles=int(profile.loc[l,'qualified']),total_profiles=48,
            mean_eligible_interfaces=float(d.eligible.mean()),mean_cost=float(d.cost.mean()),on_pct=float(d.on_pct.mean()),completion_pct=float(d.completion_pct.mean()),
            saved_vs180=st['mean'],lo=st['lo'],hi=st['hi']))
    dose=pd.DataFrame(dose);dose.to_csv(out/'validity_sweep.csv',index=False)
    transitions=[]
    for c,d in r.groupby('crews'):
        for s in STATES:
            for l in STATES:
                z=d[(d.S_status==s)&(d.L_status==l)]
                transitions.append(dict(crews=int(c),short_state=s,long_state=l,requests=len(z),percent_all_requests=100*len(z)/len(d)))
        for window,stat in [('soft','on'),('hard','served')]:
            for arm in ['S','L']:
                events=(d[arm+'_status']=='on_time') if window=='soft' else (d[arm+'_status']!='cancelled')
                assert events.sum()==p.loc[p.crews==c,arm+'_'+stat].sum()
    tr=pd.DataFrame(transitions);tr.to_csv(out/'request_transitions.csv',index=False)
    directional=[]
    for c,d in r.groupby('crews'):
        so=d.S_status=='on_time';lo=d.L_status=='on_time';sh=d.S_status!='cancelled';lh=d.L_status!='cancelled'
        for name,where in [('new_on_time',~so&lo),('lost_on_time',so&~lo),('newly_completed',~sh&lh),('newly_cancelled',sh&~lh)]:
            z=d.loc[where]
            directional.append(dict(crews=int(c),metric=name,count=len(z),all_jobs=len(d),own_gate_new=int((z.gate_long>z.gate_short).sum()),
                        no_own_gate_change=int((z.gate_long==z.gate_short).sum())))
    dr=pd.DataFrame(directional);dr.to_csv(out/'deadline_changes.csv',index=False)
    exact=[]
    for crews,z in e.groupby('crews'):
        gain=z.short_opt-z.long_opt
        exact.append(dict(crews=int(crews),pairs=len(z),mean_short=z.short_opt.mean(),mean_long=z.long_opt.mean(),mean_gain=gain.mean(),
              strictly_better=int((gain>0).sum()),equal=int((gain==0).sum()),worse=int((gain<0).sum()),
              disjoint_first=int(z.disjoint_optimal_first.sum()) if crews==1 else None,
              changed_set=int(z.changed_optimal_first_set.sum()) if crews==1 else None,
              online_change_mean=float((z.short_online-z.long_online).mean()),short_online_opt_hits=int((z.short_online==z.short_opt).sum()),
              long_online_opt_hits=int((z.long_online==z.long_opt).sum())))
    pd.DataFrame(exact).to_csv(out/'exact_summary.csv',index=False)
    subset=p[p.crews==1]
    examples={}
    tmp=r[r.crews==1].merge(subset[KEY+['changed_first','short_first','long_first','loss_saved']],on=KEY,validate='m:1')
    tmp['family_rank']=tmp.family.map({f:i for i,f in enumerate(FAMILIES)})
    tmp=tmp.sort_values(['family_rank','n','rep','tape','job_id'])
    lead=tmp[(tmp.changed_first==1)&(tmp.S_status=='cancelled')&(tmp.L_status=='on_time')]
    if lead.empty:lead=tmp[(tmp.changed_first==1)&(tmp.S_status!='on_time')&(tmp.L_status=='on_time')]
    adverse=tmp[(tmp.S_status=='on_time')&(tmp.L_status!='on_time')]
    with gzip.open(root/'plans.jsonl.gz','rt',encoding='utf8') as f: plans={(row['network'],row['tape'],row['crews']):row for row in map(json.loads,f)}
    threshold_case=tmp[(tmp.gate_short==0)&(tmp.gate_long==1)&(tmp.L_standby==1)&(tmp.S_status!='on_time')&(tmp.L_status=='on_time')]
    for key,df in [('first_change_and_rescue',lead),('first_adverse',adverse),('first_direct_new_standby',threshold_case)]:
        if df.empty:continue
        row=records(df.iloc[:1])[0];keyargs=(row['network'],row['tape'],row['crews'])
        incident=plans[keyargs]
        examples[key]={'job':row,'repair_times':incident['durations'],'actions':{
           mode:{'repairs':[e for e in value['events'] if e[1]=='start'],'services':[e for e in value['events'] if e[1]=='serve']} for mode,value in incident['traces'].items()}}
    order_hints=[]
    for _,s in e[(e.crews==1)&(e.disjoint_optimal_first==1)].head(2).iterrows():
        order_hints.append(records(s.to_frame().T)[0])
    summary={'primary':primary,'interaction':inter_metrics,'dose':records(dose),'transitions':records(tr),'deadline':records(dr),'exact':exact,
             'examples':examples,'optimal_first_examples':order_hints,'verification':json.loads((root/'verification.json').read_text()),
             'bootstrap':{'seed':202611293,'draws':B,'clusters':144,'strata':12}}
    (out/'summary.json').write_text(json.dumps(summary,default=scalar,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({c:{'first':s['first_count'],'seq':s['seq_count'],'cost':s['metrics']['loss_saved'],'ontime':s['metrics']['on_pp'],'completed':s['metrics']['completion_pp']} for c,s in primary.items()},ensure_ascii=False))
    return summary

if __name__=='__main__':
    root=Path(sys.argv[1]) if len(sys.argv)>1 else HERE/'results'/'main'
    out=Path(sys.argv[2]) if len(sys.argv)>2 else root/'analysis'
    analyze(root,out)
