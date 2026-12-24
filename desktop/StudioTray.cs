using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net.Http;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class StudioTray : ApplicationContext
{
    private static readonly Uri Preview = new Uri("http://127.0.0.1:8876/studio/preview");
    private static readonly Uri Health = new Uri(Preview.AbsoluteUri + "/settings");
    private readonly HttpClient client = new HttpClient(new HttpClientHandler { UseProxy = false })
    {
        Timeout = TimeSpan.FromSeconds(1)
    };
    private readonly NotifyIcon tray;
    private readonly RendererWindow renderer = new RendererWindow();
    private readonly Timer watchdog = new Timer { Interval = 2500 };
    private Process service;
    private bool checking, started, closing;

    public StudioTray()
    {
        var menu = new ContextMenuStrip();
        menu.Items.Add("打开工作间测试", null, delegate { OpenPreview(); });
        menu.Items.Add("退出常驻测试", null, delegate { ExitThread(); });
        tray = new NotifyIcon
        {
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath),
            Text = "AI 工作间 · 常驻测试",
            Visible = true,
            ContextMenuStrip = menu
        };
        tray.DoubleClick += delegate { OpenPreview(); };
        renderer.Show();
        watchdog.Tick += CheckService;
        watchdog.Start();
        CheckService(null, EventArgs.Empty);
    }

    private static void OpenPreview()
    {
        using (Process app = Process.Start(new ProcessStartInfo(Preview.AbsoluteUri) { UseShellExecute = true })) { }
    }

    private async Task<bool> ServiceReady()
    {
        try
        {
            using (var result = await client.GetAsync(Health)) return result.IsSuccessStatusCode;
        }
        catch (HttpRequestException) { return false; }
        catch (TaskCanceledException) { return false; }
    }

    private void StartTestService()
    {
        var project = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", ".."));
        var configured = Environment.GetEnvironmentVariable("AI_STATE_DOCK_PYTHON");
        var python = String.IsNullOrWhiteSpace(configured) ? "python.exe" : configured;
        var log = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                               "ai-state-dock", "studio-preview.log");
        service = Process.Start(new ProcessStartInfo
        {
            FileName = python,
            Arguments = "-B server.py --studio-preview --host 127.0.0.1 --port 8876 --log-file \"" + log + "\"",
            WorkingDirectory = project,
            CreateNoWindow = true,
            UseShellExecute = false
        });
    }

    private async void CheckService(object sender, EventArgs args)
    {
        if (checking || closing) return;
        checking = true;
        try
        {
            bool ready = await ServiceReady();
            if (closing) return;
            if (!ready)
            {
                started = false;
                if (service == null || service.HasExited)
                {
                    if (service != null) service.Dispose();
                    StartTestService();
                }
                tray.Text = "AI 工作间 · 正在启动测试";
                return;
            }
            if (started) return;
            await renderer.LoadAsync(new Uri(Preview.AbsoluteUri + "?display=1"));
            if (closing) return;
            started = true;
            tray.Text = "AI 工作间 · 常驻测试";
        }
        catch (Exception)
        {
            if (!closing) tray.Text = "AI 工作间 · 暂不可用";
        }
        finally { checking = false; }
    }

    protected override void ExitThreadCore()
    {
        closing = true;
        watchdog.Dispose();
        tray.Visible = false;
        tray.Dispose();
        renderer.Dispose();
        client.Dispose();
        if (service != null)
        {
            try { if (!service.HasExited) service.Kill(); }
            catch (InvalidOperationException) { }
            service.Dispose();
        }
        base.ExitThreadCore();
    }

    private sealed class RendererWindow : Form
    {
        private readonly WebView2 canvas = new WebView2 { Dock = DockStyle.Fill };
        protected override bool ShowWithoutActivation { get { return true; } }

        internal RendererWindow()
        {
            ShowInTaskbar = false;
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            Location = new Point(-16000, -16000);
            ClientSize = new Size(800, 480);
            Opacity = 0;
            Controls.Add(canvas);
        }

        internal async Task LoadAsync(Uri url)
        {
            if (canvas.CoreWebView2 == null)
            {
                string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                              "ai-state-dock", "studio-display-webview");
                var options = new CoreWebView2EnvironmentOptions
                {
                    AdditionalBrowserArguments = "--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows"
                };
                var environment = await CoreWebView2Environment.CreateAsync(null, profile, options);
                if (IsDisposed) return;
                await canvas.EnsureCoreWebView2Async(environment);
                if (IsDisposed) return;
                canvas.CoreWebView2.Settings.AreHostObjectsAllowed = false;
                canvas.CoreWebView2.NavigationStarting += delegate(object _, CoreWebView2NavigationStartingEventArgs request)
                {
                    request.Cancel = request.Uri != url.AbsoluteUri;
                };
            }
            if (!IsDisposed) canvas.CoreWebView2.Navigate(url.AbsoluteUri);
        }
    }
}
