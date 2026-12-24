import unittest
import app

class Tests(unittest.TestCase):
    def test_release_title(self):
        root=Path(__file__).parent
        title=(root/'index.html').read_text(encoding='utf8').split('<title>')[1].split(' ')[1]
        for name in ('Desktop.cs','Setup.cs'):
            self.assertIn('<title>LabCurrent '+title+' ',(root/name).read_text(encoding='utf8'))

    def test_archived_tail_identity(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'log'
            old=Path(tmp)/'log.old'
            marker=b'consumed\n'
            old.write_bytes(marker+(time.strftime('%Y-%m-%d %H:%M:%S')+' ALLOW TCP src dst 1000 443\n').encode())
            st=old.stat()
            identity=(st.st_dev,st.st_ino)
            def read(i,s):
                return app.previous_firewall(path,i,len(marker),s,int(time.time()))
            self.assertEqual(len(read(identity,marker)),1)
            self.assertFalse(read(identity,b'wrong'))
            self.assertFalse(read((0,-1),marker))
            old.unlink()
            self.assertFalse(read(identity,marker))

    def test_duplicate_headers(self):
        from email.message import Message
        h=object.__new__(app.Handler)
        h.headers=Message()
        h.headers['Host']=f'localhost:{app.PORT}'
        self.assertTrue(h.valid())
        h.headers['Host']='localhost'
        self.assertFalse(h.valid())
        h.headers['Cookie']='lc20=first'
        h.headers['Cookie']='lc20=second'
        self.assertEqual(h.token(),'')

    def test_counter_reset(self):
        self.assertEqual(app.rates([10,0],[0,2048],2),[0,1])
    def test_events(self):
        self.assertEqual([app.classify(x) for x in ('DROP','allowed','info')],['Blocked','Allowed','Other'])
    def test_model(self):
        model=app.train([[x%5,x%3,x%7,50] for x in range(60)])
        self.assertLess(model.score_samples([[200,200,99,90]])[0],model.score_samples([[2,1,3,50]])[0])
import tempfile
from pathlib import Path
import time, threading, urllib.request, urllib.error, json, os
from unittest.mock import patch

class LocalTests(unittest.TestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        path=Path(folder.name)
        ctx=patch.multiple(app,DB=path/'test.db',KEY=path/'key',STATE=path)
        ctx.start()
        self.addCleanup(ctx.stop)
        app.migrate()

    def test_v8_trail(self):
        now=int(time.time())
        app.record('Review','fixture','Model')
        app.save_frame(now-15,[])
        app.save_frame(now,[('demo',1,'192.0.2.1',50,'192.0.2.2',443,False)])
        feed=app.snapshot(120,'timeline')['trail']
        self.assertEqual({r[1] for r in feed},{'Socket','Model'})
        self.assertFalse(app.snapshot(120,'resources')['trail'])

    def test_v8_limits(self):
        bounds=app.boundaries([[1,2,20,50]]*60)
        self.assertEqual(app.adjusted(.48,[1,2,20,50],bounds),.48)
        for row in [[1,300,20,50],[1,2,99,50],[800,2,20,50]]:
            self.assertGreaterEqual(app.adjusted(.48,row,bounds),.65)

    def test_v8_resources(self):
        with patch.object(app,'usage',[]):
            app.monitor_sample(int(time.time()))
            self.assertEqual(len(app.snapshot(120,'resources')['usage'][0]),5)

    def test_health_on_disk_error(self):
        with patch.object(app.psutil,'disk_usage',side_effect=OSError()):
            self.assertIn('Unavailable',app.snapshot(120,'resources')['health'].values())

    def test_label_scope(self):
        app.record('Allowed','fixture','Firewall')
        ident,t,*_=app.snapshot(120)['events'][0]
        with self.assertRaises(ValueError):
            app.label_alert(dict(id=ident,t=t,label='Expected',note=''))

    def test_v10_thresholds(self):
        t=int(time.time())
        with app.connect() as db:
            db.executemany('insert into samples values(?,0,0,0,0,0,?)',[(t,None),(t,.59),(t,.6),(t,.65),(t,.7),(t-3600,.8)])
        result=app.snapshot(120,'evaluation')['evaluation']
        self.assertEqual(result,dict(scored=4,crossings=[3,2,1],counts={}))

    def test_v10_queue(self):
        app.record('Review','fixture','Model')
        first=app.snapshot(120,'evaluation')
        ident,t,_=first['pending'][0]
        self.assertEqual(first['evaluation']['counts'],{'Pending':1})
        app.label_alert(dict(id=ident,t=t,label='Unsure',note=''))
        after=app.snapshot(120,'evaluation')
        self.assertFalse(after['pending'])
        self.assertEqual(after['evaluation']['counts'],{'Unsure':1})

    def test_v10_priority(self):
        app.record('Review','fixture','Model')
        ident,t,_=app.snapshot(120,'overview')['pending'][0]
        case=app.incident(dict(id=ident,t=t,severity='High',state='Open',note='Check'))
        self.assertEqual(app.snapshot(120,'apps')['urgent'],[(case,'High','Open')])
        app.incident(dict(case=case,severity='High',state='Resolved',note='Closed'))
        self.assertFalse(app.snapshot(120,'apps')['urgent'])

    def test_notice_retention(self):
        app.record_batch([('Review',str(i),'Model') for i in range(510)])
        app.migrate()
        with app.connect() as db:
            self.assertEqual(db.execute('select count(*) from notices').fetchone()[0],500)
            self.assertEqual(db.execute('select msg from notices order by id limit 1').fetchone()[0],'10')

    def test_health_transitions(self):
        with patch.object(app,'previous_health',{}),app.connect() as db:
            for state in ['Current','Delayed · 11s','Delayed · 15s','Current']:
                app.log_health(db,100,{'Sample':state})
            self.assertEqual(db.execute('select count(*) from notices').fetchone()[0],2)

    def test_profile_percentile(self):
        with patch.object(app,'profiles',[('apps',v) for v in range(1,21)]):
            self.assertEqual(app.profiling(),[['apps',20,10.5,19]])

    def test_v12_daily_summary(self):
        t=int(time.time())
        with app.connect() as db:
            db.executemany('insert into samples values(?,?,?,?,?,?,?)',[(t,10,4,20,50,70,.5),(t,30,8,40,50,70,.65)])
        app.migrate()
        self.assertEqual(app.snapshot(120,'trends')['extra'][0][1:],(2,20,6,38,30,2,1))

    def test_v12_validation(self):
        t=int(time.time())
        with app.connect() as db:
            db.execute('insert into samples values(?,1,1,1,1,1,.45)',(t,))
        self.assertEqual(len(app.snapshot(120,'validation')['extra']['sample']),5)
        self.assertEqual(app.validate_sample(dict(t=t,verdict='Unusual'))['predicted'],'Expected')
        self.assertEqual(app.snapshot(120,'validation')['extra']['matrix']['fn'],1)
        with self.assertRaises(ValueError):app.validate_sample(dict(t=t,verdict='Expected'))

    def test_v12_backup(self):
        self.assertIn('Verified',app.maintain('backup')['result'])
        self.assertEqual(len(app.snapshot(120,'database')['extra']['backups']),1)
        self.assertIn('passed',app.maintain('check')['result'])
        with self.assertRaises(ValueError):app.maintain('delete')

    def test_report_week(self):
        import datetime
        today=datetime.date(2026,12,23)
        with app.connect() as db:
            db.executemany("insert into daily values(?,?,?,?,?,?,?,?)",[('2026-12-16',2,4,6,10,40,2,0),('2026-12-23',2,10,6,10,60,2,1)])
            report=app.summary13(db,7,today)
        self.assertEqual(report['metrics'],[2,5,3,10,30,50])
        self.assertEqual(report['prior'],[2,2,3,10,20,0])
        app.export13(report,'example')
        self.assertIn('50.0',(app.DB.parent/'reports/example.html').read_text(encoding='utf8'))
        self.assertTrue((app.DB.parent/'reports/example.csv').is_file())

    def test_report_empty(self):
        with app.connect() as db:
            self.assertEqual(app.summary13(db,30)['metrics'][5],None)
            with self.assertRaises(ValueError):app.summary13(db,8)
            self.assertEqual(db.execute('select enabled from schedule13').fetchone()[0],0)

    def test_parser(self):
        self.assertIsNone(app.firewall('#Fields: date time'))
        self.assertEqual(app.firewall('2026-01-02 10:30:00 DROP TCP 192.0.2.1 192.0.2.2 101 443')[0],'Blocked')
        self.assertEqual(app.firewall('2026-01-02 10:30:00 ALLOW UDP 192.0.2.1 192.0.2.2 101 53')[0],'Allowed')

    def test_retained(self):
        app.record('Review','fixture','Model')
        app.record('Blocked','DROP demo-only','Test')
        app.migrate()
        self.assertEqual(len(app.snapshot(120)['events']),1)

    def test_history(self):
        now=int(time.time())
        with app.connect() as db:
            db.executemany('insert into samples values(?,?,?,?,?,?,?)',[(now-i,1,2,3,4,5,.7) for i in (0,30,360)])
        self.assertEqual(app.snapshot(120)['stats'],(2,2))
        self.assertEqual(app.snapshot(86400)['stats'],(3,3))

    def test_drafts(self):
        with patch.dict(os.environ,LAB_DRAFTS='1'):
            app.draft_alert(100,.73)
            self.assertIn('0.730',(app.STATE/'outbox/100.eml').read_text())

    def test_decisions(self):
        server=app.ThreadingHTTPServer(('127.0.0.1',0),app.Handler)
        self.addCleanup(server.server_close)
        threading.Thread(target=server.serve_forever,daemon=True).start()
        self.addCleanup(server.shutdown)
        app.record('Review','fixture','Model')
        ident,t,*_=app.snapshot(120)['events'][0]
        with patch.object(app,'PORT',server.server_port):
            base=f'http://127.0.0.1:{app.PORT}'
            def send(path,body=None,cookie='',origin=base):
                req=urllib.request.Request(base+path,None if body is None else json.dumps(body).encode(),headers={'Origin':origin,'Cookie':cookie,'Content-Type':'application/json'})
                try:
                    with urllib.request.urlopen(req,timeout=4) as r:
                        return r.status,r.headers.get('Set-Cookie','').split(';')[0],json.load(r)
                except urllib.error.HTTPError as e:
                    e.close()
                    return e.code,'',None
            self.assertEqual(send('/archive')[0],401)
            self.assertEqual(send('/data')[0],401)
            self.assertEqual(send('/login',dict(key='wrong'))[0],403)
            self.assertEqual(send('/frames')[0],401)
            self.assertEqual(send('/address?ip=127.0.0.1')[0],401)
            viewer=send('/login',dict(key=(app.STATE/'viewer.key').read_text()))[1]
            self.assertEqual(send('/data',cookie=viewer)[2]['role'],'Viewer')
            self.assertEqual(send('/maintain',dict(action='backup'),viewer)[0],403)
            self.assertEqual(send('/validate',dict(t=1,verdict='Expected'),viewer)[0],403)
            self.assertEqual(send('/reports',dict(enabled=True),viewer)[0],403)
            self.assertEqual(send('/reports',dict(days=7),viewer)[0],403)
            self.assertEqual(send('/history17')[0],401)
            self.assertEqual(send('/history17?t=bad',cookie=viewer)[0],400)
            with app.connect() as db:
                db.execute('insert into reasons17 values(?,?)',(t,'[{"score":0.74}]'))
                db.execute('insert into reasons17 values(?,?)',(t-90000,'[{"score":0.72}]'))
            self.assertEqual(send('/history17?t='+str(t),cookie=viewer)[2],[dict(score=.74)])
            self.assertEqual(send('/history17?t='+str(t-90000),cookie=viewer)[2],[])
            self.assertEqual(send('/history17?t='+str(t-1),cookie=viewer)[2],[])
            for view in app.VIEWS:
                self.assertEqual(send('/data?view='+view,cookie=viewer)[2]['view'],view)
            self.assertEqual(send('/data?view=other',cookie=viewer)[0],400)
            with urllib.request.urlopen(base+'/',timeout=3) as response:
                self.assertEqual(response.headers.get('X-Content-Type-Options'),'nosniff')
                self.assertEqual(response.headers.get('Cross-Origin-Resource-Policy'),'same-origin')
            operator=send('/login',dict(key=app.KEY.read_text()))[1]
            label=dict(id=ident,t=t,label='Expected',note='Reviewed')
            self.assertEqual(send('/context?t='+str(t))[0],401)
            self.assertEqual(send('/context?t='+str(t),cookie=viewer)[2]['events'][0][3],'fixture')
            self.assertEqual(send('/label',label,viewer)[0],403)
            self.assertEqual(send('/label',label,operator)[0],200)
            self.assertEqual(send('/label',dict(label,label='Suspicious'),operator)[0],200)
            self.assertEqual(app.snapshot(120,'overview')['counts'],{'Suspicious':1})
            self.assertEqual(send('/label',dict(label,label='unknown'),operator)[0],400)
            decision=dict(id=ident,t=t,decision='Expected')
            self.assertEqual(send('/decision',decision,viewer)[0],403)
            self.assertEqual(send('/decision',decision,operator,'http://example.invalid')[0],403)
            self.assertEqual(send('/decision',decision,operator)[0],200)
            self.assertEqual(app.snapshot(120)['events'][0][-1],'Expected')
            case=dict(id=ident,t=t,severity='Medium',state='Open',note='Check')
            self.assertEqual(send('/incident',case,viewer)[0],403)
            self.assertEqual(send('/incident',case,operator)[0],200)
            case.update(case=1,state='Resolved',note='Verified')
            self.assertEqual(send('/incident',case,operator)[0],200)
            self.assertEqual(len(app.snapshot(120)['incidents'][0]['history']),2)
            send('/logout',{},operator)
            self.assertEqual(send('/data',cookie=operator)[0],401)

    def test_counterfactual(self):
        history=[[i%5,i%3,i%7,50] for i in range(60)]
        model=app.train(history)
        row=[200,1,3,50]
        self.assertGreater(app.analysis(model,history,row,-model.score_samples([row])[0])[0]['delta'],0)

    def test_direction(self):
        self.assertIn('Outbound',app.firewall('2026-01-02 10:30:00 ALLOW TCP 192.0.2.1 192.0.2.2 101 443 - - - - - - - - SEND')[1])
        self.assertIsNone(app.firewall('2026-01-02 10:30:00 ALLOW TCP 127.0.0.1 127.0.0.1 101 8765'))

    def test_expiry(self):
        app.sessions['expired']=('Viewer',0)
        self.assertIsNone(app.session('expired'))

class ApplicationMonitoringTests(unittest.TestCase):
    def test_only_established_and_no_dashboard_loopback(self):
        from types import SimpleNamespace as Obj
        def socket(state,ip,port):
            return Obj(status=state,pid=12,laddr=Obj(ip='127.0.0.1',port=9999),raddr=Obj(ip=ip,port=port))
        connections=[socket('LISTEN','127.0.0.1',443),socket('ESTABLISHED','127.0.0.1',app.PORT),socket('ESTABLISHED','192.0.2.5',443)]
        self.assertEqual(app.app_rows(connections,lambda pid:Obj(name=lambda:'Demo')),[('Demo',12,'127.0.0.1',9999,'192.0.2.5',443,False)])

    def test_lost_pid_and_ipv6(self):
        from types import SimpleNamespace as Obj
        address=Obj(ip='::1',port=3210)
        c=Obj(status='ESTABLISHED',pid=45,laddr=address,raddr=address)
        def denied(pid):raise app.psutil.AccessDenied(pid)
        r=app.app_rows([c],denied)[0]
        self.assertEqual(r[0],'Unattributed')
        self.assertTrue(r[-1])

class BandwidthTests(unittest.TestCase):
    def test_rates(self):
        from types import SimpleNamespace as Obj
        rows=app.decode_rates(b'2000 41,1024,2048,2048,1024 42,1024,0,1024,0',lambda pid:Obj(name=lambda:'demo'))
        self.assertEqual(rows,[['demo',1,1,1.5,.5]])
        self.assertEqual(app.decode_rates(b'2000'),[])
        with self.assertRaises(ValueError):app.decode_rates(b'2000 1,5,6,7,8')

    def test_scopes(self):
        self.assertEqual(app.ip_context('127.0.0.1')['scope'],'Loopback')
        self.assertEqual(app.ip_context('fe80::1')['scope'],'Link-local')
        with self.assertRaises(ValueError):app.ip_context('example.invalid')

    def test_flows(self):
        s=app.traffic_summary([(1,10,'Blocked','TCP 192.0.2.3:123 → 192.0.2.4:443 Inbound','Firewall',None),(2,11,'Review','sample','Model',None)])
        self.assertEqual(s['count'],1)
        self.assertEqual(s['blocked'],[('192.0.2.3',1)])

    def test_retention(self):
        with tempfile.TemporaryDirectory() as tmp,patch.multiple(app,STATE=Path(tmp),DB=Path(tmp)/'test.sqlite',KEY=Path(tmp)/'key'):
            app.migrate()
            now=int(time.time())
            row=['sample',1,'192.0.2.1',123,'192.0.2.2',443,False]
            app.save_frame(now-86430,[row])
            app.save_frame(now-20,[row,row[:-1]+[True]])
            app.save_frame(now,[])
            self.assertEqual(app.read_frames(now),[[now-20,[row]],[now,[]]])
            self.assertEqual(len(app.read_frames(now-10)),1)
class ReleaseTests(unittest.TestCase):
    def test_encoding(self):
        import gzip
        msg={'rows':['allowed']*600}
        body,zipped=app.encode_response(msg,True)
        self.assertTrue(zipped)
        self.assertEqual(json.loads(gzip.decompress(body)),msg)
        self.assertFalse(app.encode_response(msg,False)[1])

    def test_batch_and_projection(self):
        with tempfile.TemporaryDirectory() as tmp,patch.multiple(app,STATE=Path(tmp),DB=Path(tmp)/'test.sqlite',KEY=Path(tmp)/'key'):
            app.migrate()
            app.record_batch([('Allowed','TCP 192.0.2.1:55 → 192.0.2.2:443 Outbound','Firewall')]*2005)
            self.assertEqual(len(app.snapshot(120,'firewall')['events']),2000)
            self.assertFalse(app.snapshot(120,'apps')['events'])
            self.assertEqual(app.snapshot(120,'analysis')['traffic']['count'],2000)
            self.assertEqual(len(app.snapshot(120,'analysis',True)['events']),2000)
            with self.assertRaises(ValueError):app.snapshot(120,'unknown')

    def test_login_window(self):
        with patch.object(app,'failures',app.deque()),patch.object(app,'authenticate',return_value=None),patch('time.monotonic',return_value=1) as clock:
            for _ in range(8):self.assertEqual(app.login_attempt('dummy')[1],403)
            self.assertEqual(app.login_attempt('dummy')[1],429)
            clock.return_value=32
            self.assertEqual(app.login_attempt('dummy')[1],403)

    def test_score_equivalence(self):
        rows=[[i%5,i%3,i%7,50] for i in range(60)]
        m=app.train(rows)
        x=[12,25,31,65]
        score,features=app.score_and_explain(m,rows,x)
        self.assertEqual(score,round(-float(m.score_samples([x])[0]),4))
        self.assertEqual(len(features),4)

    def test_evaluation(self):
        import evaluate
        result=evaluate.evaluate([[i%5,i%3,i%7,50] for i in range(120)])
        self.assertEqual(result['pairs'],60)
        for m in result['thresholds'].values():
            self.assertEqual(m['tp']+m['fn'],60)
            self.assertEqual(m['tn']+m['fp'],60)

class SustainedTests(unittest.TestCase):
    def test_upload_requires_two_prior_samples(self):
        baseline=[[0,0,10,40]]*598
        high=[0,42,10,40]
        self.assertEqual(app.boundaries(baseline+[high])[1],64)
        self.assertEqual(app.boundaries(baseline+[high,high])[1],32)
        self.assertEqual(app.v14_limits(baseline+[high,high])[1],64)

class Explanation16(unittest.TestCase):
    def test_threshold_explanation(self):
        class Fixed:
            def score_samples(self, rows):return [-.4]*len(rows)
        score,features=app.score_and_explain(Fixed(),[[0,0,10,40]]*60,[0,180,10,40])
        self.assertGreater(score,.65)
        self.assertEqual(features[1]['alternative'],.4)
        self.assertEqual(features[1]['limit'],64)
        self.assertEqual(features[1]['score'],score)
        self.assertIsNone(features[3]['limit'])


class Checks18(unittest.TestCase):
    def test_udp_families(self):
        from types import SimpleNamespace as N
        result=app.udp18([N(laddr=N(ip=ip,port=5353)) for ip in ['::','0.0.0.0','::']])
        self.assertEqual(result['total'],3)
        self.assertEqual(result['ports'][0][:3],['IPv6',5353,2])
    def test_alert_groups(self):
        import sqlite3,json
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.execute('create table events(t,source,kind)')
        db.execute('create table reasons17(t,payload)')
        for t,driver in [(1,'CPU'),(301,'CPU'),(400,'Upload'),(602,'CPU')]:
            db.execute("insert into events values(?,'Model','Review')",(t,))
            db.execute('insert into reasons17 values(?,?)',(t,json.dumps([dict(label=driver,delta=.1,score=.71)])))
        groups=app.clusters18(db)
        self.assertEqual(len(groups),1)
        self.assertEqual([e[1] for e in groups[0][1]],[1,301])


class Stability19(unittest.TestCase):
    def test_gap_and_charge(self):
        import stability19
        rows=[dict(t=t,battery=b,ac=a,fresh=True) for t,b,a in [(1,80,False),(31,79,False),(151,65,False),(181,68,True)]]
        r=stability19.summarize(rows,1,181)
        self.assertEqual((r['gaps'],r['drop'],r['discharge_seconds'],r['missing_seconds']),(1,1,30,90))
    def test_reports(self):
        import stability19
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)
            stability19.publish(p,[dict(t=1,fresh=False)],1,1+72*3600)
            self.assertEqual(len(list(p.glob('hour-*.json'))),3)
            self.assertTrue(json.loads((p/'summary.json').read_text())['complete'])

class StudyRepair(unittest.TestCase):
    def test_reconcile_boundary_and_gap(self):
        import sqlite3, stability19 as study
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.execute('create table samples(t,score)')
        db.executemany('insert into samples values (?,?)',[(0,.72),(1,None),(30,.65),(32,.4),(40,.7),(60,.5),(61,.9)])
        rows=[dict(t=t,fresh=True) for t in (1,30,60)]
        for _ in range(2):
            study.reconcile(db,rows)
            result=study.summarize(rows,1,60)
            self.assertEqual((result['scored'],result['flags']),(4,2))
            self.assertEqual(result['sample_delays'],3)
            self.assertEqual(result['longest_sample_gap'],29)
    def test_missing_tail(self):
        import stability19 as study
        report=study.summarize([dict(t=100,fresh=True)],100,220)
        self.assertEqual((report['expected'],report['gaps'],report['missing_seconds']),(5,1,90))
    def test_missing_battery(self):
        import stability19 as study
        report=study.summarize([dict(t=1),dict(t=31)],1,31)
        self.assertEqual(report['discharge_seconds'],0)

class StudyResumeTests(unittest.TestCase):
    def test_recover_truncated_tail(self):
        import stability19 as study
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/'readings.jsonl'
            original=b'{"t":1}\n{"t":3'
            p.write_bytes(original)
            self.assertEqual(study.resume_log(p),[dict(t=1)])
            self.assertEqual(next(p.parent.glob('*.bak')).read_bytes(),original)
            with p.open('a') as f:f.write('{"t":31}\n')
            self.assertEqual(len(study.resume_log(p)),2)
    def test_missing_newline(self):
        import stability19 as study
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/'readings.jsonl'
            p.write_bytes(b'{"t":1}')
            study.resume_log(p)
            self.assertTrue(p.read_bytes().endswith(b'\n'))
    def test_late_milestone(self):
        import stability19 as study,sqlite3
        with tempfile.TemporaryDirectory() as tmp:
            folder=Path(tmp)/'study19'
            folder.mkdir()
            db=sqlite3.connect(folder.parent/'local.sqlite')
            db.execute('create table samples(t,score)')
            db.executemany('insert into samples values(?,?)',[(1,.1),(86401,.8),(86402,.9)])
            db.commit()
            db.close()
            r=study.milestone(folder,[dict(t=1,scored=1),dict(t=86402,scored=2)],1,86401)
            self.assertEqual((r['scored'],r['flags'],r['checks'],r['missed_checks']),(2,1,1,2880))
    def test_no_fake_samples_after_sleep(self):
        import stability19 as study
        with tempfile.TemporaryDirectory() as tmp:
            folder=Path(tmp)/'study19'
            folder.mkdir()
            study.publish(folder,[dict(t=1,fresh=True)],1,1+study.WINDOW+100)
            r=json.loads((folder/'hour-72.json').read_text())
            self.assertEqual((r['checks'],r['scores_through'],r['missed_checks']),(1,1,8640))

class PreviewTests(unittest.TestCase):
    def test_evidence_window_and_retention(self):
        import sqlite3
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.execute('create table history20(t,name,rx,tx,tcp,udp,primary key(t,name))')
        db.execute('create table events(t,kind,source)')
        db.executemany('insert into events values(?,?,?)',[(99999,'Review','Model'),(100060,'Blocked','Firewall'),(100061,'Blocked','Firewall')])
        for t in [1,99940,100060,100061,100061]:
            app.save_rates20(db,dict(at=t,status='Live',apps=[['sample',3,2,4,1]]))
        self.assertEqual(len(app.history20(db,0)),3)
        self.assertEqual(app.context20(db,100000),dict(apps=[('sample',5)],alerts=1,blocks=1))
        app.save_rates20(db,dict(at=100070,status='Stale',apps=[['ignored',0,0,0,0]]))
        self.assertEqual(len(app.history20(db,0)),3)
    def test_unavailable_rates(self):
        import sqlite3
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        self.assertIsNone(app.save_rates20(db,dict(at=0,status='Off')))

class PreviewRecovery(unittest.TestCase):
    def test_context(self):
        from contextlib import closing
        with closing(app.sqlite3.connect(':memory:')) as db:
            db.execute('create table samples(t integer,score real)')
            db.executemany('insert into samples values(?,?)',[(1,.65),(3,.4),(5,.7),(12,.8)])
            self.assertTrue(app.signal20(db,5)['active'])
            self.assertFalse(app.signal20(db,12)['active'])
            self.assertFalse(app.persistent20([.7,.2,.2,.4,.1,.65]))
    def test_priority_resets_on_gap(self):
        from contextlib import closing
        with closing(app.sqlite3.connect(':memory:')) as db:
            db.execute('create table samples(t integer,score real)')
            db.executemany('insert into samples values(?,?)',[(1,.65),(3,.70),(5,.72),(14,.73)])
            self.assertFalse(app.signal20(db,3)['priority'])
            self.assertTrue(app.signal20(db,5)['priority'])
            self.assertFalse(app.signal20(db,14)['priority'])

    def test_multi_batch_archive(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/'log'
            old=Path(tmp)/'log.old'
            row=(time.strftime('%Y-%m-%d %H:%M:%S')+' ALLOW TCP src dst 1000 443\n').encode()
            old.write_bytes(b'header\n'+row*271)
            st=old.stat()
            ident=(st.st_dev,st.st_ino)
            progress=[]
            self.assertEqual(len(app.previous_firewall(p,ident,7,b'header\n',time.time(),progress)),250)
            self.assertEqual(len(app.previous_firewall(p,ident,*progress[0],time.time())),21)

    def test_rotation(self):
        from unittest.mock import patch
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            path=app.Path(d)/'events'
            path.write_bytes(b'old\n')
            def steps():
                path.rename(path.with_suffix('.old'))
                yield
                path.write_bytes(b'new record\nmore')
                yield
                with path.open('ab') as f:f.write(b' data\n')
                yield
                path.write_bytes(b'short\n')
                yield
                raise InterruptedError
            stream=steps()
            with patch.object(app.time,'sleep',lambda _:next(stream)),patch.object(app,'record_batch') as save,patch.dict(app.status):
                with self.assertRaises(InterruptedError): app.tail(path,'Traps')
                self.assertEqual([e[1] for call in save.call_args_list for e in call.args[0]],['new record','more data','short'])

class Recovery208(unittest.TestCase):
    def test_elapsed_suspend(self):
        self.assertTrue(app.sampling_gap208(2,1200))
        self.assertTrue(app.sampling_gap208(3600,2))
        self.assertTrue(app.sampling_gap208(1,-8))
        self.assertFalse(app.sampling_gap208(2.4,2.4))

    def test_firewall_delayed_timestamp(self):
        stamp=int(app.time.time())-180
        text=app.time.strftime('%Y-%m-%d %H:%M:%S',app.time.localtime(stamp))
        self.assertEqual(app.firewall_time208(text,stamp+180),stamp)
        self.assertIsNone(app.firewall_time208('broken',stamp))
        self.assertIsNone(app.firewall_time208(text,stamp-60))

    def test_rewrite_and_permission_retry(self):
        import tempfile
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as tmp:
            path=app.Path(tmp)/'events'
            row=app.time.strftime('%Y-%m-%d %H:%M:%S')+' ALLOW TCP 192.0.2.1 192.0.2.2 2000 443\n'
            path.write_text('prior\n')
            real=app.Path.open
            denied=False
            def opened(p,*args,**kwargs):
                if denied and args[0]=='rb':raise PermissionError()
                return real(p,*args,**kwargs)
            def steps():
                nonlocal denied
                path.write_text(row)
                denied=True
                yield
                self.assertEqual(app.status['Firewall'],'Read permission required')
                denied=False
                yield
                yield
                raise InterruptedError
            iterator=steps()
            with patch.object(app.Path,'open',opened),patch.object(app.time,'sleep',lambda _:next(iterator)),patch.object(app,'record_batch') as save,patch.dict(app.status),patch.dict(app.recovery208):
                with self.assertRaises(InterruptedError):app.tail(path,'Firewall')
                saved=[e for call in save.call_args_list for e in call.args[0]]
                self.assertEqual(len(saved),1)
                self.assertEqual(saved[0][0],'Allowed')
                self.assertEqual(app.status['Firewall'],'Listening')
                self.assertTrue(app.recovery208['restored'])
