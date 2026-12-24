"""Compare V14 and V15 on identical host readings and three-sample shifts."""
from pathlib import Path
import sqlite3,sys,json
import app
def compare(rows):
    if len(rows)<1200:raise ValueError("Requires 1200 prior samples")
    tests=[(0,0),(0,96),(1,64),(1,128),(2,35)]
    counts=[[0,0] for _ in tests]
    for offset in range(600,1200,30):
        model=app.train(rows[offset-600:offset])
        batch=rows[offset:offset+30]
        for j,(k,delta) in enumerate(tests):
            def modify(row):
                r=list(row);r[k]+=delta;r[2]=min(100,r[2]);return r
            changed=list(map(modify,batch))
            for i,raw in enumerate(model.score_samples(changed)):
                history=rows[offset+i-600:offset+i]
                history=history[:-2]+list(map(modify,history[-2:]))
                for n,fn in enumerate((app.v14_limits,app.boundaries)):
                    counts[j][n]+=int(round(app.adjusted(-float(raw),changed[i],fn(history)),4)>=.65)
    return dict(pairs=600,scenarios=tests,flagged=counts)
if __name__=='__main__':
    with sqlite3.connect(Path(sys.argv[1]).resolve().as_uri()+'?mode=ro',uri=True) as db:
        print(json.dumps(compare(db.execute("select rx,tx,cpu,ram from samples order by rowid desc limit 1200").fetchall()[::-1])))
