using System;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;

class Setup : Form {
    TextBox folder=new TextBox();
    CheckBox links=new CheckBox(),packages=new CheckBox();
    Button install=new Button(),browse=new Button();
    Label status=new Label();
    void Place(Control c,string text,int y,int height){
        c.SetBounds(32,y,536,height);c.Text=text;Controls.Add(c);
    }
    public Setup(){
        Text="LabCurrent 21.1   /   Setup";ClientSize=new Size(600,435);
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.CenterScreen;FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;
        BackColor=Color.FromArgb(22,22,26);ForeColor=Color.WhiteSmoke;Font=new Font("Segoe UI",10);
        var title=new Label();title.Font=new Font("Segoe UI",21,FontStyle.Bold);title.ForeColor=Color.LightSalmon;
        Place(title,"///   LabCurrent 21.1",26,55);
        var mode=new ComboBox(){DropDownStyle=ComboBoxStyle.DropDownList};
        mode.Items.AddRange(new object[]{"Install a new copy","Upgrade or repair","Uninstall application files"});
        Place(mode,"",78,34);
        string fresh=Path.Combine(Directory.Exists(@"D:\")?@"D:\":Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LabCurrent20");
        Place(folder,fresh,130,30);folder.Width=426;
        Place(browse,"Browse…",128,32);browse.Left=463;browse.Width=105;browse.FlatStyle=FlatStyle.Flat;
        browse.Click+=(s,e)=>{using(var pick=new FolderBrowserDialog()){if(pick.ShowDialog()==DialogResult.OK)folder.Text=mode.SelectedIndex==0?Path.Combine(pick.SelectedPath,"LabCurrent20"):pick.SelectedPath;}};
        Place(links,"Create desktop and Start menu shortcuts",186,28);links.Checked=true;
        Place(packages,"Prepare Python environment with pip (may download packages)",220,30);
        Place(status,"",265,82);status.ForeColor=Color.PeachPuff;
        Place(install,"Install",355,46);install.BackColor=Color.LightSalmon;install.ForeColor=Color.Black;install.FlatStyle=FlatStyle.Flat;
        mode.SelectedIndexChanged+=(s,e)=>{
            int i=mode.SelectedIndex;
            folder.Text=i==0?fresh:Registered()!=""?Registered():@"D:\LabCurrent13";
            links.Visible=i!=2;packages.Visible=i==0;packages.Checked=i==0;
            install.Text=new[]{"Install","Upgrade or repair","Uninstall"}[i];
            status.Text=i==0?"Choose a new private folder. Requires Python 3.14 x64 and WebView2 Runtime.":"Exit the app and run stop.cmd in this folder first. Data, environment, keys and reports stay in place. Only installer-managed copies are supported.";
        };
        mode.SelectedIndex=Environment.GetCommandLineArgs().Length>1&&Environment.GetCommandLineArgs()[1]=="--remove"?2:Registered()!=""?1:0;
        install.Click+=async(s,e)=>{
            if(install.Text=="Close"){Close();return;}
            int i=mode.SelectedIndex;
            string path=folder.Text;
            if(i!=0&&MessageBox.Show(install.Text+" in "+path+"? Close the monitor first. Your data stays on disk.","LabCurrent",MessageBoxButtons.OKCancel)!=DialogResult.OK)return;
            bool shortcut=links.Checked,provision=packages.Checked;
            install.Enabled=mode.Enabled=browse.Enabled=folder.Enabled=packages.Enabled=links.Enabled=false;
            status.Text="Preparing selected components…";
            try{
                path=Path.GetFullPath(path).TrimEnd(Path.DirectorySeparatorChar);
                if(i!=2&&Registered()!=""&&!String.Equals(path,Registered(),StringComparison.OrdinalIgnoreCase))throw new IOException("A different installation is already registered.");
                if(i==0){
                    if(provision&&new DriveInfo(Path.GetPathRoot(path)).AvailableFreeSpace<1073741824L)throw new IOException("Choose a drive with at least 1 GiB free.");
                    path=await Task.Run(()=>Extract(path));
                }else{
                    await Task.Run(()=>Maintain(path,i==2));
                    DropLinks(path);
                }
                if(i==2){
                    using(var run=Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run",true)){
                        if(run!=null&&(string)run.GetValue("LabCurrent","")=="\""+Path.Combine(path,"LabCurrent.exe")+"\" --tray")run.DeleteValue("LabCurrent",false);
                    }
                    if(String.Equals(path,Registered(),StringComparison.OrdinalIgnoreCase))Microsoft.Win32.Registry.CurrentUser.DeleteSubKeyTree(Branch,false);
                    status.Text="Application removed. Your data, environment, maintenance tool and previous-version backups remain.";
                }else{
                    Register(path);if(shortcut)Shortcuts(path);
                    if(provision)await Task.Run(()=>Prepare(path));
                    status.Text="Files ready. Open LabCurrent.exe or use start.cmd for initial Python setup.";
                }
                install.Text="Close";install.Enabled=true;
            }catch(Exception err){MessageBox.Show(err.Message,"LabCurrent setup");status.Text="Operation stopped. Review the message before retrying.";
                install.Enabled=mode.Enabled=browse.Enabled=folder.Enabled=packages.Enabled=links.Enabled=true;}
        };
    }
    static readonly string Branch=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\LabCurrent14";
    static string Registered(){
        using(var key=Microsoft.Win32.Registry.CurrentUser.OpenSubKey(Branch))
            return key==null?"":(string)key.GetValue("InstallLocation","");
    }
    static void Register(string path){
        string manager=Path.Combine(path,"LabCurrent-Maintenance.exe");
        if(!String.Equals(manager,Application.ExecutablePath,StringComparison.OrdinalIgnoreCase))
            File.Copy(Application.ExecutablePath,manager,true);
        using(var key=Microsoft.Win32.Registry.CurrentUser.CreateSubKey(Branch)){
            key.SetValue("DisplayName","LabCurrent 21.1");
            key.SetValue("DisplayVersion","21.1");
            key.SetValue("DisplayIcon",Path.Combine(path,"LabCurrent.exe"));
            key.SetValue("InstallLocation",path);
            key.SetValue("UninstallString","\""+manager+"\" --remove");
        }
    }
    static void DropLinks(string path){
        dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        foreach(var location in new[]{Environment.SpecialFolder.DesktopDirectory,Environment.SpecialFolder.Programs})
        foreach(string version in new[]{"13","14","15","16","17","18","19","20","20.5","20.6","20.7","21.0","21.1"}){
            string name=Path.Combine(Environment.GetFolderPath(location),"LabCurrent "+version+".lnk");
            if(File.Exists(name)&&String.Equals((string)shell.CreateShortcut(name).TargetPath,Path.Combine(path,"LabCurrent.exe"),StringComparison.OrdinalIgnoreCase))File.Delete(name);
        }
    }
    static void Maintain(string path,bool remove){
        if(!Directory.Exists(path)||Directory.Exists(Path.Combine(path,".git"))||Directory.Exists(Path.Combine(path,".sdk12"))
           ||!File.Exists(Path.Combine(path,"WebView2-LICENSE.txt"))||!File.Exists(Path.Combine(path,"LabCurrent.exe")))
            throw new IOException("Choose a LabCurrent setup installation, not the development folder.");
        string page=File.ReadAllText(Path.Combine(path,"index.html"));
        if(!page.Contains("<title>LabCurrent 13 ")&&!page.Contains("<title>LabCurrent 14 ")&&!page.Contains("<title>LabCurrent 15 ")&&!page.Contains("<title>LabCurrent 16 ")&&!page.Contains("<title>LabCurrent 17 ")&&!page.Contains("<title>LabCurrent 18 ")&&!page.Contains("<title>LabCurrent 19 ")&&!page.Contains("<title>LabCurrent 20 ")&&!page.Contains("<title>LabCurrent 20.")&&!page.Contains("<title>LabCurrent 21.0 ")&&!page.Contains("<title>LabCurrent 21.1 "))throw new IOException("Unrecognized version.");
        foreach(string dir in new[]{path,Path.Combine(path,"docs")})
            if(Directory.Exists(dir)&&(File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0)throw new IOException("Linked directories are unsupported.");
        foreach(var proc in Process.GetProcessesByName("LabCurrent"))
            if(String.Equals(proc.MainModule.FileName,Path.Combine(path,"LabCurrent.exe"),StringComparison.OrdinalIgnoreCase))
                throw new IOException("Exit this desktop copy and run its stop.cmd first.");
        var names=new System.Collections.Generic.List<string>();
        using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("Payload"))
        using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
            foreach(var entry in zip.Entries)names.Add(entry.FullName.Replace('/','\\'));
        }
        names.Add(@"docs\V13.md");
        string token=Guid.NewGuid().ToString("N");
        string stage=Path.Combine(path,".stage-"+token);
        string previous=Path.Combine(path,".previous-"+token);
        if(!remove)Extract(stage);
        Directory.CreateDirectory(previous);
        var moved=new System.Collections.Generic.List<string>();
        var added=new System.Collections.Generic.List<string>();
        try{
            foreach(string f in names){
                string target=Path.Combine(path,f),old=Path.Combine(previous,f);
                if(!File.Exists(target))continue;
                if((File.GetAttributes(target)&FileAttributes.ReparsePoint)!=0)throw new IOException("Linked files are unsupported.");
                Directory.CreateDirectory(Path.GetDirectoryName(old));
                File.Move(target,old);moved.Add(f);
            }
            if(!remove)foreach(string f in names){
                string target=Path.Combine(path,f),fresh=Path.Combine(stage,f);
                if(!File.Exists(fresh))continue;
                Directory.CreateDirectory(Path.GetDirectoryName(target));File.Move(fresh,target);added.Add(f);
            }
        }catch{
            foreach(string f in added)File.Move(Path.Combine(path,f),Path.Combine(stage,f));
            foreach(string f in moved)File.Move(Path.Combine(previous,f),Path.Combine(path,f));
            throw;
        }
        if(remove){
            foreach(string f in moved)File.Delete(Path.Combine(previous,f));
            if(Directory.Exists(Path.Combine(previous,"docs")))Directory.Delete(Path.Combine(previous,"docs"));
            Directory.Delete(previous);
        }else{
            if(Directory.Exists(Path.Combine(stage,"docs")))Directory.Delete(Path.Combine(stage,"docs"));
            Directory.Delete(stage);
        }
    }
    static void SelfTest(string folder){
        string path=Extract(folder);
        foreach(var f in new[]{"local.sqlite","operator.key","viewer.key"})File.WriteAllText(Path.Combine(path,f),"fixture");
        Maintain(path,false);
        if(!File.Exists(Path.Combine(path,"app.py")))throw new Exception();
        Maintain(path,true);
        if(File.Exists(Path.Combine(path,"app.py"))||File.Exists(Path.Combine(path,"LabCurrent.exe")))throw new Exception();
        foreach(var f in new[]{"local.sqlite","operator.key","viewer.key"})if(File.ReadAllText(Path.Combine(path,f))!="fixture")throw new Exception();
    }
    static string Extract(string path){
        if(String.IsNullOrWhiteSpace(path)||!Path.IsPathRooted(path))throw new IOException("Choose an absolute folder path.");
        path=Path.GetFullPath(path);
        if(Directory.Exists(path)||File.Exists(path))throw new IOException("Choose a new folder. This location already exists.");
        var parent=Directory.GetParent(path);
        if(parent==null||!parent.Exists)throw new IOException("Select an existing parent directory.");
        var stage=Directory.CreateDirectory(Path.Combine(parent.FullName,"LabCurrent-"+Guid.NewGuid().ToString("N")));
        using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("Payload"))
        using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
            foreach(var item in zip.Entries){
                var target=Path.GetFullPath(Path.Combine(stage.FullName,item.FullName));
                if(!target.StartsWith(stage.FullName+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new IOException("Invalid package path.");
                Directory.CreateDirectory(Path.GetDirectoryName(target));
                item.ExtractToFile(target);
            }
        }
        Directory.Move(stage.FullName,path);
        return path;
    }
    static void Run(string path,string file,string args){
        var p=new ProcessStartInfo(file,args){WorkingDirectory=path,UseShellExecute=false,CreateNoWindow=true};
        p.EnvironmentVariables["TEMP"]=path;p.EnvironmentVariables["TMP"]=path;
        using(var proc=Process.Start(p)){
            proc.WaitForExit();
            if(proc.ExitCode!=0)throw new Exception("Files installed. Check Python 3.14, then run start.cmd in the installation folder to finish setup.");
        }
    }
    static void Prepare(string path){
        Run(path,"python.exe","-m venv .venv");
        Run(path,Path.Combine(path,@".venv\Scripts\python.exe"),"-m pip install --only-binary=:all: --no-cache-dir -r requirements.txt");
    }
    static void Shortcuts(string path){
        dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        foreach(var location in new[]{Environment.SpecialFolder.DesktopDirectory,Environment.SpecialFolder.Programs}){
            string name=Path.Combine(Environment.GetFolderPath(location),"LabCurrent 21.1.lnk");
            if(File.Exists(name))continue;
            dynamic shortcut=shell.CreateShortcut(name);
            shortcut.TargetPath=Path.Combine(path,"LabCurrent.exe");
            shortcut.WorkingDirectory=path;shortcut.Save();
        }
    }
    [STAThread] static int Main(string[] args){
        if(args.Length==2 && args[0]=="--selftest"){
            try{SelfTest(args[1]);return 0;}catch{return 1;}
        }
        if(args.Length==1 && args[0]=="--upgrade-registered"){
            try{string path=Registered();if(String.IsNullOrEmpty(path))return 2;
                Maintain(path,false);Register(path);DropLinks(path);Shortcuts(path);return 0;
            }catch(Exception e){Console.Error.WriteLine(e.Message);return 1;}
        }
        if(args.Length==2 && args[0]=="--extract"){
            try{Extract(args[1]);return 0;}catch{return 1;}
        }
        Application.EnableVisualStyles();Application.Run(new Setup());return 0;
    }
}




