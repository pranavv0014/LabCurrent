"""Offline CPU proxy. Select a candidate on four traces and evaluate on four unseen traces."""
import csv,json,sys,math
from pathlib import Path
import app
def replay(path,windows):
    with path.open(encoding='utf-8-sig') as f:
        data=list(csv.DictReader(f))
    rows=[[0,0,float(row['value']),50] for row in data]
    assert len(data)>=3000 and all(0<=v[2]<=100 for v in rows)
    output=[]
    for offset in range(60,len(rows),30):
        history=rows[max(0,offset-600):offset]
        model=app.train(history)
        for i,raw in enumerate(model.score_samples(rows[offset:offset+30]),offset):
            limits=app.boundaries(rows[max(0,i-600):i])
            score=round(app.adjusted(-float(raw),rows[i],limits),4)
            ts=data[i]['timestamp']
            label=any(a[:19]<=ts<=b[:19] for a,b in windows)
            output.append((score,label))
    return output
def metrics(rows,t):
    tp=sum(s>=t and a for s,a in rows)
    fp=sum(s>=t and not a for s,a in rows)
    fn=sum(s<t and a for s,a in rows)
    return dict(threshold=t,n=len(rows),tp=tp,fp=fp,fn=fn,tn=len(rows)-tp-fp-fn,precision=tp/max(1,tp+fp),recall=tp/max(1,tp+fn),f1=2*tp/max(1,2*tp+fp+fn))
if __name__=='__main__':
    root=Path(sys.argv[1])
    labels=json.loads((root/'windows.json').read_text())
    files=sorted(root.glob('ec2_cpu_utilization_*.csv'))
    assert len(files)==8
    results=[]
    for path in files:
        points=replay(path,labels['realAWSCloudwatch/'+path.name])
        results.append(points)
        if len(sys.argv)>2:
            with open(sys.argv[2],'a') as out:
                print(json.dumps(points),file=out)
        print(path.name,len(results[-1]),flush=True)
    def sustained(group):
        return [(int(app.persistent20([x for x,_ in rows[max(0,i-4):i+1]])),label)
                for rows in group for i,(_,label) in enumerate(rows)]
    print('Repeated signal',metrics(sustained(results[4:]),.65))
    priority=[(int(sum(x>=.70 for x,_ in rows[max(0,i-4):i+1])>=2),label)
              for rows in results[4:] for i,(_,label) in enumerate(rows)]
    print('Exploratory priority indicator (binary)',metrics(priority,1))
    train=sum(results[:4],[]);test=sum(results[4:],[])
    candidate=max((metrics(train,t/100) for t in range(50,81)),key=lambda d:d['f1'])
    print(json.dumps(dict(tuning=candidate,baseline=metrics(test,.65),heldout=metrics(test,candidate['threshold'])),indent=2))

