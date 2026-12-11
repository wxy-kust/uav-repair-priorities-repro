"""Regenerate the three manuscript figures from saved simulation output."""
from pathlib import Path
import argparse
import json
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
import numpy as np
import pandas as pd

parser = argparse.ArgumentParser()
parser.add_argument('policy_results', type=Path)
parser.add_argument('validity_analysis', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()
args.output.mkdir(exist_ok=True, parents=True)
blue, rust, ink, muted = '#175673', '#995226', '#1e2931', '#52626b'
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':9,'text.color':ink,'axes.labelcolor':ink,
                     'xtick.color':muted,'ytick.color':muted,'axes.spines.top':False,'axes.spines.right':False,
                     'axes.edgecolor':'#98a2a7','axes.axisbelow':True,'pdf.fonttype':42,'axes.linewidth':0.7})
def save(fig, name):
    for ext in ['pdf', 'png']:
        fig.savefig(args.output/(name+'.'+ext), dpi=330, facecolor='white', bbox_inches='tight', pad_inches=0.045)
    plt.close(fig)

sweep = pd.read_csv(args.validity_analysis/'validity_sweep.csv')
fig, axes = plt.subplots(1, 2, figsize=(7.35,2.65), gridspec_kw={'width_ratios':[0.94,1.19]})
plt.subplots_adjust(left=.10, right=.99, bottom=.21, top=.83, wspace=.39)
base = sweep[sweep.crews==1]
ax=axes[0]
ax.step(base.life,base.qualified_profiles,where='post',lw=1.7,color=ink)
ax.scatter(base.life,base.qualified_profiles,s=15,facecolor='white',edgecolor=ink,zorder=3)
ax.set(ylabel='Eligible profiles (of 48)',yticks=[0,4,8,12,16,20,24],ylim=(-1.5,26))
ax.set_title('(a)  Backup eligibility',loc='left',fontweight='bold',fontsize=10.2)
ax=axes[1]
ax.axhline(0,color='#9fa7a9',lw=.7)
for crews,color,marker,label in [(1,blue,'o','One crew'),(2,rust,'s','Two crews')]:
    row = sweep[sweep.crews==crews]
    ax.step(row.life,row.saved_vs180,where='post',color=color,lw=1.65)
    ax.errorbar(row.life,row.saved_vs180,yerr=[row.saved_vs180-row.lo,row.hi-row.saved_vs180],fmt=marker,
                ms=3.8,color=color,mfc='white',mew=.9,capsize=2,lw=.8,label=label)
ax.set(ylabel='Loss saved vs. 180 (points)',ylim=(-4.2,13.1),yticks=[-3,0,3,6,9,12])
ax.set_title('(b)  Online recovery loss',loc='left',fontweight='bold',fontsize=10.2)
ax.legend(frameon=False,fontsize=7.5,loc='upper left',handlelength=1.4,ncol=1,labelspacing=.16)
for ax in axes:
    ax.set(xlim=(100,720),xticks=[120,200,380,450,640,700],xlabel='Maximum data age (source ticks)')
    ax.tick_params(axis='both',labelsize=7.8,length=3);ax.grid(axis='y',color='#e0e5e7',lw=.5)
save(fig,'Fig1_validity')

summ=json.loads((args.validity_analysis/'summary.json').read_text())
fig,axes=plt.subplots(1,3,figsize=(7.35,2.38),sharey=True)
plt.subplots_adjust(left=.11,right=.99,top=.78,bottom=.37,wspace=.25)
for ax,(key,title) in zip(axes,[('first_direct_new_standby','(a) Direct substitution'),('first_change_and_rescue','(b) Earlier repair'),('first_adverse','(c) Provider contention')]):
    job=summ['examples'][key]['job']
    ax.set_title(title,loc='left',fontsize=9.4,fontweight='bold',pad=10)
    ax.axvline(job['soft'],ls='--',color='#30664d',lw=1.25)
    ax.axvline(job['hard'],ls=':',color='#91423f',lw=1.65)
    for y,arm,color in [(1,'S',blue),(0,'L',rust)]:
        ax.scatter(job['arrival'],y,marker='|',color=ink,s=72,zorder=4)
        if job[arm+'_status']=='cancelled':
            ax.text(job['arrival']+.5,y+.12,'Cancelled',fontsize=8.3,color=muted,ha='left')
            continue
        start,end=map(int,[job[arm+'_start'],job[arm+'_finish']]);ax.plot([start,end],[y,y],lw=6,solid_capstyle='butt',color=color)
        ax.text((start+end)/2,y+.17,f'{start}–{end}',ha='center',fontsize=8,color=color)
    ax.set(xlim=(-.6,23.5),ylim=(-.42,1.48),xticks=[0,5,10,15,20],xlabel='Scheduling minutes')
    ax.tick_params(length=2.5,labelsize=8);ax.grid(axis='x',color='#e1e5e5',lw=.5);ax.spines['left'].set_visible(False)
axes[0].set_yticks([0,1],['380 ticks','180 ticks'])
legend=[Line2D([],[],ls='',marker='|',color=ink,label='Request arrival'),Line2D([],[],ls='--',color='#30664d',label='Promised completion'),Line2D([],[],ls=':',lw=1.6,color='#91423f',label='Hard deadline')]
fig.legend(handles=legend,ncol=3,loc='lower center',frameon=False,fontsize=8,handlelength=1.9,columnspacing=1.9,bbox_to_anchor=(.53,.005))
save(fig,'Fig2_requests')

p=json.loads((args.policy_results/'results.json').read_text())
fig,ax=plt.subplots(figsize=(6.75,1.83));plt.subplots_adjust(left=.245,right=.965,bottom=.28,top=.94)
vals=p['resources'][:3]
for i,row in enumerate(vals):
    y=2-i;delta,lo,hi=(row[k] for k in ['delta','lo','hi'])
    ax.errorbar(delta,y,xerr=[[delta-lo],[hi-delta]],fmt='o',color=blue,mfc='white',capsize=3,lw=1.3,ms=5)
    ax.text(hi+.55,y,f'{delta:.2f}',va='center',fontsize=8.5)
ax.set(xlim=(0,38),ylim=(-.55,2.5),yticks=[2,1,0],yticklabels=['Disabled','Profile-qualified','All eligible'],xticks=[0,5,10,15,20,25,30,35],xlabel='Mean loss saved by adding a second crew (points)')
ax.grid(axis='x',color='#dbe1e4',lw=.6);ax.spines['left'].set_visible(False);ax.tick_params(axis='y',length=0)
save(fig,'Fig3_crews')
