"""Separate loopback preview with its own keys, history and models. No V19 writes."""
import sys,os,threading,time,json,urllib.request,http.cookiejar,urllib.error
from pathlib import Path
ROOT=Path(__file__).resolve().parent
os.environ['LAB_STATE']=str(ROOT/'preview-state')
os.environ['LAB_DRAFTS']='0'
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
import app
app.PORT=8770
def mirror(key):
    # Optional observer session. Do not send keys on redirects or to system proxies.
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,*args):return None
    base='http://127.0.0.1:8765'
    op=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect(),urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def call(path,body=None):
        req=urllib.request.Request(base+path,json.dumps(body).encode() if body else None,headers={'Content-Type':'application/json','Origin':base})
        with op.open(req,timeout=4) as r:return json.load(r)
    while True:
        try:
            # Confirm the installed service and owning directory before using a viewer session.
            owners={c.pid for c in app.psutil.net_connections(kind='tcp') if c.status=='LISTEN' and c.laddr.ip=='127.0.0.1' and c.laddr.port==8765}
            if len(owners)!=1:raise OSError()
            p=app.psutil.Process(owners.pop())
            if Path(p.cwd())!=key.parent or p.cmdline()[1:2]!=['app.py']:raise OSError()
            call('/login',dict(key=key.read_text().strip()))
            while p.is_running():
                res=call('/data?span=120&view=apps')
                app.rate_state=res['rates']
                time.sleep(5)
        except (OSError,ValueError,KeyError,app.psutil.Error):
            app.rate_state=dict(at=0,status='Preview · V19 rates unavailable',apps=[])
        time.sleep(60)
if __name__=='__main__':
    class Preview(app.Handler):
        def do_GET(self):
            if self.valid() and self.path.startswith('/data') and app.session(self.token()):
                self.server.active=time.monotonic()
            super().do_GET()
    server=app.ThreadingHTTPServer(('127.0.0.1',app.PORT),Preview)
    server.active=time.monotonic()
    server.timeout=2
    app.STATE.mkdir(exist_ok=True)
    app.migrate()
    jobs=[(app.watch_apps,()),(app.collect,()),(app.tail,(app.FIRE,'Firewall'))]
    if len(sys.argv)==2:jobs.append((mirror,(Path(sys.argv[1]).resolve()/'viewer.key',)))
    for fn,args in jobs:threading.Thread(target=fn,args=args,daemon=True).start()
    print('LabCurrent V20 · http://127.0.0.1:8770 · use preview-state/viewer.key',flush=True)
    with server:
        while time.monotonic()-server.active<1800:
            server.handle_request()

