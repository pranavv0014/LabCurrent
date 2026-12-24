import secrets, subprocess, shutil, sys, stability19
from urllib.parse import urlsplit, parse_qs
from email.message import EmailMessage
import json, sqlite3, threading, time, os, re, socket
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import psutil
from sklearn.ensemble import IsolationForest

ROOT = Path(__file__).resolve().parent
DB = ROOT / 'local.sqlite'
PORT = 8765

from contextlib import contextmanager
@contextmanager
def connect():
    db=sqlite3.connect(DB, timeout=10,cached_statements=16)
    try:
        db.execute('pragma cache_size=-768')
        with db: yield db
    finally:
        db.close()

def init():
    with connect() as db:
        db.execute('create table if not exists samples(t integer, rx real, tx real, cpu real, ram real, disk real, score real)')
        db.execute('create table if not exists events(t integer, kind text, detail text)')

def classify(line):
    match = re.search(r'\b(drop|denied|deny|reject|block|allow|accept|pass)(?:ed|ped)?\b', line, re.I)
    if not match:
        return 'Other'
    return 'Allowed' if match[1].lower() in ('allow','accept','pass') else 'Blocked'

def log_receiver():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        try:
            sock.bind(('127.0.0.1',1514))
        except OSError:
            status['UDP']='Port unavailable'
            return
        status['UDP']='Listening'
        while True:
            line = sock.recv(2048).decode(errors='replace').strip()
            record(classify(line),line,'Test' if line=='DROP demo-only' else 'UDP')

def rates(old,new,dt):
    return [round(max(0,b-a)/dt/1024,2) for a,b in zip(old,new)]

def train(rows):
    return IsolationForest(n_estimators=60,random_state=42,contamination='auto').fit(rows)

def draft_alert(t,score):
    if os.getenv('LAB_DRAFTS')!='1':
        return
    mail=EmailMessage()
    mail['Subject']='LabCurrent review requested'
    mail.set_content(f'Local sample at {time.ctime(t)} scored {score:.3f}. Review in LabCurrent on this machine.')
    try:
        folder=STATE/'outbox'
        folder.mkdir(exist_ok=True)
        (folder/f'{t}.eml').write_bytes(mail.as_bytes())
    except OSError:
        status['Drafts']='Write failed'

monitor=psutil.Process()
usage=[]
def monitor_sample(t):
    with monitor.oneshot():
        point=[t,round(monitor.cpu_percent()/(psutil.cpu_count() or 1),2),
               round(monitor.memory_info().rss/1048576,1),monitor.num_threads(),
               round(sum(p.stat().st_size for p in DB.parent.glob(DB.name+'*') if p.is_file())/1048576,2)]
    usage.append(point)
    del usage[:-90]

def v14_limits(history):
    limits=[]
    for i,floor in enumerate((128,64,85)):
        col=sorted(x[i] for x in history)
        q=col[int(.95*len(col))]
        limits.append(max(floor,q+(max(8, (100-q)*.55) if i==2 else max(32,q*1.5))))
    return limits

def boundaries(history):
    limits=v14_limits(history)
    if len(history)<60:return limits
    for i,floor in enumerate((64,32,65)):
        a,b=history[-2][i],history[-1][i]
        if min(a,b)<floor:continue
        col=sorted(r[i] for r in history[:-2])
        median=col[len(col)//2]
        upper=col[3*len(col)//4]
        margin=max(18 if i==2 else floor*.5,4*(upper-median))
        threshold=max(floor,median+margin)
        if min(a,b)>=threshold:limits[i]=min(limits[i],threshold)
    return limits

def adjusted(raw,row,limits):
    return max(raw, max(min(.85,.65+.1*(x/b-1)) if x>=b else 0 for x,b in zip(row,limits)))

def persistent20(scores):
    return sum(s is not None and s >= .65 for s in scores[-5:]) >= 2

def signal20(db,t):
    if not t:return {}
    points=db.execute("select t,score from samples where t<=? order by t desc limit 5",(t,)).fetchall()
    scores=[]
    for i,(stamp,value) in enumerate(points):
        if value is None or (i and points[i-1][0]-stamp>5):break
        scores.append(value)
    return dict(active=persistent20(scores),priority=sum(x>=.70 for x in scores)>=2,hits=sum(x>=.65 for x in scores),total=len(scores))

battery203=None
recovery208={'last_gap':0,'resumed':0,'rotations':0,'restored':0}

def sampling_gap208(monotonic_delta,wall_delta):
    return max(monotonic_delta,wall_delta)>15 or monotonic_delta<=0 or wall_delta<0

def collect():
    global learning, explanations, battery203
    alert_at=0
    prev = psutil.net_io_counters()[:2]
    last = time.monotonic()
    wall = time.time()
    psutil.cpu_percent()
    history = []
    model = None
    count = 0
    while True:
        time.sleep(2)
        if count%15==0:
            try:
                battery=psutil.sensors_battery()
                battery203=bool(battery and not battery.power_plugged)
            except (AttributeError, OSError, psutil.Error):battery203=None
        current = psutil.net_io_counters()[:2]
        now = time.monotonic()
        current_wall=time.time()
        delta=current_wall-wall
        wall=current_wall
        if sampling_gap208(now-last,delta):
            recovery208.update(last_gap=round(max(now-last,delta)),resumed=int(wall))
            prev,last=current,now
            psutil.cpu_percent()
            history=[];count=0;model=None;learning=0;explanations=[]
            continue
        tx,rx = rates(prev,current,now-last)
        prev,last = current,now
        row = [rx,tx,psutil.cpu_percent(),psutil.virtual_memory().percent]
        if count >= 60 and count % 30 == 0:
            model = train(history)
        score,reasons=score_and_explain(model,history,row) if model else (None,[])
        t = int(time.time())
        try: monitor_sample(t)
        except (psutil.Error,OSError): pass
        with connect() as db:
            db.execute('insert into samples values(?,?,?,?,?,?,?)',(t,*row,psutil.disk_usage(ROOT.anchor).percent,score))
            if reasons:
                db.execute('insert or replace into reasons17 values(?,?)',(t,json.dumps(reasons,separators=(',',':'))))
            if score and score >= .65 and t-alert_at>=60:
                alert_at=t
                draft_alert(t,score)
                try:(STATE/'review.touch').touch()
                except OSError:pass
                db.execute('insert into events(t,kind,detail,source) values(?,?,?,"Model")',(t,'Review',f'Unusual sample {score:.3f} | down {rx} KiB/s, up {tx} KiB/s, CPU {row[2]}%, RAM {row[3]}%'))
            if count % 30 == 0:
                db.execute("delete from reasons17 where t < ?",(t-86400,))
                db.execute("delete from daily where day<date('now','localtime','-29 days')")
                db.execute('delete from samples where t < ?', (t-86400,))
                db.execute('delete from events where t < ?', (t-86400,))
                db.execute('delete from events where rowid <= (select max(rowid)-2000 from events)')
            log_health(db,t,diagnostics([t]))
        explanations=reasons
        try:(STATE/'sampling.touch').touch()
        except OSError:pass
        history = (history+[row])[-600:]
        count += 1
        learning=min(60,count)


STATE = Path(os.getenv('LAB_STATE',ROOT))
DB = STATE/'local.sqlite'
KEY = STATE/'operator.key'
FIRE = Path(os.getenv('LAB_FIREWALL',os.path.expandvars(r'%SystemRoot%\System32\LogFiles\Firewall\pfirewall.log')))
TRAPS = STATE/'traps.log'
status = {'Firewall':'Waiting for log','Traps':'Waiting for trap log','SNMP':'Not configured','UDP':'Starting'}
devices = []
learning = 0
explanations=[]

from http.cookies import SimpleCookie
import statistics
sessions={}
session_lock=threading.Lock()

def score_and_explain(model,history,row):
    med=[statistics.median(col) for col in zip(*history)]
    alternatives=[row[:i]+[med[i]]+row[i+1:] for i in range(4)]
    values=model.score_samples([row,*alternatives])
    limits=boundaries(history)
    score=round(adjusted(float(-values[0]),row,limits),4)
    changes=[-adjusted(float(-v),r,limits) for v,r in zip(values[1:],alternatives)]
    return score,[dict(label=label,value=row[i],raw=round(float(-values[0]),4),score=score,limit=round(limits[i],2) if i<3 else None,alternative=round(float(-changes[i]),4),baseline=round(med[i],2),delta=round(float(score+changes[i]),4)) for i,label in enumerate(['Download KiB/s','Upload KiB/s','CPU %','Memory %'])]

def analysis(model,history,row,score):
    return score_and_explain(model,history,row)[1]

def cases(db):
    return [dict(id=i,created=t,detail=msg,severity=sev,state=state,history=json.loads(history)) for i,t,msg,sev,state,history in db.execute('select * from incidents order by id desc')]

def incident(obj):
    sev=obj['severity']
    state=obj['state']
    note=obj['note']
    if sev not in ['Low','Medium','High','Critical'] or state not in ['Open','Investigating','Resolved'] or not isinstance(note,str) or not 1<=len(note.strip())<=600:
        raise ValueError()
    with connect() as db:
        db.execute('begin immediate')
        now=int(time.time())
        if obj.get('case'):
            ident=int(obj['case'])
            history=db.execute('select history from incidents where id=?',(ident,)).fetchone()
            if not history: raise ValueError()
            log=json.loads(history[0])
        else:
            event=db.execute('select detail,kind,source,t from events where rowid=? and t=?',(int(obj['id']),int(obj['t']))).fetchone()
            if not event: raise ValueError()
            detail=f'{time.ctime(event[3])} · {event[2]} · {event[1]} · {event[0]}'
            ident=db.execute('insert into incidents(created,detail) values(?,?)',(now,detail)).lastrowid
            log=[]
        log.append([now,sev,state,note.strip()])
        db.execute('update incidents set severity=?,state=?,history=? where id=?',(sev,state,json.dumps(log),ident))
        if sev in ('High','Critical') or any(entry[1] in ('High','Critical') for entry in log[:-1]):
            db.execute("insert into notices(t,kind,msg) values(?,?,?)",(now,sev,f'Incident #{ident} · {state}'))
        return ident

def session(token):
    with session_lock:
        now=time.monotonic()
        for k in list(sessions):
            if sessions[k][1]<=now: sessions.pop(k)
        return sessions.get(token,(None,))[0]

def authenticate(key):
    if not isinstance(key,str) or not key.strip() or len(key)>256:return None
    for role,path in [('Operator',KEY),('Viewer',STATE/'viewer.key')]:
        if secrets.compare_digest(key.encode(),path.read_bytes()):
            token=secrets.token_urlsafe(32)
            with session_lock:
                if len(sessions)>=64:sessions.pop(next(iter(sessions)))
                sessions[token]=(role,time.monotonic()+3600)
            return token

def migrate():
    init()
    viewer=STATE/'viewer.key'
    if not viewer.exists(): viewer.write_text(secrets.token_urlsafe(24))
    with connect() as db:
        db.execute('create table if not exists history20(t integer,name text,rx real,tx real,tcp real,udp real,primary key(t,name))')
        db.execute('create index if not exists rates20_time on history20(t)')
        db.execute('create table if not exists reasons17(t integer primary key, payload text not null)')
        db.execute('create table if not exists labels(event integer,t integer,detail text,label text,note text,updated integer,primary key(event,t,detail))')
        db.execute('create table if not exists frames(t integer primary key, body blob not null)')
        db.execute('create table if not exists incidents(id integer primary key,created integer,detail text,severity text,state text,history text)')
    if not KEY.exists():
        KEY.write_text(secrets.token_urlsafe(24))
    with connect() as db:
        cols = [r[1] for r in db.execute('pragma table_info(events)')]
        for name in ['source','decision']:
            if name not in cols:
                db.execute('alter table events add column '+name+' text')
        db.execute("update events set source=case when detail='DROP demo-only' then 'Test' when kind='Review' then 'Model' else 'UDP' end where source is null")
        db.execute('create index if not exists event_time on events(t)')
        db.execute('create index if not exists event_kind on events(kind,t)')
        db.execute('create index if not exists sample_time on samples(t)')

        db.executescript("""
        create table if not exists notices(id integer primary key autoincrement,t integer,kind text,msg text);
        create trigger if not exists trim_history after insert on notices begin
          delete from notices where id<=new.id-500;
        end;
        create trigger if not exists review_notice after insert on events when new.source='Model' and new.kind='Review' begin
          insert into notices(t,kind,msg) values(new.t,'Review',new.detail);
        end;
        """)
        if not db.execute("select 1 from notices limit 1").fetchone():
            db.execute("""insert into notices(t,kind,msg)
              select t,kind,detail from events where source='Model' and kind='Review' order by t""")

        db.execute("create table if not exists schedule13(enabled integer)")
        db.execute("insert into schedule13 select 0 where not exists(select 1 from schedule13)")
        db.execute("create table if not exists validation(t integer primary key,score real,verdict text,reviewed integer)")
        db.execute("create table if not exists daily(day text primary key,n integer,rx real,tx real,peak real,cpu real,scored integer,flags integer)")
        if not db.execute("select 1 from sqlite_master where type='trigger' and name='roll_daily'").fetchone():
            db.execute("""insert or ignore into daily select date(t,'unixepoch','localtime'),count(*),sum(rx),sum(tx),max(rx+tx),sum(cpu),count(score),sum(case when score>=.65 then 1 else 0 end) from samples group by 1""")
            db.execute("""create trigger roll_daily after insert on samples begin
             insert into daily values(date(new.t,'unixepoch','localtime'),1,new.rx,new.tx,new.rx+new.tx,new.cpu,new.score is not null,coalesce(new.score>=.65,0))
             on conflict(day) do update set n=n+1,rx=rx+excluded.rx,tx=tx+excluded.tx,peak=max(peak,excluded.peak),cpu=cpu+excluded.cpu,scored=scored+excluded.scored,flags=flags+excluded.flags;
             end""")

maintenance_lock=threading.Lock()
def maintain(action):
    if action not in ('check','backup','optimize'):raise ValueError()
    if not maintenance_lock.acquire(False):return {'result':'Another operation is in progress.'}
    try:
        with connect() as db:
            if action=='check':
                ok=db.execute('pragma quick_check').fetchone()[0]=='ok'
                return {'result':'Quick check passed.' if ok else 'Integrity warning. Preserve the database for review.'}
            if action=='optimize':
                db.execute('pragma optimize')
                return {'result':'SQLite optimization completed.'}
            folder=DB.parent/'backups'
            folder.mkdir(exist_ok=True)
            if shutil.disk_usage(str(folder)).free < DB.stat().st_size*2+100*1024**2:
                return {'result':'Insufficient free space for a backup.'}
            target=folder/('lab-'+time.strftime('%Y%m%d-%H%M%S')+'-'+secrets.token_hex(3)+'.sqlite')
            dest=sqlite3.connect(target)
            try:
                db.backup(dest,pages=128)
                if dest.execute('pragma quick_check').fetchone()[0]!='ok':return {'result':'Backup failed verification.'}
            finally:dest.close()
            return {'result':'Verified backup · backups/'+target.name}
    except (sqlite3.Error,OSError):return {'result':'Operation failed. Check free space and folder permissions.'}
    finally:maintenance_lock.release()

def validate_sample(obj):
    stamp,verdict=obj['t'],obj['verdict']
    if type(stamp)!=int or verdict not in ('Expected','Unusual','Unsure'):raise ValueError()
    with connect() as db:
        row=db.execute("select score from samples where t=? and score is not null",(stamp,)).fetchone()
        if not row:raise ValueError()
        if not db.execute('insert or ignore into validation values(?,?,?,?)',(stamp,row[0],verdict,int(time.time()))).rowcount:raise ValueError()
    return {'predicted':'Unusual' if row[0]>=.65 else 'Expected','score':row[0]}

def study(db):
    sample=db.execute("""select t,rx,tx,cpu,ram from samples where score is not null and t not in (select t from validation)
        order by (t*48271)%2147483647 limit 1""").fetchone()
    matrix=dict(tp=0,tn=0,fp=0,fn=0,unsure=0)
    for flag,verdict,n in db.execute("select score>=.65,verdict,count(*) from validation group by 1,2"):
        name='unsure' if verdict=='Unsure' else ('tp' if flag else 'fn') if verdict=='Unusual' else ('fp' if flag else 'tn')
        matrix[name]+=n
    return dict(sample=sample,matrix=matrix)

def storage12(db):
    size=db.execute('pragma page_size').fetchone()[0]
    return dict(size=size*db.execute('pragma page_count').fetchone()[0],free=size*db.execute('pragma freelist_count').fetchone()[0],
        counts={name:db.execute('select count(*) from '+name).fetchone()[0] for name in ('samples','events','frames','incidents','notices','validation','daily')},
        backups=sorted(p.name for p in (DB.parent/'backups').glob('lab-*.sqlite'))[-5:][::-1])

def record(kind,msg,source):
    record_batch([(kind,msg,source)])

def record_batch(batch):
    if not batch:return
    now=int(time.time())
    with connect() as db:
        db.executemany('insert into events(t,kind,detail,source) values(?,?,?,?)',[(r[3] if len(r)>3 else now,r[0],r[1][:400],r[2]) for r in batch])
        db.execute('delete from events where rowid <= (select max(rowid)-2000 from events)')

def firewall(line):
    parts=line.split()
    if len(parts)<8 or parts[2] not in ('ALLOW','DROP','DENY','REJECT'):
        return None
    _,_,action,proto,src,dst,sp,dp=parts[:8]
    direction={'SEND':'Outbound','RECEIVE':'Inbound'}.get(parts[16] if len(parts)>16 else '', 'Unknown')
    if src==dst=='127.0.0.1' and dp=='8765':return None
    return classify(action),f'{proto}  {src}:{sp} → {dst}:{dp} {direction}'

def firewall_time208(line,now):
    try:
        stamp=int(time.mktime(time.strptime(line[:19],'%Y-%m-%d %H:%M:%S')))
        return stamp if stamp<=now+5 else None
    except (ValueError,OSError,OverflowError):
        return None

def previous_firewall(path,identity,pos,signature,now,progress=None):
    # Drain unread lines only when the archived file is the exact former log.
    if not identity or not pos or not signature:return []
    rows=[]
    try:
        with path.with_name(path.name+'.old').open('rb') as f:
            stat=os.fstat(f.fileno())
            if (stat.st_dev,stat.st_ino)!=identity or stat.st_size<pos:return []
            f.seek(pos-len(signature))
            if f.read(len(signature))!=signature:return []
            for _ in range(250):
                raw=f.readline(8192)
                if not raw.endswith(b'\n'):break
                line=raw.decode(errors='replace').strip()
                event=firewall(line)
                stamp=firewall_time208(line,now) if event else None
                if stamp is not None and stamp>=now-86400:
                    rows.append((*event,'Firewall',stamp))
            else:
                if progress is not None:
                    end=f.tell()
                    f.seek(end-64)
                    progress.append((end,f.read(64)))
    except OSError:pass
    return rows

def tail(path,source):
    pos=identity=None
    signature=b''
    delayed=False
    observed_from=int(time.time())
    is_fire=source=='Firewall'
    while True:
        pause=2
        try:
            batch=[]
            with path.open('rb') as f:
                stat=os.fstat(f.fileno())
                current=(stat.st_dev,stat.st_ino)
                offset=pos
                rotated=False
                if offset is None:
                    offset=0 if delayed and is_fire else stat.st_size
                elif current!=identity or stat.st_size<offset:
                    rotated=True
                elif signature:
                    f.seek(offset-len(signature))
                    rotated=f.read(len(signature))!=signature
                if rotated and is_fire and identity!=current:
                    progress=[]
                    batch.extend(previous_firewall(path,identity,pos,signature,int(time.time()),progress))
                    if progress:
                        f.close()
                        record_batch(batch)
                        pos,signature=progress[0]
                        status[source]='Catching up'
                        time.sleep(.1)
                        continue
                if rotated:offset=0
                f.seek(offset)
                now=int(time.time())
                for _ in range(250):
                    raw=f.readline(8192)
                    if not raw.endswith(b'\n') and len(raw)<8192:break
                    offset=f.tell()
                    line=raw.decode(errors='replace').strip()
                    if is_fire:
                        event=firewall(line)
                        stamp=firewall_time208(line,now) if event else None
                        if stamp is not None and stamp>=max(now-86400,observed_from):
                            batch.append((*event,source,stamp))
                    elif line:batch.append(('Trap',line,source))
                else:pause=.1
                f.seek(max(0,offset-64))
                marker=f.read(min(64,offset))
            record_batch(batch)
            pos,identity,signature=offset,current,marker
            if is_fire and rotated:recovery208['rotations']+=1
            if is_fire and delayed:recovery208['restored']=int(time.time())
            delayed=False
            status[source]='Catching up' if pause<1 else 'Listening'
        except sqlite3.Error:
            status[source]='Database busy'
        except FileNotFoundError:
            delayed=True
            status[source]='Log unavailable'
        except PermissionError:
            delayed=True
            status[source]='Read permission required'
        except OSError:
            delayed=True
            status[source]='Cannot read log'
        time.sleep(pause)

def poll():
    # Net-SNMP reads authPriv credentials from the user's local configuration.
    global devices
    config=STATE/'devices.txt'
    while True:
        if config.exists() and shutil.which('snmpget'):
            result=[]
            for host in config.read_text().splitlines()[:8]:
                if not re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9.-]{0,200}',host):
                    continue
                try:
                    out=subprocess.run(['snmpget','-v3','-l','authPriv','-r','0','-t','2','-Oqv',host,'1.3.6.1.2.1.1.5.0','1.3.6.1.2.1.1.3.0'],capture_output=True,timeout=5,text=True)
                    value=out.stdout.strip()[:150] if out.returncode==0 else 'Unavailable'
                except (OSError,subprocess.TimeoutExpired):
                    value='Unavailable'
                result.append([host,value])
            devices=result
            status['SNMP']=f'{len(result)} configured'
        time.sleep(30)

def inventory():
    stats=psutil.net_if_stats()
    return [[name,stats[name].isup,stats[name].speed,round(v.bytes_recv/1048576,1),round(v.bytes_sent/1048576,1)] for name,v in psutil.net_io_counters(pernic=True).items() if name in stats]

import ipaddress
from collections import Counter, deque

activity = dict(at=0,rows=[],new={},history=[],error=None)

def app_rows(connections,lookup):
    names={}
    result=[]
    for c in connections:
        if c.status!='ESTABLISHED' or not c.raddr or not c.laddr:
            continue
        local,remote=c.laddr,c.raddr
        if local.ip==remote.ip=='127.0.0.1' and PORT in (local.port,remote.port):
            continue
        if c.pid not in names:
            try:
                names[c.pid]=lookup(c.pid).name() if c.pid else 'Unattributed'
            except (psutil.Error,OSError):
                names[c.pid]='Unattributed'
        result.append((names[c.pid],c.pid,local.ip,local.port,remote.ip,remote.port,ipaddress.ip_address(remote.ip.split('%')[0]).is_loopback))
    return result

import zlib
import sys
from functools import lru_cache

rate_state={'at':0,'apps':[],'status':'Off · use start-bandwidth.cmd'}
def decode_rates(raw,lookup=psutil.Process):
    tokens=raw.decode('ascii').split()
    interval=int(tokens[0])/1000
    if not .1<=interval<=120:raise ValueError()
    groups={}
    for entry in tokens[1:]:
        pid,rx,tx,tcp,udp=map(int,entry.split(','))
        if min(pid,rx,tx,tcp,udp)<0 or rx+tx!=tcp+udp:raise ValueError()
        try:name=lookup(pid).name() if pid else 'Unattributed'
        except (psutil.Error,OSError):name='Exited / inaccessible'
        totals=groups.setdefault(name,[0,0,0,0])
        for i,val in enumerate([rx,tx,tcp,udp]):totals[i]+=val
    return [[name,*[round(b/1024/interval,3) for b in values]] for name,values in sorted(groups.items(),key=lambda item:-sum(item[1]))]

def rate_listener():
    global rate_state
    if os.name!='nt' or '--rates' not in sys.argv:return
    import ctypes
    with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as sock:
        sock.bind(('127.0.0.1',0))
        sock.settimeout(8)
        rate_state={'at':0,'apps':[],'status':'Starting Windows collector'}
        shell=ctypes.windll.shell32.ShellExecuteW
        shell.restype=ctypes.c_void_p
        rv=shell(None,'runas',str(ROOT/'rates.exe'),f'{os.getpid()} {sock.getsockname()[1]}',str(ROOT),0)
        if not rv or rv<=32:
            rate_state={'at':0,'apps':[],'status':'Collector unavailable · check UAC and rates.exe'}
            return
        while True:
            try:
                raw=sock.recv(65535)
                rate_state={'at':int(time.time()),'apps':decode_rates(raw),'status':'Live'}
            except socket.timeout:
                rate_state={'at':0,'apps':[],'status':'No Windows samples · check helper'}
            except (ValueError,IndexError,OverflowError):continue

def save_frame(t,rows):
    payload=zlib.compress(json.dumps([r for r in rows if not r[-1]],separators=(',',':')).encode())
    with connect() as db:
        db.execute('insert or replace into frames values(?,?)',(t,payload))
        db.execute('delete from frames where t<?',(t-86400,))

def read_frames(before):
    with connect() as db:
        found=db.execute('select t,body from frames where t<=? and t>=? order by t desc limit 120',(before,int(time.time())-86400)).fetchall()
    return [[t,json.loads(zlib.decompress(body))] for t,body in reversed(found)]

def ip_context(raw):
    ip=ipaddress.ip_address(raw.split('%')[0])
    scope=next((key for key,value in [('Loopback',ip.is_loopback),('Link-local',ip.is_link_local),('Multicast',ip.is_multicast),('Unspecified',ip.is_unspecified),('Reserved',ip.is_reserved),('Public',ip.is_global),('Private or special-use',ip.is_private)] if value),'Shared space')
    labels=[]
    for name,items in psutil.net_if_addrs().items():
        for item in items:
            if item.family not in (socket.AF_INET,socket.AF_INET6):continue
            try:
                host=ipaddress.ip_address(item.address.split('%')[0])
                if host==ip:labels.append('This host · '+name)
                elif item.netmask and host.version==ip.version:
                    bits=int(ipaddress.ip_address(item.netmask)).bit_count()
                    network=ipaddress.ip_network((host,bits),strict=False)
                    if bits and ip in network:labels.append(f'{name} · {network}')
            except ValueError:continue
    return dict(scope=scope,labels=labels)

@lru_cache(maxsize=256)
def service(port,protocol):
    try:return socket.getservbyport(int(port),protocol.lower())
    except (OSError,ValueError,OverflowError):return ''

def traffic_summary(events):
    protocols,ports,directions,peers,blocked=(Counter() for _ in range(5))
    count=0
    for _,t,action,msg,src,_ in events:
        if src!='Firewall':continue
        fields=msg.split()
        if len(fields)<4:continue
        proto,source,_,dest=fields[:4]
        direction=fields[4] if len(fields)>4 else 'Unknown'
        peer=(source if direction=='Inbound' else dest).rsplit(':',1)[0]
        port=dest.rsplit(':',1)[-1]
        count+=1
        protocols[proto]+=1
        directions[direction]+=1
        ports[f'{proto} {port} {service(port,proto)}'.strip()]+=1
        if direction!='Unknown':
            peers[peer]+=1
            if action=='Blocked':blocked[peer]+=1
    return dict(count=count,protocols=protocols.most_common(8),ports=ports.most_common(8),directions=directions.most_common(),peers=peers.most_common(8),blocked=blocked.most_common(8))

def clusters18(db):
    groups=[]
    latest={}
    for ident,t,payload in db.execute('''select e.rowid,e.t,r.payload from events e join reasons17 r on e.t=r.t
        where e.source='Model' and e.kind='Review' order by e.t'''):
        try:features=json.loads(payload)
        except (ValueError,TypeError):continue
        if not isinstance(features,list) or not features or not all(isinstance(f,dict) and isinstance(f.get('delta'),(int,float)) and isinstance(f.get('score'),(int,float)) and isinstance(f.get('label'),str) for f in features):continue
        best=max(features,key=lambda f:f['delta'])
        if best['delta']<=0:continue
        k=best['label']
        if k not in latest or t-latest[k][-1][1]>300:
            latest[k]=[]
            groups.append((k,latest[k]))
        latest[k].append((ident,t,best['score']))
    return sorted([(k,v) for k,v in groups if len(v)>1],key=lambda g:-g[1][-1][1])[:20]

def udp18(conns):
    ports=Counter(('IPv6' if ':' in c.laddr.ip else 'IPv4',c.laddr.port) for c in conns if c.laddr)
    return dict(total=sum(ports.values()),ports=[[family,p,n,service(p,'UDP')] for (family,p),n in ports.most_common(24)])

def save_rates20(db,packet):
    stamp=packet['at']
    if packet['status']!='Live' or not stamp:return
    db.executemany('insert or replace into history20 values(?,?,?,?,?,?)',
        [(stamp,*r) for r in packet['apps']])
    db.execute('delete from history20 where t<?',(stamp-86400,))

def history20(db,since):
    return db.execute('''select t,name,rx,tx,tcp,udp from history20 where t>=?
        order by t desc,name limit 2000''',(since,)).fetchall()[::-1]

def context20(db,stamp):
    window=(stamp-60,stamp+60)
    apps=db.execute('''select name,max(rx+tx) as peak from history20 where t between ? and ?
        group by name order by peak desc limit 5''',window).fetchall()
    blocks=db.execute("select count(*) from events where source='Firewall' and kind='Blocked' and t between ? and ?",window).fetchone()[0]
    alerts=db.execute("select count(*) from events where source='Model' and t between ? and ?",window).fetchone()[0]
    return dict(apps=apps,blocks=blocks,alerts=alerts)

def watch_apps():
    global activity
    previous=None
    saved=last_rate=0
    changes=deque()
    while True:
        now=int(time.time())
        try:
            packet=rate_state
            if packet['status']=='Live' and packet['at']-last_rate>=5:
                try:
                    with connect() as db:save_rates20(db,packet)
                    last_rate=packet['at']
                except sqlite3.Error:status['Rate history']='Write failed'
            connections=psutil.net_connections(kind='inet')
            rows=app_rows((c for c in connections if c.type==socket.SOCK_STREAM),psutil.Process)
            udp=udp18(c for c in connections if c.type==socket.SOCK_DGRAM)
            if now-saved>=15:
                try:
                    save_frame(now,rows)
                    saved=now
                    status['History']='Available'
                except sqlite3.Error: status['History']='Write failed'
            current=set(rows)
            if previous is not None:
                changes.extend((now,row) for row in current-previous)
            previous=current
            while changes and changes[0][0]<=now-60:
                changes.popleft()
            history=(activity['history']+[(now,sum(not r[-1] for r in rows))])[-30:]
            activity=dict(at=now,rows=rows,udp=udp,new=dict(Counter(r[0] for _,r in changes if not r[-1])),history=history,error=None)
        except (OSError,psutil.Error,ValueError):
            activity=dict(at=now,rows=[],new={},history=[],error='Process connection data unavailable')
            previous=None
            changes.clear()
        time.sleep(2)

import gzip

VIEWS=('overview','events','sources','firewall','incidents','apps','topology','analysis','timeline','resources','evaluation','trends','database','validation','reports','all')
failures=deque()
attempt_lock=threading.Lock()

def login_attempt(key):
    with attempt_lock:
        now=time.monotonic()
        while failures and now-failures[0]>=30:
            failures.popleft()
        if len(failures)>=8:return None,429
        token=authenticate(key)
        if token:return token,200
        failures.append(now)
        return None,403

def encode_response(data,compress):
    raw=json.dumps(data,separators=(',',':'),ensure_ascii=False).encode()
    if compress and len(raw)>2048:return gzip.compress(raw,compresslevel=1),True
    return raw,False

def label_alert(obj):
    ident,t,label,note=obj['id'],obj['t'],obj['label'],obj['note']
    if type(ident)!=int or type(t)!=int or label not in ('Expected','Suspicious','Unsure') or not isinstance(note,str) or len(note)>400:
        raise ValueError()
    with connect() as db:
        db.execute('begin immediate')
        event=db.execute("select detail from events where rowid=? and t=? and source='Model' and kind='Review'",(ident,t)).fetchone()
        if not event:raise ValueError()
        db.execute('insert or replace into labels values(?,?,?,?,?,?)',(ident,t,event[0],label,note.strip(),int(time.time())))
    return {'ok':True}

def investigate(t):
    with connect() as db:
        nearby=db.execute("select t,source,kind,detail from events where t between ? and ? and source!='Test' order by abs(t-?) limit 25",(t-30,t+30,t)).fetchall()
        frame=db.execute('select t,body from frames where t between ? and ? order by abs(t-?) limit 1',(t-20,t+20,t)).fetchone()
        return dict(events=nearby,at=frame[0] if frame else None,peers=json.loads(zlib.decompress(frame[1]))[:30] if frame else [])

def diagnostics(last):
    now=int(time.time())
    def age(stamp,limit):
        return ('Current' if now-stamp<=limit else 'Delayed')+f' · {now-stamp}s ago' if stamp else 'Waiting'
    def storage(path):
        try:free=psutil.disk_usage(str(path)).free
        except (OSError,psutil.Error):return 'Unavailable'
        return ('Low space' if free<2**30 else 'Available')+f' · {free/2**30:.1f} GiB free'
    volumes={'Database '+DB.drive:storage(DB.parent)}
    system=os.getenv('SystemDrive')
    if system and system.lower()!=DB.drive.lower():
        volumes['Windows '+system]=storage(system+os.sep)
    return {'Sampling':age(last[0] if last else 0,8),
            'Socket inventory':activity['error'] or age(activity['at'],20),
            'Firewall log':status.get('Firewall','Waiting'),
            'Bandwidth':age(rate_state['at'],10) if rate_state['status']=='Live' else rate_state['status'],
            **volumes,
            'History':status.get('History','Waiting')}

def timeline(db,cutoff):
    feed=[(t,'Model' if src=='Model' else 'Firewall' if src=='Firewall' else 'Event',kind,msg,ident)
          for t,kind,msg,src,ident in db.execute("select t,kind,detail,source,rowid from events where t>=? and source!='Test' order by t desc limit 240",(cutoff,))]
    for ident,history in db.execute("select id,history from incidents order by id desc limit 100"):
        for t,sev,state,note in json.loads(history):
            if t>=cutoff:feed.append((t,'Incident',f'#{ident} · {state}',sev+' · '+note))
    frames=db.execute('select t,body from frames where t>=? order by t desc limit 41',(cutoff-30,)).fetchall()
    prev=None
    for t,body in reversed(frames):
        current={(r[0],r[4],r[5]) for r in json.loads(zlib.decompress(body))}
        if prev is not None and t>=cutoff:
            for name,ip,port in sorted(current-prev)[:20]:
                feed.append((t,'Socket',name,f'Newly observed peer · {ip} · port {port}'))
        prev=current
    return sorted(feed,key=lambda r:-r[0])[:350]

previous_health={}
def log_health(db,t,checks):
    for name,value in checks.items():
        state=value.split(' · ')[0]
        old=previous_health.get(name)
        if old!=state and (old or state not in ('Current','Available','Listening')):
            db.execute("insert into notices(t,kind,msg) values(?,?,?)",(t,'System',name+' · '+value))
        previous_health[name]=state

from collections import deque
profile_lock=threading.Lock()
profiles=deque(maxlen=360)
def profiling():
    with profile_lock: observations=list(profiles)
    rows=[]
    for view in sorted({v for v,_ in observations}):
        samples=sorted(ms for v,ms in observations if v==view)
        rows.append([view,len(samples),round(statistics.median(samples),2),round(samples[(95*len(samples)-1)//100],2)])
    return rows

def evaluation(db,cutoff):
    scored,low,mid,high=db.execute("""select count(score),count(case when score>=0.60 then 1 end),
        count(case when score>=0.65 then 1 end),count(case when score>=0.70 then 1 end)
        from samples where t>=?""",(cutoff,)).fetchone()
    counts=dict(db.execute("""select coalesce(l.label,'Pending'),count(*) from events e
        left join labels l on l.event=e.rowid and l.t=e.t and l.detail=e.detail
        where e.source='Model' and e.kind='Review' and e.t>=? group by l.label""",(cutoff,)))
    return dict(scored=scored,crossings=[low,mid,high],counts=counts)

import datetime as dt
import csv
import html

def summary13(db,days,end=None):
    if days not in (1,7,30):raise ValueError()
    end=end or dt.date.today()
    start=end-dt.timedelta(days=days-1)
    rows=db.execute('select day,n,round(rx/n,2),round(tx/n,2),round(peak,2),round(cpu/n,1),scored,flags from daily where day between ? and ? order by day desc',(start.isoformat(),end.isoformat())).fetchall()
    def metrics(a,b):
        n,rx,tx,peak,cpu,scored,flags=db.execute('select sum(n),sum(rx),sum(tx),max(peak),sum(cpu),sum(scored),sum(flags) from daily where day between ? and ?',(a.isoformat(),b.isoformat())).fetchone()
        return [n or 0,round(rx/n,2) if n else None,round(tx/n,2) if n else None,round(peak,2) if n else None,round(cpu/n,1) if n else None,round(100*flags/scored,2) if scored else None]
    previous=start-dt.timedelta(days=days)
    prior=metrics(previous,start-dt.timedelta(days=1))
    count=db.execute("select count(*) from daily where day>=? and day<?",(previous.isoformat(),start.isoformat())).fetchone()[0]
    cases=db.execute("select count(*),count(case when state='Resolved' then 1 end),count(case when severity in ('Critical','High') then 1 end) from incidents where date(created,'unixepoch','localtime') between ? and ?",(start.isoformat(),end.isoformat())).fetchone()
    return dict(start=str(start),end=str(end),rows=rows,metrics=metrics(start,end),prior=prior,priorDays=count,cases=cases)

def export13(result,stem):
    folder=DB.parent/'reports'
    folder.mkdir(exist_ok=True)
    fields=['Date','Samples','Down KiB/s','Up KiB/s','Peak KiB/s','CPU %','Scored','Flags']
    def table(header,rows):
        return '<table><thead><tr>'+''.join('<th>'+html.escape(k)+'</th>' for k in header)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+html.escape(str(v) if v is not None else '—')+'</td>' for v in row)+'</tr>' for row in rows)+'</tbody></table>'
    main=list(zip(['Samples','Mean download KiB/s','Mean upload KiB/s','Peak combined KiB/s','Mean CPU %','Flag rate %'],result['metrics'],result['prior']))
    text="""<!doctype html><meta charset=utf-8><title>LabCurrent | Network review</title><style>body{max-width:960px;margin:5% auto;font:15px/1.6 Segoe UI,sans-serif;color:#242128;padding:0 20px;border-top:6px solid #f98142}h1{font-size:36px;letter-spacing:-1px}h2{margin-top:32px}table{border-collapse:collapse;width:100%;font-size:13px}td,th{text-align:right;border-bottom:1px solid #ddd;padding:8px}th{background:#fff2e9}td:first-child,th:first-child{text-align:left}tr{break-inside:avoid}p{color:#565056}</style><h2>LabCurrent / 13</h2><h1>Network activity review</h1>"""
    text+=f"<p>{result['start']} to {result['end']} · {len(result['rows'])} observed days · previous period includes {result['priorDays']} observed days</p>"
    text+=table(['Measurement','Selected period','Previous period'],main)
    text+='<h2>Incidents opened in this period</h2><p>%s total · %s currently resolved · %s high or critical</p>'%result['cases']
    text+='<h2>Daily breakdown</h2>'+table(fields,result['rows'])
    text+='<p>Local calendar dates. Periods may be incomplete. Averages use observed samples. Flags are scores ≥ 0.65, not confirmed incidents. Missing values are shown as dashes.</p>'
    with (folder/(stem+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.writer(f);w.writerow(fields);w.writerows(result['rows'])
    out=folder/(stem+'.html')
    tmp=out.with_suffix('.tmp');tmp.write_text(text,encoding='utf8');tmp.replace(out)
    return stem

def schedule13():
    while True:
        try:
            yesterday=dt.date.today()-dt.timedelta(days=1)
            stem='daily-'+str(yesterday)
            with connect() as db:
                if db.execute("select enabled from schedule13").fetchone()[0] and not (DB.parent/'reports'/(stem+'.html')).exists():
                    report=summary13(db,1,yesterday)
                    if report['rows']:export13(report,stem)
            status.pop('Reports',None)
        except (OSError,sqlite3.Error):status['Reports']='Export failed'
        time.sleep(60)

def snapshot(span,view='all',inspect=False):
    if view not in VIEWS:raise ValueError('Unknown view')
    full=view=='all'
    cutoff=int(time.time())-span
    step=max(1,span//900)
    charts=full or view in ('overview','events','sources')
    rows,events,tickets,metrics=[],[],[],[0,0]
    with connect() as db:
        last=db.execute('select * from samples order by rowid desc limit 1').fetchone()
        extra={}
        if view=='overview':
            state=activity
            sockets=[r for r in state['rows'] if not r[6]]
            peaks=db.execute('select t,max(score) from samples where t>=? and score is not null group by t/? order by t',(cutoff,max(2,int(span)//72))).fetchall()
            extra=dict(peaks=peaks,sockets=None if state['error'] or not state['at'] or time.time()-state['at']>20 else [len(set(r[0] for r in sockets)),len(set(r[4] for r in sockets)),len(sockets)],
                       reviews=db.execute("select count(*) from events where source='Model' and kind='Review' and t>=?",(cutoff,)).fetchone()[0])
        if view=='resources':extra=dict(study=stability19.read(STATE))
        if view=='apps':extra=dict(history=history20(db,int(time.time())-3600))
        if view=='incidents':
            groups=clusters18(db)
            extra=dict(groups=groups,evidence=[context20(db,g[-1][1]) for _,g in groups])
        if view=='topology':extra=dict(udp=activity.get('udp'))
        if view=='reports':
            extra=dict(periods=[summary13(db,n) for n in (1,7,30)],enabled=db.execute('select enabled from schedule13').fetchone()[0],error=status.get('Reports'),files=sorted(p.name for p in (DB.parent/'reports').glob('*.html'))[-8:][::-1])
        if view=='validation':extra=study(db)
        if view=='database':extra=storage12(db)
        if view=='trends':
            extra=db.execute("select day,n,rx/n,tx/n,peak,cpu/n,scored,flags from daily order by day desc limit 30").fetchall()
        evaluation_data=evaluation(db,cutoff) if view=='evaluation' else None
        pending=db.execute("""select e.rowid,e.t,e.detail from events e where e.kind='Review' and e.source='Model'
            and not exists(select 1 from labels l where l.event=e.rowid and l.t=e.t and l.detail=e.detail)
            order by e.t desc limit 10""").fetchall()
        urgent=db.execute("select id,severity,state from incidents where severity in ('High','Critical') and state!='Resolved' order by id desc limit 10").fetchall()
        alerts=[]
        counts={}
        if view in ('overview','timeline'):
            alerts=db.execute("""select e.rowid,e.t,e.detail,l.label,l.note from events e left join labels l on e.rowid=l.event and e.t=l.t and e.detail=l.detail where e.source='Model' and e.kind='Review' order by e.t desc limit 30""").fetchall()
            counts=dict(db.execute('select label,count(*) from labels group by label'))
        trail=timeline(db,cutoff) if view=='timeline' else []
        if charts:
            rows=db.execute('select max(t),avg(rx),avg(tx),avg(cpu),avg(ram),avg(disk),max(score) from samples where t>=? group by t/? order by t/?',(cutoff,step,step)).fetchall()
        if full or view=='overview':
            metrics=db.execute('select count(score),sum(score>=0.65) from samples where t>=?',(cutoff,)).fetchone()
        if full or view=='incidents':tickets=cases(db)
        review=db.execute("select max(t) from events where kind='Review'").fetchone()[0]
        count=db.execute('select count(*) from events').fetchone()[0]
        if full or inspect or view in ('overview','events','sources','firewall','analysis'):
            if view=='firewall':cutoff=int(time.time())-305
            events=db.execute("select rowid,t,kind,detail,source,decision from events where t>=? and source!='Test' order by rowid desc",(cutoff,)).fetchall()
        context=signal20(db,last[0]) if last and (full or view=="overview") else {}
    traffic=traffic_summary(events) if full or view=='analysis' else {}
    if view=='analysis' and not inspect:events=[]
    return dict(recovery208=recovery208.copy(),battery203=battery203,signal20=context,extra=extra,view=view,alerts=alerts,counts=counts,health=diagnostics(last),evaluation=evaluation_data,pending=pending,urgent=urgent,trail=trail,usage=usage.copy() if view=="resources" else [],review=review,capped=count>=2000,rates=rate_state if full or view in ('apps','topology','overview') else {},
        traffic=traffic,activity=activity if full or inspect or view in ('apps','topology','firewall','analysis') else {},
        incidents=tickets,analysis=explanations if full or view=='overview' else [],samples=rows,last=last,events=events,
        stats=metrics,drive=ROOT.anchor,learning=learning,status=status.copy(),devices=devices if full or view=='sources' else [],
        interfaces=inventory() if full or view=='sources' else [],host=socket.gethostname())

class Handler(BaseHTTPRequestHandler):
    def handle(self):
        try:
            super().handle()
        except (ConnectionResetError,ConnectionAbortedError,BrokenPipeError):
            # A tab switched views or disconnected while this response was in flight.
            return

    server_version='LabCurrent'
    sys_version=''
    def setup(self):
        super().setup()
        self.connection.settimeout(8)

    def end_headers(self):
        self.send_header('X-Frame-Options','DENY')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('Permissions-Policy','geolocation=(), camera=(), microphone=()')
        super().end_headers()

    def log_message(self,*args): pass

    def valid(self):
        return len(self.headers.get_all('Host',[]))==1 and self.headers.get('Host') in (f'localhost:{PORT}',f'127.0.0.1:{PORT}')

    def reply(self,data,mime='application/json'):
        body,zipped=(data,False) if isinstance(data,bytes) else encode_response(data,'gzip' in self.headers.get('Accept-Encoding',''))

        self.send_response(200)
        if zipped:self.send_header('Content-Encoding','gzip')
        self.send_header('Vary','Accept-Encoding')
        if hasattr(self,'cookie'):
            self.send_header('Set-Cookie',f'lc20={self.cookie}; Path=/; HttpOnly; SameSite=Strict; Max-Age={3600 if self.cookie else 0}')
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',"default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; object-src 'none'")
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self.valid(): return self.send_error(403)
        if self.headers.get('Sec-Fetch-Site')=='cross-site' and self.path!='/':return self.send_error(403)
        try:u=urlsplit(self.path)
        except ValueError:return self.send_error(400)
        if u.path in ('/demo','/demo.js'):
            name,mime=('demo.html','text/html') if u.path=='/demo' else ('demo.js','text/javascript')
            return self.reply((ROOT/name).read_bytes(),mime)
        if u.path=='/archive':
            if not session(self.token()):return self.send_error(401)
            with connect() as db:
                return self.reply(db.execute('select id,t,kind,msg from notices order by t desc,id desc limit 500').fetchall())
        if u.path in ('/','/ui.js','/style.css','/flow.js','/vendor.js'):
            name,mime={'/vendor.js':('vendor.js','text/javascript'),'/flow.js':('flow.js','text/javascript'),'/':('index.html','text/html'),'/ui.js':('ui.js','text/javascript'),'/style.css':('style.css','text/css')}[u.path]
            return self.reply((ROOT/name).read_bytes(),mime)
        if u.path in ('/frames','/address'):
            if not session(self.token()):return self.send_error(401)
            params=parse_qs(u.query)
            try:
                if u.path=='/address':return self.reply(ip_context(params['ip'][0]))
                return self.reply(read_frames(int(params.get('before',[time.time()])[0])))
            except (ValueError,KeyError,OverflowError):return self.send_error(400)
        if u.path=='/wordmark.svg':return self.reply((ROOT/'docs'/'wordmark.svg').read_bytes(),'image/svg+xml')
        if u.path=='/evidence20':
            if not session(self.token()):return self.send_error(401)
            try:
                t=int(parse_qs(u.query)['t'][0])
                if abs(t-time.time())>86400:raise ValueError()
                with connect() as db:return self.reply(context20(db,t))
            except (KeyError,ValueError,OverflowError):return self.send_error(400)
        if u.path=='/history17':
            if not session(self.token()):return self.send_error(401)
            params=parse_qs(u.query)
            try:
                stamp=int(params.get('t',[0])[0])
                before=int(params.get('before',[time.time()+1])[0])
                with connect() as db:
                    cutoff=int(time.time())-86400
                    if stamp:
                        found=db.execute('select payload from reasons17 where t=? and t>=?',(stamp,cutoff)).fetchone()
                        return self.reply(json.loads(found[0]) if found else [])
                    sql='select t,score from samples where t>=? and t<? and score is not null'
                    if params.get('review')==['1']:sql+=' and score>=0.65'
                    return self.reply(db.execute(sql+' order by t desc limit 60',(cutoff,before)).fetchall())
            except (ValueError,OverflowError):return self.send_error(400)
        if u.path=='/context':
            if not session(self.token()):return self.send_error(401)
            try:return self.reply(investigate(int(parse_qs(u.query)['t'][0])))
            except (ValueError,KeyError,OverflowError):return self.send_error(400)
        if u.path=='/data':
            role=session(self.token())
            if not role:return self.send_error(401)
            span=parse_qs(u.query).get('span',['600'])[0]
            if span not in ('120','600','1800','3600','86400'): return self.send_error(400)
            params=parse_qs(u.query)
            view=params.get('view',['all'])[0]
            if view=='heartbeat':
                with connect() as db:
                    review=db.execute("select max(t) from events where kind='Review'").fetchone()[0]
                return self.reply(dict(review=review))
            if view not in VIEWS:return self.send_error(400)
            start=time.perf_counter()
            result=snapshot(int(span),view,params.get('inspect')==['1'])
            elapsed=(time.perf_counter()-start)*1000
            with profile_lock:profiles.append((view,elapsed))
            if view=='resources':result['profile']=profiling()
            return self.reply(dict(role=role,**result))
        return self.send_error(404)

    def token(self):
        if len(self.headers.get_all('Cookie',[]))!=1:return ''
        jar=SimpleCookie()
        try:
            jar.load(self.headers.get('Cookie',''))
            return jar['lc20'].value
        except Exception:return ''

    def do_POST(self):
        if not self.valid() or len(self.headers.get_all('Origin',[]))!=1 or self.headers.get('Origin')!='http://'+self.headers['Host']:
            return self.send_error(403)
        try:
            if self.headers.get_content_type()!='application/json':return self.send_error(415)
            if 'Transfer-Encoding' in self.headers or len(self.headers.get_all('Content-Type',[]))!=1 or len(self.headers.get_all('Content-Length',[]))!=1:return self.send_error(400)
            if not re.fullmatch(r'[0-9]{1,4}',self.headers['Content-Length']):raise ValueError()
            size=int(self.headers['Content-Length'])
            if not 0<size<=8192:raise ValueError()
            obj=json.loads(self.rfile.read(size))
            if not isinstance(obj,dict):raise ValueError()
            if self.path=='/login':
                token,code=login_attempt(obj.get('key'))
                if not token:return self.send_error(code)
                with session_lock:sessions.pop(self.token(),None)
                self.cookie=token
                return self.reply({'role':session(token)})
            if self.path=='/logout':
                with session_lock:sessions.pop(self.token(),None)
                self.cookie=''
                return self.reply({'ok':True})
            if session(self.token())!='Operator':return self.send_error(403)
            if self.path=='/reports':
                with connect() as db:
                    if 'enabled' in obj:
                        if type(obj['enabled'])!=bool:raise ValueError()
                        db.execute('update schedule13 set enabled=?',(obj['enabled'],))
                        return self.reply(dict(ok=True))
                    result=summary13(db,obj['days'])
                try:return self.reply(dict(saved=export13(result,'review-'+time.strftime('%Y%m%d-%H%M%S')+'-'+secrets.token_hex(2))))
                except OSError:return self.send_error(500)
            if self.path=='/maintain':return self.reply(maintain(obj['action']))
            if self.path=='/validate':return self.reply(validate_sample(obj))
            if self.path=='/label':return self.reply(label_alert(obj))
            if self.path=='/incident':return self.reply({'id':incident(obj)})
            if self.path!='/decision':return self.send_error(404)
            if obj['decision'] not in ('Acknowledged','Expected','Investigate',None) or type(obj['id'])!=int or not 0<obj['id']<2**63: raise ValueError()
            with connect() as db:
                if not db.execute('update events set decision=? where rowid=? and t=?',(obj['decision'],obj['id'],int(obj['t']))).rowcount:
                    return self.send_error(404)
        except (KeyError,TypeError,ValueError,OverflowError,RecursionError):
            return self.send_error(400)
        self.reply({'ok':True})

if __name__=='__main__':
    ThreadingHTTPServer.allow_reuse_address=False
    server=ThreadingHTTPServer(('0.0.0.0' if os.environ.get('LAB_CONTAINER')=='1' else '127.0.0.1',PORT),Handler)
    migrate()
    if os.name=='nt' and (STATE/'study19'/'readings.jsonl').exists() and not (STATE/'study19'/'hour-72.json').exists():
        try:
            subprocess.Popen([sys.executable,str(ROOT/'stability19.py'),str(STATE)],creationflags=subprocess.CREATE_NO_WINDOW)
        except OSError:status['Study']='Observer could not restart'
    for fn,args in [(schedule13,()),(rate_listener,()),(watch_apps,()),(collect,()),(log_receiver,()),(tail,(FIRE,'Firewall')),(tail,(TRAPS,'Traps')),(poll,())]:
        threading.Thread(target=fn,args=args,daemon=True).start()
    print('Open http://127.0.0.1:8765',flush=True)
    server.serve_forever()




