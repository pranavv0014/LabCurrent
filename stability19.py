"""Bounded, local Windows study. No addresses, credentials or command lines saved."""
import json,sqlite3,time,sys,os,statistics,math
from pathlib import Path
import psutil
WINDOW=72*3600
INTERVAL=30

def summarize(rows,start,now):
    def stats(key):
        a=sorted(r[key] for r in rows if r.get(key)!=None)
        return [round(statistics.mean(a),2),a[math.ceil(len(a)*.95)-1],a[-1]] if a else [None]*3
    paired=list(zip(rows,rows[1:]))
    gaps=[b['t']-a['t'] for a,b in paired if b['t']-a['t']>45]
    battery=[(a,b) for a,b in paired if b['t']-a['t']<=45 and a.get('ac')==b.get('ac')==False and None not in (a.get('battery'),b.get('battery'))]
    elapsed=sum(b['t']-a['t'] for a,b in battery)
    drop=sum(a['battery']-b['battery'] for a,b in battery)
    end=start+WINDOW
    finish=min(now,end)
    if finish-rows[-1]['t']>45:gaps.append(finish-rows[-1]['t'])
    return dict(start=start,end=end,last=rows[-1],checks=len(rows),complete=now>=end,
        expected=1+int((finish-start)//INTERVAL),missing_seconds=sum(gaps)-len(gaps)*INTERVAL,
        gaps=len(gaps),stale=sum(not r.get('fresh') for r in rows),
        cpu=stats('cpu'),ram=stats('ram'),host=stats('host'),memory=stats('memory'),
        discharge_seconds=elapsed,drop=drop,scored=sum(r.get('scored',0) for r in rows),
        intervals_missing=sum(r.get('db_error',False) for r in rows),
        longest_sample_gap=max(r.get('sample_gap',0) for r in rows),
        sample_delays=sum(r.get('delays',0) for r in rows),
        flags=sum(r.get('flags',0) for r in rows),
        trend=[[r['t'],r.get('cpu'),r.get('ram'),r.get('battery')] for r in rows[-90:]])

def read(root):
    try:return json.loads((root/'study19'/'summary.json').read_text())
    except (OSError,ValueError):return None

def write(path,body):
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(body,indent=1))
    for attempt in range(5):
        try:tmp.replace(path);return
        except PermissionError:
            if attempt==4:raise
            time.sleep(.15)

def collect_interval(db,since,until):
    # Right-closed windows. Count only after allowing the writer to commit.
    prev=db.execute('select t from samples where t<=? order by t desc limit 1',(since,)).fetchone()
    last=prev[0] if prev else None
    scored=flags=gap=delays=0
    for t,score in db.execute('select t,score from samples where t>? and t<=? order by t',(since,until)):
        if last is not None:
            gap=max(gap,t-last)
            delays+=t-last>5
        last=t
        if score is not None:
            scored+=1
            flags+=score>=.65
    return dict(fresh=last is not None and 0<=until-last<=10,scored=scored,flags=flags,sample_gap=gap,delays=delays)

def reconcile(db,rows):
    # Preserve observed health and compensate only where source samples remain.
    earliest=db.execute('select min(t) from samples').fetchone()[0]
    since=rows[0]['t']-1
    for r in rows:
        if earliest is not None and earliest<=since+1:
            values=collect_interval(db,since,r['t'])
            values.pop('fresh')
            r.update(values)
            r.pop('db_error',None)
        since=r['t']

def resume_log(log):
    if not log.exists():return []
    raw=log.read_bytes()
    rows=[]
    broken=False
    for line in raw.splitlines():
        try:
            row=json.loads(line)
            if not isinstance(row,dict) or type(row.get('t')) is not int or (rows and row['t']<=rows[-1]['t']):
                raise ValueError()
            rows.append(row)
        except (ValueError,UnicodeError):broken=True
    if broken:
        backup=log.with_name('recovery-'+str(time.time_ns())+'.bak')
        backup.write_bytes(raw)
        if not rows:raise ValueError('No readable study records. Restore from backup.')
        tmp=log.with_suffix('.recover')
        tmp.write_text(''.join(json.dumps(r)+'\n' for r in rows))
        tmp.replace(log)
    elif raw and not raw.endswith(b'\n'):
        with log.open('ab') as out:out.write(b'\n')
    return rows

def milestone(folder,rows,start,cutoff):
    subset=[r for r in rows if r['t']<=cutoff]
    report=summarize(subset,start,cutoff)
    last=subset[-1]['t']
    report.update(cutoff=cutoff,unobserved_tail_seconds=cutoff-last,
                  missed_checks=max(0,report['expected']-len(subset)),scores_through=last)
    if last<cutoff:
        try:
            uri=(folder.parent/'local.sqlite').resolve().as_uri()+'?mode=ro'
            db=sqlite3.connect(uri,uri=True,timeout=3)
            try:
                earliest=db.execute('select min(t) from samples').fetchone()[0]
                if earliest is not None and earliest<=last:
                    tail=collect_interval(db,last,cutoff)
                    report['scored']+=tail['scored']
                    report['flags']+=tail['flags']
                    report['sample_delays']+=tail['delays']
                    report['longest_sample_gap']=max(report['longest_sample_gap'],tail['sample_gap'])
                    report['scores_through']=cutoff
            finally:db.close()
        except sqlite3.Error:report['intervals_missing']+=1
    return report

def main(root):
    import msvcrt
    folder=root/'study19'
    folder.mkdir(exist_ok=True)
    with (folder/'active.lock').open('a+b') as lock:
        try:msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
        except OSError:return
        log=folder/'readings.jsonl'
        rows=resume_log(log)
        start=rows[0]['t'] if rows else int(time.time())
        end=start+WINDOW
        uri=(root/'local.sqlite').as_uri()+'?mode=ro'
        if rows and 'sample_gap' not in rows[0]:
            db=sqlite3.connect(uri,uri=True,timeout=5)
            try:reconcile(db,rows)
            finally:db.close()
            tmp=folder/'reconciled.tmp'
            tmp.write_text(''.join(json.dumps(r)+'\n' for r in rows))
            tmp.replace(log)
            publish(folder,rows,start,min(rows[-1]['t'],end))
        if rows and time.time()>end+3:
            publish(folder,rows,start,end);return
        proc=None
        started=time.time()
        psutil.cpu_percent()
        while True:
            now=int(time.time())
            if rows and (rows[-1]["t"]>=end or now>end+3):
                publish(folder,rows,start,now)
                return
            if rows and now<min(end,rows[-1]['t']+INTERVAL):
                time.sleep(max(0,min(rows[-1]['t']+INTERVAL,end)-now));continue
            if now>end:
                time.sleep(max(0,end+3-time.time()))
                publish(folder,rows,start,end)
                return
            r=dict(t=now,memory=psutil.virtual_memory().percent,host=psutil.cpu_percent() if rows and rows[-1]['t']>=started else None)
            try:
                power=psutil.sensors_battery()
                if power:r.update(battery=power.percent,ac=power.power_plugged)
            except (OSError,psutil.Error):pass
            try:
                if not proc or not proc.is_running():
                    proc=None
                    for p in psutil.process_iter(['name']):
                        if p.info['name']!='python.exe':continue
                        try:
                            if Path(p.cwd())==root and p.cmdline()[1:2]==['app.py'] and p.memory_info().rss>20*1048576:
                                proc=p;proc.cpu_percent();break
                        except (OSError,psutil.Error):continue
                else:r['cpu']=round(proc.cpu_percent()/(psutil.cpu_count() or 1),2)
                if proc:r['ram']=round(proc.memory_info().rss/1048576,1)
            except (OSError,psutil.Error):proc=None
            time.sleep(max(0,now+3-time.time()))
            try:
                since=rows[-1]['t'] if rows else start-1
                db=sqlite3.connect(uri,uri=True,timeout=3)
                try:r.update(collect_interval(db,since,now))
                finally:db.close()
            except sqlite3.Error:r.update(fresh=False,db_error=True)
            with log.open('a') as f:
                f.write(json.dumps(r)+'\n')
                f.flush()
                os.fsync(f.fileno())
            rows.append(r)
            publish(folder,rows,start,now)

def publish(folder,rows,start,now):
    report=milestone(folder,rows,start,start+WINDOW) if now>=start+WINDOW else summarize(rows,start,now)
    write(folder/'summary.json',report)
    for hours in (24,48,72):
        path=folder/('hour-%d.json'%hours)
        cutoff=start+hours*3600
        if now>=cutoff and not path.exists():
            write(path,report if hours==72 else milestone(folder,rows,start,cutoff))

if __name__=='__main__':main(Path(sys.argv[1]).resolve())

