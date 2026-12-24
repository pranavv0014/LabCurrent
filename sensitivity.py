"""Read-only sensitivity check across modest and large perturbations."""
import app,sqlite3,sys,json
from pathlib import Path
def sensitivity(rows):
    if len(rows)!=1200:raise ValueError('Requires 1200 samples')
    tests=[(0,32),(0,128),(0,512),(1,32),(1,128),(1,512),(2,10),(2,30)]
    totals=[0]*len(tests)
    eligible=0
    for offset in range(600,1200,30):
        history=rows[offset-600:offset]
        batch=rows[offset:offset+30]
        model=app.train(history)
        vectors=[]
        for row in batch:
            vectors.append(row)
            for col,delta in tests:
                copy=list(row)
                copy[col]+=delta
                copy[2]=min(100,copy[2])
                vectors.append(copy)
        raw=model.score_samples(vectors)
        for i in range(30):
            b=app.boundaries((history+batch[:i])[-600:])
            first=i*(1+len(tests))
            scores=[round(app.adjusted(-float(raw[j]),vectors[j],b),4) for j in range(first,first+len(tests)+1)]
            if scores[0]>=.65:continue
            eligible+=1
            for j,v in enumerate(scores[1:]):totals[j]+=int(v>=.65)
    return dict(originally_below=eligible,changes=tests,new_flags=totals)
if __name__=='__main__':
    with sqlite3.connect(Path(sys.argv[1]).resolve().as_uri()+'?mode=ro',uri=True) as db:
        print(json.dumps(sensitivity(db.execute('select rx,tx,cpu,ram from samples order by rowid desc limit 1200').fetchall()[::-1])))
