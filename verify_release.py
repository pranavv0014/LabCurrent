"""Frozen V21.1 CPU review rules. Use a local NAB checkout at the revision in docs/VALIDATION20.md."""
import json,sys
from pathlib import Path
from validate20 import replay, metrics
from app import persistent20

FILES=['realAWSCloudwatch/rds_cpu_utilization_cc0c53.csv',
       'realAWSCloudwatch/rds_cpu_utilization_e47b3b.csv',
       'realKnownCause/cpu_utilization_asg_misconfiguration.csv']

def verify(root):
    labels=json.loads((root/'labels/combined_windows.json').read_text())
    results={key:[] for key in ['single','repeat','priority']}
    for name in FILES:
        rows=replay(root/'data'/name,labels[name])
        print(name,len(rows),flush=True)
        for i,(score,label) in enumerate(rows):
            recent=[x for x,_ in rows[max(0,i-4):i+1]]
            results['single'].append((score>=.65,label))
            results['repeat'].append((persistent20(recent),label))
            results['priority'].append((sum(x>=.70 for x in recent)>=2,label))
    for key,points in results.items():
        print(key,metrics(points,1))
if __name__=='__main__':
    verify(Path(sys.argv[1]))
