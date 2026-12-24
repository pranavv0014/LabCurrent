from pathlib import Path
import psutil

root=Path(__file__).resolve().parent
for proc in psutil.process_iter(['name']):
    try:
        if proc.info['name'].lower()!='python.exe' or Path(proc.cwd())!=root:
            continue
        if proc.cmdline()[1:] in (['app.py'], ['app.py','--rates']) and any(c.status=='LISTEN' and c.laddr.port==8765 for c in proc.net_connections('tcp')):
            proc.terminate()
            print('LabCurrent stopped.')
            break
    except (psutil.Error, OSError):
        continue
else:
    print('No matching LabCurrent server found.')

