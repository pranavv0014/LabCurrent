using System;
using System.IO;
using System.Net;
using System.Drawing;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

[assembly:System.Reflection.AssemblyFileVersion("21.1.0.0")]
class LabCurrent : Form {
    int attempts;
    bool restarting,repairing;
    ToolStripItem repairLink;
    void RefreshAccess(bool denied){
        if(repairLink==null)return;
        repairLink.Text=denied?"Firewall paused · Repair access":"Repair firewall access";
        repairLink.ForeColor=denied?Color.DarkOrange:Color.White;
        repairLink.Enabled=!repairing;
    }
    static string LogPath(){return Path.Combine(Environment.SystemDirectory,@"LogFiles\Firewall\pfirewall.log");}
    static bool NeedsRead(){
        try{
            using(var f=File.Open(LogPath(),FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete))return false;
        }catch(UnauthorizedAccessException){return true;}catch(IOException){return false;}
    }
    async void RepairRead(){
        if(repairing)return;
        if(!NeedsRead()){MessageBox.Show("No read permission failure detected. Check Sources for log availability.");return;}
        if(MessageBox.Show("Allow your Windows account to read the current firewall log? This does not change firewall rules or folder access.","LabCurrent",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
        repairing=true;RefreshAccess(true);
        try{
            string sid=System.Security.Principal.WindowsIdentity.GetCurrent().User.Value;
            var info=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"icacls.exe"),
                "\""+LogPath()+"\" /grant *"+sid+":(R)");
            info.UseShellExecute=true;info.Verb="runas";info.WindowStyle=ProcessWindowStyle.Hidden;
            using(var process=Process.Start(info)){
                await Task.Run(()=>process.WaitForExit());
                if(process.ExitCode!=0||NeedsRead())throw new IOException("The file is still unavailable.");
            }
            tray.ShowBalloonTip(3500,"LabCurrent","Access restored. The firewall feed retries automatically.",ToolTipIcon.Info);
        }catch(Exception){MessageBox.Show("Repair cancelled or unavailable. The other collectors are still running.");}
        finally{repairing=false;RefreshAccess(NeedsRead());}
    }
    protected override void WndProc(ref Message m){
        base.WndProc(ref m);
        if(m.Msg==0x0218 && (m.WParam.ToInt64()==18||m.WParam.ToInt64()==7)){
            try{if(web!=null&&web.CoreWebView2!=null)web.CoreWebView2.PostWebMessageAsString("resume");}
            catch{Recovery("Wake detected. Dashboard not ready.");}
        }
    }
    int navigationTicket;
    int browserFailures;
    DateTime failureWindow;
    void BrowserFailed(bool renderer){
        if(IsDisposed||restarting)return;
        if(DateTime.UtcNow-failureWindow>TimeSpan.FromMinutes(1)){
            failureWindow=DateTime.UtcNow;browserFailures=0;
        }
        navigationTicket++;
        if(++browserFailures>2){needsRebuild=true;Recovery("Repeated browser failures. Automatic retries paused.");return;}
        if(renderer&&browserFailures==1){try{web.Reload();return;}catch{}}
        RebuildBrowser();
    }
    bool needsRebuild;
    async Task WatchReady(CoreWebView2 source,int ticket){
        await Task.Delay(15000);
        if(IsDisposed||ticket!=navigationTicket||restarting)return;
        while(!IsDisposed&&ticket==navigationTicket&&(!Visible||WindowState==FormWindowState.Minimized))await Task.Delay(2000);
        if(IsDisposed||ticket!=navigationTicket)return;
        await Task.Delay(1500);
        if(IsDisposed||ticket!=navigationTicket||source!=web.CoreWebView2)return;
        needsRebuild=true;
        Recovery("Dashboard did not finish loading.");
    }
    async void RebuildBrowser(){
        if(restarting||IsDisposed)return;
        restarting=true;navigationTicket++;needsRebuild=false;
        try{
            await Task.Delay(1000);
            if(IsDisposed)return;
            Controls.Remove(web);web.Dispose();
            web=new WebView2();web.Dock=DockStyle.Fill;web.DefaultBackgroundColor=BackColor;
            Controls.Add(web);web.SendToBack();status.Visible=true;status.Text="Reconnecting dashboard…";
            await StartDashboard();
        }catch{Recovery("Browser recovery failed.");}
        finally{restarting=false;}
    }
    void Recovery(string message){
        status.Text=message+" Click to retry or choose Open in browser.";
        status.Visible=true;status.BringToFront();
    }
    void OpenExternal(){
        try{Process.Start(new ProcessStartInfo(Home){UseShellExecute=true});}
        catch{Recovery("Open "+Home+" in your browser.");}
    }
    const string Home="http://127.0.0.1:8765/";
    WebView2 web=new WebView2();
    readonly NotifyIcon tray=new NotifyIcon();
    readonly Label status=new Label();
    readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    static bool Ready(){
        try {
            var req=(HttpWebRequest)WebRequest.Create(Home);
            req.Timeout=1200;req.Proxy=null;req.AllowAutoRedirect=false;
            using(var r=(HttpWebResponse)req.GetResponse())
            using(var reader=new StreamReader(r.GetResponseStream()))
                return r.StatusCode==HttpStatusCode.OK && reader.ReadToEnd().Contains("<title>LabCurrent 21.1 ");
        } catch {return false;}
    }
    void BrowserBudget(){
        if(IsDisposed||web==null||web.IsDisposed||restarting)return;
        try{
            var core=web.CoreWebView2;
            if(core==null)return;
            core.MemoryUsageTargetLevel=(!Visible||WindowState==FormWindowState.Minimized)
                ?CoreWebView2MemoryUsageTargetLevel.Low:CoreWebView2MemoryUsageTargetLevel.Normal;
        }catch(NotImplementedException){}catch(InvalidOperationException){}
         catch(System.Runtime.InteropServices.COMException){}
    }
    void Restore(){Show(); WindowState=FormWindowState.Normal; Activate();}
    const string RunKey=@"Software\Microsoft\Windows\CurrentVersion\Run";
    static string StartupCommand(){return "\""+Application.ExecutablePath+"\" --tray";}
    static void Startup(bool enabled){
        using(var key=Microsoft.Win32.Registry.CurrentUser.CreateSubKey(RunKey)){
            if(enabled)key.SetValue("LabCurrent",StartupCommand());
            else if((string)key.GetValue("LabCurrent","")==StartupCommand())key.DeleteValue("LabCurrent",false);
        }
    }
    public LabCurrent(){
        Text="LabCurrent   /   Network observatory";BackColor=Color.FromArgb(17,17,19);
        MinimumSize=new Size(900,620);Size=new Size(Math.Min(1360,Screen.PrimaryScreen.WorkingArea.Width),Math.Min(860,Screen.PrimaryScreen.WorkingArea.Height));StartPosition=FormStartPosition.CenterScreen;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        web.Dock=DockStyle.Fill;web.DefaultBackgroundColor=BackColor;
        status.Dock=DockStyle.Fill;status.TextAlign=ContentAlignment.MiddleCenter;
        status.ForeColor=Color.PeachPuff;status.Font=new Font("Segoe UI",15);status.Text="Starting LabCurrent…";
        status.Cursor=Cursors.Hand;
        status.Click+=(s,e)=>{attempts=0;browserFailures=0;if(needsRebuild){RebuildBrowser();return;}try{if(web.CoreWebView2!=null)web.CoreWebView2.Navigate(Home);else OpenExternal();}catch{OpenExternal();}};
        Controls.Add(web);Controls.Add(status);status.BringToFront();
        var menu=new ContextMenuStrip();
        var startup=new ToolStripMenuItem("Start in tray at sign-in");
        using(var key=Microsoft.Win32.Registry.CurrentUser.OpenSubKey(RunKey))
            startup.Checked=key!=null&&(string)key.GetValue("LabCurrent","")==StartupCommand();
        startup.Click+=(s,e)=>{try{Startup(!startup.Checked);startup.Checked=!startup.Checked;}catch(Exception ex){MessageBox.Show(ex.Message);}};
        menu.Items.Add(startup);
        menu.Items.Add("Repair firewall access",null,(s,e)=>RepairRead());
        menu.Items.Add("Open LabCurrent",null,(s,e)=>Restore());
        menu.Items.Add("Reload dashboard",null,(s,e)=>{Restore();if(web.CoreWebView2!=null)web.Reload();});
        menu.Items.Add("Exit window (keep monitor running)",null,(s,e)=>Close());
        tray.Icon=Icon;tray.Visible=true;tray.Text="LabCurrent • Double-click to restore";tray.ContextMenuStrip=menu;
        tray.DoubleClick+=(s,e)=>Restore();
        var health=new ToolStripMenuItem("Checking sampler"){Enabled=false};
        menu.Items.Insert(0,health);
        var warn=new ToolStripMenuItem("Warn if sampling stops"){Checked=true,CheckOnClick=true};
        menu.Items.Insert(1,warn);
        string prefs=Path.Combine(root,"tray-prefs.txt");
        var reviews=new ToolStripMenuItem("Notify on new model alerts"){CheckOnClick=true};
        menu.Items.Insert(2,reviews);
        if(File.Exists(prefs)){
            try{var state=File.ReadAllText(prefs);warn.Checked=state.Contains("health");reviews.Checked=state.Contains("reviews");}catch(IOException){}
        }
        EventHandler save=(s,e)=>{try{File.WriteAllText(prefs,(warn.Checked?"health ":"")+(reviews.Checked?"reviews":""));}catch(Exception){tray.ShowBalloonTip(3500,"LabCurrent","Preferences could not be saved.",ToolTipIcon.Warning);}};
        warn.CheckedChanged+=save;reviews.CheckedChanged+=save;
        var mark=Path.Combine(root,"review.touch");
        DateTime lastReview=File.GetLastWriteTimeUtc(mark);

        var poll=new System.Windows.Forms.Timer{Interval=5000};
        bool healthy=false,denied=false;
        EventHandler update=(s,e)=>{
            double age=(DateTime.UtcNow-File.GetLastWriteTimeUtc(Path.Combine(root,"sampling.touch"))).TotalSeconds;
            bool fresh=age>=0 && age<20;
            tray.Text="LabCurrent 21.1 | "+(fresh?"Sampling live":age>86400?"Waiting for samples":"Sampling stale");
            health.Text=fresh?"Last sample "+(int)age+" s ago":tray.Text;
            if(healthy&&!fresh&&warn.Checked)tray.ShowBalloonTip(4000,"LabCurrent","No fresh sample in 20 seconds. Check diagnostics.",ToolTipIcon.Warning);
            var next=File.GetLastWriteTimeUtc(mark);
            if(reviews.Checked&&next>lastReview&&fresh)tray.ShowBalloonTip(4000,"LabCurrent · Review","A reading crossed the review threshold. Open Score history for context.",ToolTipIcon.Info);
            lastReview=next;
            bool needs=NeedsRead();
            if(needs&&!denied&&warn.Checked)tray.ShowBalloonTip(6000,"LabCurrent","Firewall log access lost. Select Repair firewall access from the tray.",ToolTipIcon.Warning);
            denied=needs;RefreshAccess(needs);
            healthy=fresh;
        };
        poll.Tick+=update;menu.Opening+=(s,e)=>update(s,e);poll.Start();
        FormClosed+=(s,e)=>poll.Dispose();
        FormClosed+=(s,e)=>{tray.Dispose();web.Dispose();};
        var shortcuts=new MenuStrip();
        shortcuts.BackColor=BackColor;shortcuts.ForeColor=Color.PeachPuff;
        shortcuts.Items.Add("Dashboard",null,(s,e)=>{if(web.CoreWebView2!=null)web.CoreWebView2.Navigate(Home);});
        shortcuts.Items.Add("Fictional demo",null,(s,e)=>{if(web.CoreWebView2!=null)web.CoreWebView2.Navigate(Home+"demo");});
        shortcuts.Items.Add("Open in browser",null,(s,e)=>OpenExternal());
        repairLink=shortcuts.Items.Add("Repair firewall access",null,(s,e)=>RepairRead());RefreshAccess(NeedsRead());
        shortcuts.Items.Add("Zoom +",null,(s,e)=>{web.ZoomFactor=Math.Min(1.6,web.ZoomFactor+0.1);});
        shortcuts.Items.Add("Zoom -",null,(s,e)=>{web.ZoomFactor=Math.Max(0.7,web.ZoomFactor-0.1);});
        shortcuts.Items.Add("Minimize to tray",null,(s,e)=>Hide());
        Controls.Add(shortcuts);MainMenuStrip=shortcuts;
        bool background=Array.IndexOf(Environment.GetCommandLineArgs(),"--tray")>=0;
        if(background){ShowInTaskbar=false;Opacity=0;}
        VisibleChanged+=(s,e)=>BrowserBudget();
        Resize+=(s,e)=>BrowserBudget();
        Shown+=async(s,e)=>{
            if(background){Hide();Opacity=1;ShowInTaskbar=true;}
            await StartDashboard();
            if(background&&status.Text.StartsWith("LabCurrent could not"))tray.ShowBalloonTip(5000,"LabCurrent",status.Text,ToolTipIcon.Warning);
        };
    }
    void shortcutsVisible(bool visible){ MainMenuStrip.Visible=visible; }
    async Task StartDashboard(){
        try{
            if(!await Task.Run(()=>Ready())){
                var python=Path.Combine(root,@".venv\Scripts\python.exe");
                if(!File.Exists(python))throw new Exception("Run start.cmd once to install local dependencies.");
                var p=new ProcessStartInfo(python,"app.py");
                p.UseShellExecute=false;p.CreateNoWindow=true;p.WorkingDirectory=root;
                p.EnvironmentVariables["OPENBLAS_NUM_THREADS"]="1";p.EnvironmentVariables["OMP_NUM_THREADS"]="1";
                Process.Start(p);
                for(int i=0;i<30;i++){await Task.Delay(650);if(await Task.Run(()=>Ready()))break;}
                if(!await Task.Run(()=>Ready()))throw new Exception("Check port 8765 and start.cmd.");
            }
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(root,".desktop-profile"));
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.PermissionRequested+=(s,e)=>{e.State=CoreWebView2PermissionState.Deny;};
            BrowserBudget();
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.NavigationStarting+=async(s,e)=>{if(!e.Uri.StartsWith(Home,StringComparison.Ordinal)){e.Cancel=true;return;}navigationTicket++;needsRebuild=false;if(e.Uri==Home)await WatchReady(core,navigationTicket);};
            core.NewWindowRequested+=(s,e)=>{e.Handled=true;if(e.Uri==Home+"demo")Process.Start(new ProcessStartInfo(e.Uri){UseShellExecute=true});};
            core.NavigationCompleted+=async(s,e)=>{
                if(IsDisposed||core!=web.CoreWebView2)return;
                bool serviceFailure=e.IsSuccess&&core.Source==Home&&e.HttpStatusCode>=400;
                if(e.IsSuccess&&!serviceFailure){attempts=0;Text=core.DocumentTitle+"  |  Windows";status.Visible=false;return;}
                if(e.WebErrorStatus==CoreWebView2WebErrorStatus.OperationCanceled)return;
                navigationTicket++;Recovery(serviceFailure?"Local service error "+e.HttpStatusCode+".":"Local dashboard unavailable.");
                if(serviceFailure&&e.HttpStatusCode<500)return;
                if(++attempts>3)return;
                int retry=attempts, ticket=navigationTicket;
                await Task.Delay(1000*retry);
                if(!IsDisposed&&!restarting&&core==web.CoreWebView2&&ticket==navigationTicket&&attempts==retry)try{core.Navigate(Home);}catch{OpenExternal();}
            };
            core.ProcessFailed+=(s,e)=>{
                if(IsDisposed||core!=web.CoreWebView2)return;
                if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited){
                    BrowserFailed(true);
                }else if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited)BrowserFailed(false);
            };
            core.WebMessageReceived+=(s,e)=>{
                if(IsDisposed||core!=web.CoreWebView2||e.Source!=Home)return;
                string msg=e.WebMessageAsJson;
                if(msg!="\"login-ready\""&&msg!="\"dashboard-ready\"")return;
                navigationTicket++;needsRebuild=false;status.Visible=false;
                try{File.WriteAllText(Path.Combine(root,"display.touch"),DateTime.UtcNow.ToString("o")+" "+msg);}catch(IOException){}catch(UnauthorizedAccessException){}
            };
            var normal=FormWindowState.Normal;
            core.ContainsFullScreenElementChanged+=(s,e)=>{
                if(core.ContainsFullScreenElement){
                    normal=WindowState;shortcutsVisible(false);WindowState=FormWindowState.Normal;
                    FormBorderStyle=FormBorderStyle.None;WindowState=FormWindowState.Maximized;
                }else{
                    WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.Sizable;
                    shortcutsVisible(true);WindowState=normal;
                }
            };
            core.Navigate(Home);
        } catch(Exception){needsRebuild=true;Recovery("Windows web view failed to initialize.");}
    }
    [STAThread] static void Main(string[] args){
        if(args.Length==1&&args[0]=="--enable-startup"){Startup(true);return;}
        Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);bool first;
        using(var activate=new System.Threading.EventWaitHandle(false,System.Threading.EventResetMode.AutoReset,@"Local\LabCurrentWindow12",out first)){
            if(!first){if(Array.IndexOf(args,"--tray")<0)activate.Set();return;}
            using(var window=new LabCurrent()){
                var timer=new System.Windows.Forms.Timer();
                timer.Interval=400;
                timer.Tick+=(s,e)=>{if(activate.WaitOne(0))window.Restore();};
                timer.Start();
                Application.Run(window);
                timer.Dispose();
            }
        }
    }
}




