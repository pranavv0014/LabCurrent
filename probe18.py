"""Time-labelled local workload probe. No host data is exported."""
import sqlite3,time,sys,subprocess,json
from pathlib import Path
def probe(path):
    with sqlite3.connect(Path(path).resolve().as_uri()+'?mode=ro',uri=True) as db:
        tally=[]
        for busy in [False,True]*3:
            start=time.time()
            if busy:
                subprocess.run([sys.executable,'-c','import time;end=time.monotonic()+10\nwhile time.monotonic()<end:sum(range(30000))'],check=True)
            else:time.sleep(10)
            end=time.time()
            rows=db.execute('select count(*),sum(score>=.65),avg(cpu) from samples where t>? and t<? and score is not null',(start+2,end)).fetchone()
            tally.append((busy,*rows))
        print(json.dumps(tally))
if __name__=='__main__':probe(sys.argv[1])
