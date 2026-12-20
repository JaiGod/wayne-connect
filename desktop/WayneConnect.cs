using System;
using System.Drawing;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: System.Reflection.AssemblyTitle("Wayne Connect")]
[assembly: System.Reflection.AssemblyProduct("Wayne Connect")]
[assembly: System.Reflection.AssemblyVersion("1.0.0.0")]

sealed class WayneConnect : Form
{
    const string Host = "wayneconnect.localhost";
    const string Home = "https://" + Host + "/index.html";
    readonly WebView2 browser = new WebView2 { Dock = DockStyle.Fill };
    readonly ToolStripButton back = new ToolStripButton("Back");
    readonly ToolStripButton forward = new ToolStripButton("Forward");
    readonly ToolStripButton home = new ToolStripButton("Home");
    readonly ToolStripButton print = new ToolStripButton("Print");
    readonly ToolStripButton reload = new ToolStripButton("Refresh");
    readonly ToolStrip bar = new ToolStrip();
    CoreWebView2 view;
    readonly bool smoke;

    WayneConnect(bool test)
    {
        smoke = test;
        Text = "Wayne Connect";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        Size = new Size(Math.Min(1320, Screen.PrimaryScreen.WorkingArea.Width),
                        Math.Min(900, Screen.PrimaryScreen.WorkingArea.Height));
        MinimumSize = new Size(392, 480);
        BackColor = Color.FromArgb(251,248,243);
        bar.GripStyle = ToolStripGripStyle.Hidden;
        bar.RenderMode = ToolStripRenderMode.System;
        bar.Padding = new Padding(6,3,6,3);
        bar.Font = new Font("Segoe UI", 10);
        bar.Items.AddRange(new ToolStripItem[]{back,forward,home,reload, print});
        print.Alignment = ToolStripItemAlignment.Right;
        bar.Enabled = false;
        Controls.Add(browser);
        Controls.Add(bar);
        back.Click += (s,e) => { if(view.CanGoBack) view.GoBack(); };
        forward.Click += (s,e) => { if(view.CanGoForward) view.GoForward(); };
        home.Click += (s,e) => view.Navigate(Home);
        print.Click += (s,e) => view.ShowPrintUI();
        reload.Click += (s,e) => view.Reload();
        Shown += Start;
    }

    static bool Local(Uri uri)
    {
        return uri.Scheme == "https" && uri.Host == Host && uri.IsDefaultPort;
    }

    void OpenLink(Uri uri)
    {
        if(Local(uri)) { view.Navigate(uri.AbsoluteUri); return; }
        if(uri.Scheme != "https" && uri.Scheme != "http" &&
           uri.Scheme != "tel" && uri.Scheme != "sms" && uri.Scheme != "mailto") return;
        if(uri.Scheme != "https" && uri.Scheme != "http" &&
           MessageBox.Show(this, "Open in your default app?\n" + uri.AbsoluteUri,
              "Wayne Connect",MessageBoxButtons.YesNo) != DialogResult.Yes) return;
        try { Process.Start(new ProcessStartInfo(uri.AbsoluteUri){UseShellExecute = true}); }
        catch { MessageBox.Show(this,"No app is available for this link.\n"+uri.AbsoluteUri); }
    }

    async void Start(object sender, EventArgs args)
    {
        try
        {
            string docs = Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"docs");
            if(!File.Exists(Path.Combine(docs,"index.html"))) throw new FileNotFoundException("Missing app pages. Please reinstall Wayne Connect.");
            string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "WayneConnect",smoke ? "TestProfile" : "Profile");
            var environment = await CoreWebView2Environment.CreateAsync(null, profile);
            await browser.EnsureCoreWebView2Async(environment);
            view = browser.CoreWebView2;
            view.SetVirtualHostNameToFolderMapping(Host,docs,CoreWebView2HostResourceAccessKind.Deny);
            view.Settings.AreHostObjectsAllowed = false;
            view.Settings.IsWebMessageEnabled = false;
            view.Settings.IsStatusBarEnabled = false;
            view.Settings.IsSwipeNavigationEnabled = true;
            view.HistoryChanged += (s,e) => { back.Enabled = view.CanGoBack; forward.Enabled = view.CanGoForward; };
            view.NewWindowRequested += (s,e) => {
                e.Handled = true;
                Uri target;
                if(e.IsUserInitiated && Uri.TryCreate(e.Uri,UriKind.Absolute,out target))
                    BeginInvoke(new Action(()=>OpenLink(target)));
            };
            view.NavigationStarting += (s,e) => {
                Uri target;
                if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out target)) { e.Cancel=true; return; }
                if(Local(target) || target.AbsoluteUri.StartsWith("blob:https://" + Host + "/")) return;
                e.Cancel = true;
                if(e.IsUserInitiated) BeginInvoke(new Action(()=>OpenLink(target)));
            };
            string[] routes = { "index", "resources", "events", "help", "purpose", "sources" };
            int tested = 0;
            view.NavigationCompleted += (s,e) => {
                if(smoke)
                {
                    if(!e.IsSuccess || e.HttpStatusCode!=200 || new Uri(view.Source).AbsolutePath!="/"+routes[tested]+".html")
                    { Environment.ExitCode=2; BeginInvoke(new Action(Close)); return; }
                    if(++tested == routes.Length) { Environment.ExitCode=0; BeginInvoke(new Action(Close)); }
                    else BeginInvoke(new Action(()=>view.Navigate("https://"+Host+"/"+routes[tested]+".html")));
                }
                else if(!e.IsSuccess && e.WebErrorStatus!=CoreWebView2WebErrorStatus.OperationCanceled)
                    MessageBox.Show(this,"This page could not load. Use Home to return to the directory.");
            };
            bar.Enabled = true;
            back.Enabled = forward.Enabled = false;
            view.Navigate(Home);
        }
        catch(Exception ex)
        {
            if(smoke) Environment.ExitCode=3;
            else MessageBox.Show("Wayne Connect needs Microsoft Edge WebView2 Runtime.\n"+ex.Message,Text);
            Close();
        }
    }

    [STAThread]
    static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new WayneConnect(args.Length==1 && args[0]=="--smoke-test"));
    }
}
