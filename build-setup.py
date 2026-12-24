from pathlib import Path
import zipfile, subprocess, os
root=Path(__file__).resolve().parent
os.chdir(root)
files="LICENSE Repair-Firewall.cmd docs/V20.md docs/VALIDATION20.md stability19.py app.py index.html flow.js ui.js style.css vendor.js demo.js demo.html start.cmd stop.cmd stop.py start-bandwidth.cmd requirements.txt LabCurrent.exe LabCurrent.ico Microsoft.Web.WebView2.Core.dll Microsoft.Web.WebView2.WinForms.dll WebView2Loader.dll rates.exe README.md THIRD-PARTY.txt SECURITY.md docs/V14.md docs/VALIDATION14.md docs/V15.md CHANGELOG.md docs/wordmark.svg docs/ARCHITECTURE.md".split()
with zipfile.ZipFile("setup-payload.zip","w",zipfile.ZIP_DEFLATED) as z:
    for f in files:z.write(f)
    for f in ['LICENSE.txt','NOTICE.txt']:z.write('.sdk12/sdk/'+f,'WebView2-'+f)
compiler=Path(os.environ['SystemRoot'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
subprocess.run([compiler,'/nologo','/target:winexe','/platform:x64','/r:System.IO.Compression.dll','/r:System.IO.Compression.FileSystem.dll','/r:Microsoft.CSharp.dll','/win32icon:LabCurrent.ico','/resource:setup-payload.zip,Payload','/out:LabCurrent-Setup-20.6.exe','Setup.cs'],check=True)


