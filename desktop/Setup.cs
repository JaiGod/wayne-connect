using System;
using System.IO;
using System.Reflection;
using System.IO.Compression;
using System.Diagnostics;
using System.Windows.Forms;
using System.Runtime.InteropServices;

[assembly: AssemblyTitle("Wayne Connect Setup")]
[assembly: AssemblyVersion("1.0.0.0")]
class Setup
{
    static void Extract(string path)
    {
        using (Stream src = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload"))
        using (var archive = new ZipArchive(src,ZipArchiveMode.Read))
            archive.ExtractToDirectory(path);
    }
    static void Shortcut(string exe,Environment.SpecialFolder folder)
    {
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        dynamic link = shell.CreateShortcut(Path.Combine(Environment.GetFolderPath(folder),"Wayne Connect.lnk"));
        link.TargetPath = exe;
        link.WorkingDirectory = Path.GetDirectoryName(exe);
        link.IconLocation = exe+",0";
        link.Save();
        Marshal.FinalReleaseComObject(link);
        Marshal.FinalReleaseComObject(shell);
    }
    [STAThread]
    static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        const string name = "Wayne Connect";
        string root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Wayne Connect");
        string exe = Path.Combine(root,"WayneConnect.exe");
        try
        {
            if(args.Length==2 && args[0]=="--extract") { Extract(Path.GetFullPath(args[1])); return 0; }
            if(MessageBox.Show("Install Wayne Connect for this Windows account?\n\n"+root+
               "\n\nThis creates Start menu and desktop shortcuts. Your saved resources stay on this PC.",
               name,MessageBoxButtons.OKCancel,MessageBoxIcon.Information)!=DialogResult.OK) return 0;
            if(Directory.Exists(root) && !File.Exists(Path.Combine(root,"wayne-app.marker")))
                throw new IOException("The installation folder is already in use. Choose another location with the portable build.");
            string stage = root+"-"+Guid.NewGuid().ToString("N");
            Extract(stage);
            if(!File.Exists(Path.Combine(stage,"WayneConnect.exe"))) throw new IOException("Missing app files.");
            if(Directory.Exists(root))
            {
                string old = stage+".old";
                Directory.Move(root,old);
                try { Directory.Move(stage,root); }
                catch { Directory.Move(old,root); throw; }
                // An earlier build may have user-added content. Keep it as a backup.
            }
            else Directory.Move(stage,root);
            Shortcut(exe, Environment.SpecialFolder.Programs);
            Shortcut(exe, Environment.SpecialFolder.DesktopDirectory);
            Process.Start(exe);
            return 0;
        }
        catch(Exception error) { MessageBox.Show(error.Message,name,MessageBoxButtons.OK,MessageBoxIcon.Error); return 1; }
    }
}
