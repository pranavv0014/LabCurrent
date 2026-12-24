"""Chronological paired replay. Reads aggregate metric rows only. No changes to the live DB."""
import argparse
import json
import sqlite3
from pathlib import Path
from statistics import median
import app

def evaluate(rows):
    if len(rows)<120:
        raise ValueError('Collect at least 120 metric samples before evaluating.')
    base=[]
    altered=[]
    old=[]
    types=['download','upload','cpu','combined']
    for offset in range(min(600,len(rows)//2),len(rows),30):
        history=rows[max(0,offset-600):offset]
        batch=rows[offset:offset+30]
        model=app.train(history)
        # Fix intervention size from training data only. Never retrain on injected data.
        ceiling=[max(512,2*max(r[i] for r in history)) for i in (0,1)]
        changed=[]
        for i,row in enumerate(batch):
            scenario=(len(base)+i)%4
            r=list(row)
            if scenario in (0,3):r[0]+=ceiling[0]
            if scenario in (1,3):r[1]+=ceiling[1]
            if scenario in (2,3):r[2]=100
            changed.append(r)
        predicted=[round(-float(x),4) for x in model.score_samples(batch+changed)]
        old.append(predicted)
        limits=[app.boundaries((history+batch[:i])[-600:]) for i in range(len(batch))]
        predicted=[round(app.adjusted(v,r,b),4) for v,r,b in zip(predicted,batch+changed,limits*2)]
        base.extend(predicted[:len(batch)])
        altered.extend(predicted[len(batch):])
    results={}
    for threshold in [.60,.65,.70]:
        tp=sum(v>=threshold for v in altered)
        fp=sum(v>=threshold for v in base)
        n=len(base)
        results[str(threshold)]=dict(tp=tp,fp=fp,tn=n-fp,fn=n-tp,
            precision=round(tp/(tp+fp),4) if tp+fp else None,recall=round(tp/n,4),
            f1=round(2*tp/(n+tp+fp),4),accuracy=round((tp+n-fp)/(2*n),4),
            by_scenario={key:[sum(x>=threshold for x in altered[i::4]),len(altered[i::4])] for i,key in enumerate(types)})
    prior=[v for batch in old for v in batch[:len(batch)//2]]
    prior_pos=[v for batch in old for v in batch[len(batch)//2:]]
    return dict(v7_tp=sum(x>=.65 for x in prior_pos),v7_fp=sum(x>=.65 for x in prior),samples=len(rows),pairs=len(base),thresholds=results)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db',type=Path,default=app.DB)
    args=parser.parse_args()
    with sqlite3.connect(args.db.resolve().as_uri()+'?mode=ro',uri=True) as db:
        records=db.execute('select rx,tx,cpu,ram from samples order by rowid desc limit 1200').fetchall()[::-1]
        scored,flagged=db.execute('select count(score),sum(score>=0.65) from samples').fetchone()
    print(json.dumps(dict(live_scored=scored,live_crossings=flagged,paired_proxy=evaluate(records)),indent=2))

